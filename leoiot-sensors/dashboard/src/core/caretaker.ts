// The rules of the caretaker page (design D2): which rooms need a visit. Pure functions over the
// means of one room's readings and a time, no DOM and no network, so that they can be tested with
// recorded readings and later move to a service unchanged. Every limit is a named constant.
import { groupByFloor } from './floors';
import { localDate, zoneOffset } from './format';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Rounding noise of sums and differences of decimals (22.9 − 21.9 is 0.99999…): a limit hit exactly counts. */
export const EPSILON = 1e-9;

// A room that is silent
/** A room whose newest reading is older than this (strictly) is silent: nothing is said about it. */
export const SILENT_AFTER_MS = 30 * MINUTE;

// Shared by several rules
/** A room counts as in use when its CO₂ is at least this far above its lowest value of the last seven days. */
export const IN_USE_MARGIN_PPM = 200;

// Window probably open
/** CO₂ at most this far above the room's lowest value: nobody breathes in the room, so the fall is not people leaving. */
export const WINDOW_CO2_MARGIN_PPM = 50;
/** The temperature has fallen by at least this much from the highest value of the look-back… */
export const WINDOW_MIN_DROP = 1.0;
/** …which reaches this far back (the points in [t − 30 min, t))… */
export const WINDOW_LOOKBACK_MS = 30 * MINUTE;
/** …and needs at least this many points, so that one odd reading is no fall. */
export const WINDOW_MIN_POINTS = 2;
/** Restart guard: the mean temperature 60 to 120 minutes before must also be at least this much above now. */
export const RESTART_MIN_DROP = 0.5;
export const RESTART_FROM_MS = 120 * MINUTE;
export const RESTART_TO_MS = 60 * MINUTE;
/** The window counts as closed again when the temperature is this far above its lowest value since the fall… */
export const WINDOW_CLOSE_RISE = 0.5;
/** …or the CO₂ is this far above the room's lowest value (people are back). */
export const WINDOW_CLOSE_CO2_PPM = IN_USE_MARGIN_PPM;

// Too cold, too warm
/** Too cold: the mean temperature between 06:00 and 07:00 local time is below this. */
export const COLD_LIMIT = 19;
export const COLD_MEAN_FROM_HOUR = 6;
export const COLD_MEAN_TO_HOUR = 7;
/** Too cold is listed from the end of that hour until this local hour, on Monday to Friday only. */
export const COLD_LISTED_UNTIL_HOUR = 12;
export const COLD_MIN_POINTS = 3;
/** …and only when the room was in use within this time (holidays). */
export const COLD_USED_WITHIN_MS = 4 * DAY;
/** Too warm: the mean temperature of the last two hours is above this. */
export const WARM_LIMIT = 25;
export const WARM_WINDOW_MS = 2 * HOUR;
export const WARM_MIN_POINTS = 6;

// Stayed warm while empty
/** Empty: CO₂ at most this far above the room's lowest value. */
export const EMPTY_CO2_MARGIN_PPM = 50;
export const EMPTY_MIN_MS = 48 * HOUR;
/** Share of the empty stretch's hours that need an hourly reading. */
export const EMPTY_MIN_COVERAGE = 0.8;
/** Not below this temperature since the room was last used. */
export const EMPTY_MIN_TEMPERATURE = 21;

/** Summer note: from 1 May to 30 September (local months, 1-based). */
export const SUMMER_FIRST_MONTH = 5;
export const SUMMER_LAST_MONTH = 9;

/** One mean: `t` is the END of its averaging window, ms since the epoch. `null` is "no readings", never zero. */
export interface ClimatePoint {
  t: number;
  co2: number | null;
  temperature: number | null;
}

/** Everything known about one measured room. Both lists are ascending in `t`. */
export interface RoomSeries {
  /** 10-minute means of the last 72 hours. */
  fine: ClimatePoint[];
  /** Hourly means of the last seven days. */
  hourly: ClimatePoint[];
  /** Time of the newest reading of a physical device, ms. */
  lastAt: number;
}

export interface WindowFinding {
  room: string;
  /** Start of the fall: the time of the highest temperature before it. */
  since: number;
  /** That highest temperature. */
  before: number;
  /** The last known temperature. */
  current: number;
  lastAt: number;
  /** The room is silent: the finding is the last known state. */
  stale: boolean;
}

export interface TemperatureFinding {
  room: string;
  kind: 'cold' | 'warm';
  /** The mean the finding rests on. */
  temperature: number;
}

export interface WarmEmptyFinding {
  room: string;
  /** Start of the empty stretch (the time of the last point that still counted as in use). */
  since: number;
  /** No use was found in the data at all: the room has been empty at least as long as the data reaches back. */
  sinceIsOpenEnded: boolean;
  /** Lowest temperature of the room since then. */
  lowest: number;
}

export interface SilentFinding {
  room: string;
  lastAt: number;
}

export interface Judgement {
  windows: WindowFinding[];
  temperatures: TemperatureFinding[];
  warmEmpty: WarmEmptyFinding[];
  silent: SilentFinding[];
  /** Measured rooms with current readings. */
  checked: number;
  /** Rooms with simulated readings only; they are not judged. */
  simulated: number;
  /** Newest reading of any measured room; null when there is none. */
  latestAt: number | null;
  /** From May to September the page says that open windows can be missed. */
  summerNote: boolean;
}

export interface WindowEpisode {
  /** Time of the highest temperature before the fall. */
  since: number;
  /** That temperature. */
  before: number;
  /** Lowest temperature from `since` until the episode ended (or the last point). */
  lowest: number;
  /** End of the window of the point at which the fall was recognised. */
  detectedAt: number;
  /** End of the window of the point at which the episode closed; null while it is still open. */
  endedAt: number | null;
}

type Usable = ClimatePoint & { co2: number; temperature: number };

const hasBoth = (p: ClimatePoint): p is Usable => p.co2 !== null && p.temperature !== null;

/**
 * Every fall of the temperature that looks like an open window, in time order. `points` ascending;
 * `lowAt(t)` is the lowest CO₂ of the room in the seven days up to `t` (null: unknown, the point is
 * skipped). Points without temperature or CO₂ are skipped.
 *
 * An episode opens at a point when its CO₂ is near the lowest value, the temperature fell by at
 * least `WINDOW_MIN_DROP` from the highest value of the 30 minutes before (at least two points), and
 * the fall is not just the return to the level of one to two hours before (a box that restarted and
 * read too warm). It stays open until the temperature has risen by `WINDOW_CLOSE_RISE` above its
 * lowest value or the CO₂ shows that people are back.
 */
export function windowEpisodes(points: readonly ClimatePoint[], lowAt: (t: number) => number | null): WindowEpisode[] {
  const usable = points.filter(hasBoth);
  const episodes: WindowEpisode[] = [];
  let open: WindowEpisode | null = null;
  for (let i = 0; i < usable.length; i++) {
    const p = usable[i];
    const low = lowAt(p.t);
    if (low === null) continue;
    if (open !== null) {
      if (p.temperature >= open.lowest + WINDOW_CLOSE_RISE - EPSILON || p.co2 >= low + WINDOW_CLOSE_CO2_PPM - EPSILON) {
        open.endedAt = p.t;
        open = null;
      } else if (p.temperature < open.lowest) {
        open.lowest = p.temperature;
      }
      continue;
    }
    if (p.co2 > low + WINDOW_CO2_MARGIN_PPM) continue;
    // Look back over the points before this one: the highest temperature of the last 30 minutes, and the level one to two hours ago.
    let count = 0;
    let highest = -Infinity;
    let highestAt = 0;
    let olderSum = 0;
    let olderCount = 0;
    for (let j = i - 1; j >= 0 && usable[j].t >= p.t - RESTART_FROM_MS; j--) {
      const q = usable[j];
      if (q.t >= p.t - WINDOW_LOOKBACK_MS) {
        count++;
        if (q.temperature > highest) (highest = q.temperature, highestAt = q.t); // walking backwards: the first of equal values is the latest
      } else if (q.t <= p.t - RESTART_TO_MS) {
        olderSum += q.temperature;
        olderCount++;
      }
    }
    if (count < WINDOW_MIN_POINTS || highest - p.temperature < WINDOW_MIN_DROP - EPSILON) continue;
    if (olderCount > 0 && olderSum / olderCount - p.temperature < RESTART_MIN_DROP - EPSILON) continue;
    let lowest = p.temperature;
    for (let j = i - 1; j >= 0 && usable[j].t >= highestAt; j--) lowest = Math.min(lowest, usable[j].temperature);
    open = { since: highestAt, before: highest, lowest, detectedAt: p.t, endedAt: null };
    episodes.push(open);
  }
  return episodes;
}

/** The instant of a local wall-clock time (Europe/Vienna) on a `YYYY-MM-DD` date; correct on days with a clock change. */
function wallClock(date: string, hour: number): number {
  const [y, m, d] = date.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d, hour);
  let guess = wall - zoneOffset(wall);
  guess = wall - zoneOffset(guess);
  return guess;
}

/** 0 = Sunday … 6 = Saturday, of a `YYYY-MM-DD` date. */
function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function mean(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function numbers(points: readonly ClimatePoint[], key: 'co2' | 'temperature'): number[] {
  return points.flatMap((p) => (p[key] === null ? [] : [p[key] as number]));
}

/** Too cold for this room at `now`, or null. Only on a weekday between 07:00 and 12:00 local time. */
function coldMean(series: RoomSeries, low: number, now: number): number | null {
  const today = localDate(now);
  const weekday = weekdayOf(today);
  if (weekday === 0 || weekday === 6) return null;
  if (now < wallClock(today, COLD_MEAN_TO_HOUR) || now >= wallClock(today, COLD_LISTED_UNTIL_HOUR)) return null;
  const from = wallClock(today, COLD_MEAN_FROM_HOUR);
  const to = wallClock(today, COLD_MEAN_TO_HOUR);
  const temps = numbers(series.fine.filter((p) => p.t > from && p.t <= to), 'temperature');
  if (temps.length < COLD_MIN_POINTS) return null;
  const average = mean(temps);
  if (!(average < COLD_LIMIT)) return null;
  const used = [...series.hourly, ...series.fine].some((p) => p.t > now - COLD_USED_WITHIN_MS && p.co2 !== null && p.co2 >= low + IN_USE_MARGIN_PPM - EPSILON);
  return used ? average : null;
}

/** Too warm: the mean of the last two hours, or null. */
function warmMean(series: RoomSeries, now: number): number | null {
  const temps = numbers(series.fine.filter((p) => p.t > now - WARM_WINDOW_MS && p.t <= now), 'temperature');
  if (temps.length < WARM_MIN_POINTS) return null;
  const average = mean(temps);
  return average > WARM_LIMIT ? average : null;
}

/** Stayed warm while empty, or null. */
function warmEmpty(room: string, series: RoomSeries, low: number, now: number): WarmEmptyFinding | null {
  const all = [...series.hourly, ...series.fine];
  // The stretch starts after the last point that still counts as in use; a mean window that ended at `since` is still in use.
  let since: number | null = null;
  for (const p of all) if (p.co2 !== null && p.co2 > low + EMPTY_CO2_MARGIN_PPM && (since === null || p.t > since)) since = p.t;
  let open = false;
  if (since === null) {
    if (series.hourly.length === 0) return null;
    since = series.hourly[0].t;
    open = true;
  }
  if (now - since < EMPTY_MIN_MS - EPSILON) return null;
  const hours = (now - since) / HOUR;
  const covered = new Set(series.hourly.filter((p) => p.t > since! && p.t <= now && p.co2 !== null).map((p) => p.t)).size;
  if (covered < hours * EMPTY_MIN_COVERAGE - EPSILON) return null;
  const temps = numbers(all.filter((p) => p.t > since!), 'temperature');
  if (temps.length === 0) return null;
  const lowest = Math.min(...temps);
  if (lowest < EMPTY_MIN_TEMPERATURE) return null;
  return { room, since, sinceIsOpenEnded: open, lowest };
}

/** Rooms in building order (floor, then room id), rooms of no known floor last. */
function inOrder(rooms: Iterable<string>): string[] {
  return groupByFloor([...rooms]).flatMap((g) => g.rooms);
}

/**
 * All findings of the building at `now`. `rooms` holds the measured rooms (readings of physical
 * devices); `simulatedRooms` is the number of rooms with simulated readings only, passed through.
 */
export function judge(rooms: ReadonlyMap<string, RoomSeries>, simulatedRooms: number, now: number): Judgement {
  const result: Judgement = {
    windows: [],
    temperatures: [],
    warmEmpty: [],
    silent: [],
    checked: 0,
    simulated: simulatedRooms,
    latestAt: null,
    summerNote: false,
  };
  const month = Number(localDate(now).slice(5, 7));
  result.summerNote = month >= SUMMER_FIRST_MONTH && month <= SUMMER_LAST_MONTH;
  for (const room of inOrder(rooms.keys())) {
    const series = rooms.get(room) as RoomSeries;
    result.latestAt = result.latestAt === null ? series.lastAt : Math.max(result.latestAt, series.lastAt);
    const silent = now - series.lastAt > SILENT_AFTER_MS;
    if (silent) result.silent.push({ room, lastAt: series.lastAt });
    else result.checked++;

    const co2s = numbers([...series.hourly, ...series.fine], 'co2');
    if (co2s.length === 0) continue; // nothing to compare with
    const low = Math.min(...co2s);

    // A window stays listed when the box falls silent while it is open.
    const open = windowEpisodes(series.fine, () => low).find((e) => e.endedAt === null);
    if (open) {
      const current = [...series.fine].reverse().find((p) => p.temperature !== null)?.temperature ?? open.lowest;
      result.windows.push({ room, since: open.since, before: open.before, current, lastAt: series.lastAt, stale: silent });
    }
    if (silent) continue;

    const cold = coldMean(series, low, now);
    if (cold !== null) result.temperatures.push({ room, kind: 'cold', temperature: cold });
    const warm = warmMean(series, now);
    if (warm !== null) result.temperatures.push({ room, kind: 'warm', temperature: warm });
    const stayed = warmEmpty(room, series, low, now);
    if (stayed) result.warmEmpty.push(stayed);
  }
  return result;
}
