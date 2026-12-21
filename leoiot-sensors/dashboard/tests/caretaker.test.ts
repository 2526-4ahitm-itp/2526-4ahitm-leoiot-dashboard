import { describe, expect, it } from 'vitest';
import {
  COLD_LIMIT,
  EMPTY_MIN_TEMPERATURE,
  IN_USE_MARGIN_PPM,
  SILENT_AFTER_MS,
  WARM_LIMIT,
  WINDOW_CO2_MARGIN_PPM,
  judge,
  windowEpisodes,
  type ClimatePoint,
  type RoomSeries,
} from '../src/core/caretaker';
import { zoneOffset } from '../src/core/format';
import { cellNumber } from '../src/core/snapshot';
import { fixture } from './helpers';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const LOW = 400;

/** The instant of a Vienna wall-clock time `YYYY-MM-DD HH:MM` (summer and winter time). */
function wall(text: string): number {
  const w = Date.parse(text.replace(' ', 'T') + ':00Z');
  let guess = w - zoneOffset(w);
  guess = w - zoneOffset(guess);
  return guess;
}

type Values = [co2: number | null, temperature: number | null];

/** Points every `step` minutes from `from` to `to` (both included), values by time. */
function run(from: number, to: number, step: number, values: (t: number) => Values): ClimatePoint[] {
  const out: ClimatePoint[] = [];
  for (let t = from; t <= to; t += step * MIN) {
    const [co2, temperature] = values(t);
    out.push({ t, co2, temperature });
  }
  return out;
}

/** A measured room: its fine points, hourly points, and the time of its last reading (default: the last fine point). */
function room(fine: ClimatePoint[], hourly: ClimatePoint[] = [], lastAt?: number): RoomSeries {
  return { fine, hourly, lastAt: lastAt ?? fine[fine.length - 1]?.t ?? hourly[hourly.length - 1].t };
}
/** One hourly point at the room's lowest CO₂, a day before `now`: gives the room its lowest value. */
const baseline = (now: number): ClimatePoint[] => [{ t: now - DAY, co2: LOW, temperature: 21 }];
const one = (series: RoomSeries, id = '105') => new Map([[id, series]]);
const p = (t: number, co2: number | null, temperature: number | null): ClimatePoint => ({ t, co2, temperature });

describe('window probably open', () => {
  const evening = wall('2026-12-14 22:10');
  // The last people leave at 21:40 with the window open: CO₂ at the lowest level, the temperature falls from 22.9 to 21.4 by 22:10.
  const leaving = (t: number): Values => {
    const m = (t - wall('2026-12-14 00:00')) / MIN;
    const co2 = m <= 21 * 60 + 30 ? 900 : LOW + 10;
    const temperature = m <= 21 * 60 + 40 ? 22.9 : m === 21 * 60 + 50 ? 22.6 : m === 22 * 60 ? 22.0 : 21.4;
    return [co2, temperature];
  };

  it('window left open after the last lesson: listed with the start of the fall and both temperatures', () => {
    const fine = run(wall('2026-12-14 18:00'), evening, 10, leaving);
    const result = judge(one(room(fine, baseline(evening))), 0, evening);
    expect(result.windows).toEqual([{ room: '105', since: wall('2026-12-14 21:40'), before: 22.9, current: 21.4, lastAt: evening, stale: false }]);
  });

  it('is not listed before the fall is a full degree', () => {
    const at = wall('2026-12-14 22:00');
    const fine = run(wall('2026-12-14 18:00'), at, 10, leaving); // 22.9 → 22.0 is 0.9
    expect(judge(one(room(fine, baseline(at))), 0, at).windows).toEqual([]);
  });

  it('window still open the next morning: still listed at 06:00, with the start of the fall on the evening before', () => {
    const morning = wall('2026-12-15 06:00');
    const night = run(evening + 10 * MIN, morning, 10, (t) => [LOW + 10, 20.4 - Math.min(0.2, ((t - evening) / HOUR) * 0.05)]); // keeps falling, never rises
    const fine = [...run(wall('2026-12-14 18:00'), evening, 10, leaving), ...night];
    const result = judge(one(room(fine, baseline(morning))), 0, morning);
    expect(result.windows).toHaveLength(1);
    expect(result.windows[0]).toMatchObject({ since: wall('2026-12-14 21:40'), before: 22.9, stale: false });
    expect(result.windows[0].current).toBeLessThan(20.5);
  });

  it('works for a window opened 72 hours before (the whole fine series)', () => {
    const now = wall('2026-12-14 22:10');
    const opened = now - 72 * HOUR + 30 * MIN;
    const fine = run(now - 72 * HOUR, now, 10, (t) => [LOW + 10, t < opened ? 22.5 : t < opened + 10 * MIN ? 21.9 : 20.9]);
    const result = judge(one(room(fine, baseline(now))), 0, now);
    expect(result.windows[0]?.since).toBe(opened - 10 * MIN);
  });

  it('room empties with closed windows: 1.2 °C in an hour at 400 ppm above the lowest level: not listed, also later when the CO₂ has fallen', () => {
    const start = wall('2026-12-14 21:00');
    const fine = run(start, wall('2026-12-14 23:50'), 10, (t) => {
      const m = (t - start) / MIN;
      const temperature = Math.max(21.7, 22.9 - (m / 60) * 1.2); // falls 1.2 °C in an hour, then stays
      return [m <= 120 ? LOW + 400 : LOW + 20, temperature];
    });
    expect(judge(one(room(fine, baseline(fine[fine.length - 1].t))), 0, fine[fine.length - 1].t).windows).toEqual([]);
  });

  it('window closed again: no longer listed when the temperature has risen by 0.5 °C from its lowest value', () => {
    const base = run(wall('2026-12-14 18:00'), evening, 10, leaving);
    const lowest = [p(evening + 10 * MIN, LOW + 10, 20.9)];
    const risen = [p(evening + 20 * MIN, LOW + 10, 21.4)];
    const at = evening + 20 * MIN;
    expect(judge(one(room([...base, ...lowest], baseline(at))), 0, at - 10 * MIN).windows).toHaveLength(1);
    expect(judge(one(room([...base, ...lowest, ...risen], baseline(at))), 0, at).windows).toEqual([]);
  });

  it('window closed again: people are back (CO₂ 200 ppm above the lowest value)', () => {
    const base = run(wall('2026-12-14 18:00'), evening, 10, leaving);
    const at = evening + 10 * MIN;
    expect(judge(one(room([...base, p(at, LOW + IN_USE_MARGIN_PPM - 1, 21.3)], baseline(at))), 0, at).windows).toHaveLength(1);
    expect(judge(one(room([...base, p(at, LOW + IN_USE_MARGIN_PPM, 21.3)], baseline(at))), 0, at).windows).toEqual([]);
  });

  it('sensor box restarts: 0.8 to 1.2 °C too warm for half an hour, then back to the earlier level: not listed', () => {
    const start = wall('2026-12-14 03:00');
    const temps = [21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 21.0, 22.2, 22.0, 21.8, 21.0, 21.0, 21.0, 21.0];
    const fine = temps.map((temperature, i) => p(start + i * 10 * MIN, LOW + 10, temperature));
    const now = fine[fine.length - 1].t;
    expect(judge(one(room(fine, baseline(now))), 0, now).windows).toEqual([]);
  });

  it('the restart guard needs earlier points to compare with; without them a fall counts', () => {
    const start = wall('2026-12-14 03:00');
    const fine = [p(start, LOW, 22.2), p(start + 10 * MIN, LOW, 22.0), p(start + 20 * MIN, LOW, 21.0)];
    expect(windowEpisodes(fine, () => LOW)).toHaveLength(1);
  });

  it('silent room: the window stays, marked with the time of its last reading (box fails at 23:00, looked at 06:00)', () => {
    const lastAt = wall('2026-12-14 23:00');
    const morning = wall('2026-12-15 06:00');
    const fine = run(wall('2026-12-14 20:00'), lastAt, 10, (t) => [LOW + 10, t < wall('2026-12-14 22:00') ? 22.9 : 21.0]);
    const result = judge(one(room(fine, baseline(morning), lastAt)), 0, morning);
    expect(result.windows).toEqual([{ room: '105', since: wall('2026-12-14 21:50'), before: 22.9, current: 21.0, lastAt, stale: true }]);
    expect(result.silent).toEqual([{ room: '105', lastAt }]);
    expect(result.checked).toBe(0);
  });
});

describe('windowEpisodes: boundaries', () => {
  const T0 = wall('2026-12-14 20:00');
  const low = () => LOW;
  const falling = (co2: number, from: number, to: number) => [p(T0, co2, from), p(T0 + 10 * MIN, co2, from), p(T0 + 20 * MIN, co2, to)];

  it('CO₂ exactly at the lowest value plus 50 counts, one more does not', () => {
    expect(windowEpisodes(falling(LOW + WINDOW_CO2_MARGIN_PPM, 22, 21), low)).toHaveLength(1);
    expect(windowEpisodes(falling(LOW + WINDOW_CO2_MARGIN_PPM + 1, 22, 21), low)).toHaveLength(0);
  });
  it('a fall of exactly 1.0 °C counts, also when the decimals carry rounding noise (16.4 − 15.4 is 0.99999…)', () => {
    expect(16.4 - 15.4).toBeLessThan(1);
    expect(windowEpisodes(falling(LOW, 16.4, 15.4), low)).toHaveLength(1);
    expect(windowEpisodes(falling(LOW, 22.0, 21.1), low)).toHaveLength(0);
  });
  it('the highest value of the last 30 minutes counts, a higher one 40 minutes before does not', () => {
    // At +30 min the point at +0 is exactly 30 minutes back and counts: 23.0 − 21.9.
    expect(windowEpisodes([p(T0, LOW, 23), p(T0 + 10 * MIN, LOW, 22.5), p(T0 + 30 * MIN, LOW, 21.9)], low)).toHaveLength(1);
    // At +40 the 23.0 at +0 is too old; the last 30 minutes (+10 … +40) hold 22.4 only: a fall of 0.5.
    expect(windowEpisodes([p(T0, LOW, 23), p(T0 + 10 * MIN, LOW, 22.4), p(T0 + 20 * MIN, LOW, 22.4), p(T0 + 40 * MIN, LOW, 21.9)], low)).toHaveLength(0);
  });
  it('one point in the last 30 minutes is no fall (gap in the readings)', () => {
    expect(windowEpisodes([p(T0, LOW, 23), p(T0 + 40 * MIN, LOW, 21.0)], low)).toHaveLength(0);
    expect(windowEpisodes([p(T0, LOW, 23), p(T0 + 20 * MIN, LOW, 23), p(T0 + 30 * MIN, LOW, 21.9)], low)).toHaveLength(1);
  });
  it('the start of the fall is the latest point of the highest value', () => {
    const [e] = windowEpisodes([p(T0, LOW, 23), p(T0 + 10 * MIN, LOW, 23), p(T0 + 20 * MIN, LOW, 22.5), p(T0 + 30 * MIN, LOW, 21.9)], low);
    expect(e).toMatchObject({ since: T0 + 10 * MIN, before: 23, detectedAt: T0 + 30 * MIN, lowest: 21.9, endedAt: null });
  });
  it('points without CO₂ or temperature are skipped, they neither open nor close an episode nor count as the highest value', () => {
    const base = [p(T0, LOW, 23), p(T0 + 10 * MIN, null, 24.5), p(T0 + 20 * MIN, LOW, 23), p(T0 + 30 * MIN, LOW, 21.9)];
    const [e] = windowEpisodes(base, low);
    expect(e.before).toBe(23);
    expect(windowEpisodes([...base, p(T0 + 40 * MIN, null, 25), p(T0 + 50 * MIN, LOW, null)], low)[0].endedAt).toBeNull();
    // A point without CO₂ cannot be the one that detects the fall:
    expect(windowEpisodes([p(T0, LOW, 23), p(T0 + 10 * MIN, LOW, 23), p(T0 + 20 * MIN, null, 21.5)], low)).toHaveLength(0);
  });
  it('closes at exactly the lowest value plus 0.5 °C (also with rounding noise), not below', () => {
    const open = [p(T0, LOW, 16.4), p(T0 + 10 * MIN, LOW, 16.4), p(T0 + 20 * MIN, LOW, 15.4), p(T0 + 30 * MIN, LOW, 15.2)];
    expect(windowEpisodes([...open, p(T0 + 40 * MIN, LOW, 15.6)], low)[0].endedAt).toBeNull();
    expect(windowEpisodes([...open, p(T0 + 40 * MIN, LOW, 15.7)], low)[0].endedAt).toBe(T0 + 40 * MIN);
    // 16.4 − 15.9 is 0.4999999999999982 in floating point, and 15.9 is 0.5 above the lowest value 15.4:
    expect(windowEpisodes([p(T0, LOW, 16.4), p(T0 + 10 * MIN, LOW, 16.4), p(T0 + 20 * MIN, LOW, 15.4), p(T0 + 30 * MIN, LOW, 15.9)], low)[0].endedAt).toBe(T0 + 30 * MIN);
  });
  it('a new fall after the episode closed is a second episode; during an open episode no second one opens', () => {
    const points = [
      p(T0, LOW, 23), p(T0 + 10 * MIN, LOW, 23), p(T0 + 20 * MIN, LOW, 21.9), // episode 1
      p(T0 + 30 * MIN, LOW, 20.0), // deeper, same episode
      p(T0 + 40 * MIN, LOW, 22.5), // closed
      p(T0 + 50 * MIN, LOW, 22.5), p(T0 + 60 * MIN, LOW, 22.5),
      p(T0 + 70 * MIN, LOW, 21.0), // episode 2: the level one hour before was 22.5
    ];
    const episodes = windowEpisodes(points, low);
    expect(episodes.map((e) => [e.detectedAt, e.endedAt])).toEqual([[T0 + 20 * MIN, T0 + 40 * MIN], [T0 + 70 * MIN, null]]);
    expect(episodes[0].lowest).toBe(20.0);
  });
  it('restart guard: the mean of 60 to 120 minutes before must be 0.5 °C above, exactly 0.5 passes', () => {
    const guard = (earlier: number, high: number, now: number) => [p(T0 - 120 * MIN, LOW, earlier), p(T0 - 60 * MIN, LOW, earlier), p(T0, LOW, high), p(T0 + 10 * MIN, LOW, high), p(T0 + 20 * MIN, LOW, now)];
    expect(windowEpisodes(guard(21.4, 22, 20.9), low)).toHaveLength(1); // 0.5 above
    expect(windowEpisodes(guard(21.3, 22, 20.9), low)).toHaveLength(0); // 0.4 above
    expect(windowEpisodes(guard(21.0, 22, 20.9), low)).toHaveLength(0);
    // Both limits at exactly their value with rounding noise (16.9 − 15.9 and 16.4 − 15.9 are a hair below 1.0 and 0.5):
    expect(windowEpisodes(guard(16.4, 16.9, 15.9), low)).toHaveLength(1);
  });
  it('the moving lowest value: a point without a known lowest value is skipped', () => {
    expect(windowEpisodes(falling(LOW, 22, 21), () => null)).toEqual([]);
    expect(windowEpisodes(falling(LOW, 22, 21), (t) => (t < T0 + 20 * MIN ? LOW - 1000 : LOW))).toHaveLength(1);
  });
});

describe('too cold, too warm', () => {
  const monday = (hhmm: string) => wall(`2026-12-14 ${hhmm}`);
  /** Used on Friday afternoon (hourly means 500 ppm above the lowest value). */
  const usedFriday: ClimatePoint[] = [p(wall('2026-12-11 14:00'), LOW + 500, 22), p(wall('2026-12-11 15:00'), LOW + 500, 22), p(wall('2026-12-14 03:00'), LOW + 5, 19)];
  const cold = (temps: (number | null)[], at: number, hourly = usedFriday) => {
    const first = monday('06:10');
    const fine = temps.map((temperature, i) => p(first + i * 10 * MIN, LOW + 5, temperature));
    return judge(one(room(fine, hourly, at)), 0, at);
  };

  it('cold Monday morning: a room used on Friday, 17.8 °C between 06:00 and 07:00, listed from 07:00 to 12:00', () => {
    const six = [17.8, 17.8, 17.8, 17.8, 17.8, 17.8];
    expect(cold(six, monday('07:00')).temperatures).toEqual([{ room: '105', kind: 'cold', temperature: 17.8 }]);
    expect(cold(six, monday('11:59')).temperatures).toHaveLength(1);
    expect(cold(six, monday('06:59')).temperatures).toEqual([]);
    expect(cold(six, monday('12:00')).temperatures).toEqual([]);
  });
  it('aired before the first lesson: 22.0 °C between 06:00 and 07:00 and 16.2 °C at 08:00: not listed', () => {
    const fine = [...[0, 1, 2, 3, 4, 5].map((i) => p(monday('06:10') + i * 10 * MIN, LOW + 5, 22.0)), ...[7, 8, 9, 10, 11, 12].map((i) => p(monday('06:10') + i * 10 * MIN, LOW + 5, 16.2))];
    expect(judge(one(room(fine, usedFriday, monday('08:00'))), 0, monday('08:00')).temperatures).toEqual([]);
  });
  it('not in the weekend', () => {
    const at = wall('2026-12-12 08:00'); // Saturday
    const fine = [0, 1, 2, 3, 4, 5].map((i) => p(wall('2026-12-12 06:10') + i * 10 * MIN, LOW + 5, 17.0));
    expect(judge(one(room(fine, usedFriday, at)), 0, at).temperatures).toEqual([]);
    const sunday = wall('2026-12-13 08:00');
    const fineSunday = [0, 1, 2, 3, 4, 5].map((i) => p(wall('2026-12-13 06:10') + i * 10 * MIN, LOW + 5, 17.0));
    expect(judge(one(room(fineSunday, usedFriday, sunday)), 0, sunday).temperatures).toEqual([]);
  });
  it('cold during the holidays: last used more than four days before: not listed', () => {
    const now = wall('2026-12-16 08:00'); // Wednesday
    const fine = [0, 1, 2, 3, 4, 5].map((i) => p(wall('2026-12-16 06:10') + i * 10 * MIN, LOW + 5, 16));
    const usedLong = [p(now - 4 * DAY - 10 * MIN, LOW + 500, 22), p(now - 3 * DAY, LOW + 199, 20)];
    expect(judge(one(room(fine, [...usedLong, ...baseline(now)], now)), 0, now).temperatures).toEqual([]);
    const usedRecently = [p(now - 4 * DAY + 10 * MIN, LOW + IN_USE_MARGIN_PPM, 22)];
    expect(judge(one(room(fine, [...usedRecently, ...baseline(now)], now)), 0, now).temperatures).toHaveLength(1);
  });
  it('the mean must be below 19 °C: exactly 19.0 is not, 18.9 is; at least three points', () => {
    expect(COLD_LIMIT).toBe(19);
    expect(cold([19, 19, 19, 19, 19, 19], monday('07:00')).temperatures).toEqual([]);
    expect(cold([18.9, 18.9, 18.9, 18.9, 18.9, 18.9], monday('07:00')).temperatures).toHaveLength(1);
    expect(cold([null, null, null, null, 17, 17], monday('07:00')).temperatures).toEqual([]);
    expect(cold([null, null, null, 17, 17, 17], monday('07:00')).temperatures).toHaveLength(1);
  });
  it('window of the hour: a point ending at 06:00 is outside, one ending at 07:00 is inside', () => {
    const at = monday('07:00');
    const first = monday('06:00');
    const withEarly = [p(first, LOW, 40), ...[1, 2, 3, 4, 5, 6].map((i) => p(first + i * 10 * MIN, LOW, 18.5))];
    expect(judge(one(room(withEarly, usedFriday, at)), 0, at).temperatures).toEqual([{ room: '105', kind: 'cold', temperature: 18.5 }]);
    const withLate = [...[2, 3, 4, 5].map((i) => p(first + i * 10 * MIN, LOW, 19.2)), p(monday('07:00'), LOW, 15)];
    expect(judge(one(room(withLate, usedFriday, at)), 0, at).temperatures).toHaveLength(1);
  });
  it('winter time and summer time: the hour 06:00 to 07:00 follows the clock on the wall', () => {
    const near = (day: string, utcFirst: string, temps: number[]) => temps.map((temperature, i) => p(Date.parse(`${day}T${utcFirst}:00Z`) + i * 10 * MIN, LOW + 5, temperature));
    const used = (now: number) => [p(now - 2 * DAY, LOW + 500, 22), ...baseline(now)];
    // Monday 15 June 2026 (CEST, UTC+2): 06:10 to 07:00 local is 04:10 to 05:00 UTC.
    const summerNow = Date.parse('2026-06-15T05:00:00Z');
    const summerCold = near('2026-06-15', '04:10', [17, 17, 17, 17, 17, 17]);
    expect(judge(one(room(summerCold, used(summerNow), summerNow)), 0, summerNow).temperatures).toHaveLength(1);
    // The hour after (07:10 to 08:00 local) is cold, the hour before 07:00 is warm: not listed.
    const summerLater = [...near('2026-06-15', '04:10', [21, 21, 21, 21, 21, 21]), ...near('2026-06-15', '05:10', [15, 15, 15, 15, 15, 15])];
    expect(judge(one(room(summerLater, used(summerNow + HOUR), summerNow + HOUR)), 0, summerNow).temperatures).toEqual([]);
    // Monday 26 October 2026, the day after the clocks went back (CET, UTC+1): 06:10 to 07:00 local is 05:10 to 06:00 UTC.
    const winterNow = Date.parse('2026-10-26T06:00:00Z');
    const winterCold = near('2026-10-26', '05:10', [17, 17, 17, 17, 17, 17]);
    expect(judge(one(room(winterCold, used(winterNow), winterNow)), 0, winterNow).temperatures).toHaveLength(1);
    // Monday 30 March 2026, the day after the clocks went forward (CEST): 07:00 local is 05:00 UTC.
    const springNow = Date.parse('2026-03-30T05:00:00Z');
    expect(judge(one(room(near('2026-03-30', '04:10', [17, 17, 17, 17, 17, 17]), used(springNow), springNow)), 0, springNow).temperatures).toHaveLength(1);
    expect(judge(one(room(near('2026-03-30', '04:10', [17, 17, 17, 17, 17, 17]), used(springNow), springNow)), 0, springNow - 10 * MIN).temperatures).toEqual([]); // 06:50 local
  });

  const warm = (temps: number[], now = monday('15:00')) => {
    const fine = temps.map((temperature, i) => p(now - (temps.length - 1 - i) * 10 * MIN, LOW + 300, temperature));
    return judge(one(room(fine, baseline(now))), 0, now);
  };
  it('too warm: the mean of the last two hours above 25 °C, listed with that mean', () => {
    expect(WARM_LIMIT).toBe(25);
    expect(warm(Array(12).fill(25.5)).temperatures).toEqual([{ room: '105', kind: 'warm', temperature: 25.5 }]);
    expect(warm(Array(12).fill(25)).temperatures).toEqual([]);
    expect(warm(Array(12).fill(25.1)).temperatures).toHaveLength(1);
  });
  it('too warm needs at least six points in the last two hours, older points do not count', () => {
    expect(warm(Array(5).fill(30)).temperatures).toEqual([]);
    expect(warm(Array(6).fill(30)).temperatures).toHaveLength(1);
    // 14 points: the two oldest (more than two hours back) are 40 °C and would raise a mean of 24.9 over the limit
    expect(warm([40, 40, ...Array(12).fill(24.9)]).temperatures).toEqual([]);
  });
  it('too warm is not said about a silent room', () => {
    const now = monday('15:00');
    const fine = Array.from({ length: 12 }, (_, i) => p(now - 3 * HOUR - (11 - i) * 10 * MIN, LOW + 300, 27));
    const result = judge(one(room(fine, baseline(now))), 0, now);
    expect(result.temperatures).toEqual([]);
    expect(result.silent).toHaveLength(1);
  });
});

describe('stayed warm while empty', () => {
  const sunday = wall('2026-12-13 19:00');
  const friday = wall('2026-12-11 19:00');
  /** Used until Friday 18:50; the hour mean ending 19:00 still shows people and the airing at the end of the lesson. */
  function weekend(options: { now?: number; temperature?: (t: number) => number; skipHours?: (t: number) => boolean; usedAgain?: boolean } = {}): RoomSeries {
    const now = options.now ?? sunday;
    const temperature = options.temperature ?? ((t: number) => 22.6 + ((t / HOUR) % 8) * 0.1);
    const hourly = run(wall('2026-12-11 12:00'), now, 60, (t) => (t <= friday ? [t === friday ? 650 : 900, t === friday ? 18.0 : 22] : [LOW + 10, temperature(t)]))
      .filter((q) => q.t <= now && !(options.skipHours?.(q.t) ?? false));
    const fine = run(now - 72 * HOUR, now, 10, (t) => [t <= friday - 10 * MIN ? 900 : options.usedAgain && t >= now - 60 * MIN ? 900 : LOW + 10, temperature(t)]);
    return { fine, hourly, lastAt: now };
  }
  it('weekend: last used on Friday at 18:50 and 22.6 to 23.4 °C until Sunday 19:00: listed on Sunday at 19:00 with "empty since Friday" and 22.6 °C', () => {
    const result = judge(one(weekend()), 0, sunday);
    expect(result.warmEmpty).toEqual([{ room: '105', since: friday, sinceIsOpenEnded: false, lowest: 22.6 }]);
    expect(result.warmEmpty[0].since).toBeLessThan(wall('2026-12-12 00:00'));
  });
  it('not before 48 hours of emptiness are over', () => {
    const early = sunday - 10 * MIN;
    expect(judge(one(weekend({ now: early })), 0, early).warmEmpty).toEqual([]);
  });
  it('the mean window that ended at the start of the stretch (airing at the end of the lesson) does not count as part of it', () => {
    // The hourly point at Friday 19:00 has 18 °C; it is "in use", so the lowest value stays 22.6.
    expect(judge(one(weekend()), 0, sunday).warmEmpty[0].lowest).toBe(22.6);
  });
  it('room cools down: 19.5 °C on Saturday: not listed; exactly 21.0 °C is still listed', () => {
    const cools = (t: number) => (t >= wall('2026-12-12 12:00') && t <= wall('2026-12-12 13:00') ? 19.5 : 23);
    expect(judge(one(weekend({ temperature: cools })), 0, sunday).warmEmpty).toEqual([]);
    expect(EMPTY_MIN_TEMPERATURE).toBe(21);
    expect(judge(one(weekend({ temperature: () => 21 })), 0, sunday).warmEmpty).toEqual([{ room: '105', since: friday, sinceIsOpenEnded: false, lowest: 21 }]);
    expect(judge(one(weekend({ temperature: () => 20.9 })), 0, sunday).warmEmpty).toEqual([]);
  });
  it('used again: not listed', () => {
    expect(judge(one(weekend({ usedAgain: true })), 0, sunday).warmEmpty).toEqual([]);
  });
  it('readings must cover 80 percent of the hours: 39 of 48 is enough, 38 is not (hourly points without CO₂ do not count)', () => {
    const dropFirst = (n: number) => (t: number) => t > friday && (t - friday) / HOUR <= n; // leaves out the first hours after Friday 19:00
    expect(judge(one(weekend({ skipHours: dropFirst(9) })), 0, sunday).warmEmpty).toHaveLength(1); // 39 points left
    expect(judge(one(weekend({ skipHours: dropFirst(10) })), 0, sunday).warmEmpty).toEqual([]); // 38 points left
    const series = weekend();
    const holes = { ...series, hourly: series.hourly.map((q) => (q.t > friday && (q.t - friday) / HOUR <= 10 ? { ...q, co2: null } : q)) };
    expect(judge(one(holes), 0, sunday).warmEmpty).toEqual([]);
  });
  it('no use at all in the data: the stretch is open-ended and starts at the first hourly point', () => {
    const now = wall('2026-12-14 12:00');
    const hourly = run(now - 7 * DAY + HOUR, now, 60, () => [LOW + 5, 22]);
    const fine = run(now - 72 * HOUR, now, 10, () => [LOW + 5, 22]);
    expect(judge(one({ fine, hourly, lastAt: now }), 0, now).warmEmpty).toEqual([{ room: '105', since: hourly[0].t, sinceIsOpenEnded: true, lowest: 22 }]);
  });
  it('silent rooms are not judged', () => {
    const series = { ...weekend(), lastAt: sunday - HOUR };
    expect(judge(one(series), 0, sunday).warmEmpty).toEqual([]);
  });
});

describe('rooms without current readings', () => {
  const now = wall('2026-12-14 12:00');
  const series = (lastAt: number) => room([p(lastAt, LOW + 10, 22)], baseline(now), lastAt);
  it('silent for three hours: under "no statement possible" with the time, not counted as checked', () => {
    const result = judge(one(series(now - 3 * HOUR), '118'), 0, now);
    expect(result.silent).toEqual([{ room: '118', lastAt: now - 3 * HOUR }]);
    expect(result.checked).toBe(0);
    expect(result.latestAt).toBe(now - 3 * HOUR);
  });
  it('exactly 30 minutes old is current, one millisecond more is silent', () => {
    expect(judge(one(series(now - SILENT_AFTER_MS)), 0, now)).toMatchObject({ silent: [], checked: 1 });
    expect(judge(one(series(now - SILENT_AFTER_MS - 1)), 0, now)).toMatchObject({ checked: 0 });
  });
  it('a measured room without any fine point is silent and has no finding, but is no error', () => {
    const result = judge(one({ fine: [], hourly: [], lastAt: now - 5 * DAY }), 0, now);
    expect(result).toMatchObject({ windows: [], temperatures: [], warmEmpty: [], checked: 0 });
    expect(result.silent).toHaveLength(1);
  });
  it('a current room with no points at all is checked and has no finding', () => {
    expect(judge(one({ fine: [], hourly: [], lastAt: now }), 0, now)).toMatchObject({ windows: [], checked: 1 });
  });
});

describe('simulated rooms and the summary', () => {
  it('one measured room and 106 with simulated values: the numbers are passed through, the measured room is the only one counted', () => {
    const now = wall('2026-12-14 12:00');
    const result = judge(one(room([p(now, 500, 22)], baseline(now))), 106, now);
    expect(result).toMatchObject({ checked: 1, simulated: 106, windows: [], temperatures: [], warmEmpty: [], silent: [] });
  });
  it('nothing found: empty lists, the rooms checked, until when the readings reach', () => {
    const now = wall('2026-12-14 12:00');
    const rooms = new Map([
      ['105', room([p(now - 5 * MIN, 500, 22)], baseline(now), now - 5 * MIN)],
      ['106', room([p(now - 2 * MIN, 500, 22)], baseline(now), now - 2 * MIN)],
    ]);
    expect(judge(rooms, 0, now)).toEqual({ windows: [], temperatures: [], warmEmpty: [], silent: [], checked: 2, simulated: 0, latestAt: now - 2 * MIN, summerNote: false });
  });
  it('no rooms: nothing, latestAt is null', () => {
    expect(judge(new Map(), 0, wall('2026-12-14 12:00'))).toMatchObject({ checked: 0, latestAt: null });
  });
  it.each([
    ['30 April, 23:59', '2026-04-30 23:59', false],
    ['1 May, 00:00', '2026-05-01 00:00', true],
    ['15 June', '2026-06-15 12:00', true],
    ['30 September, 23:59', '2026-09-30 23:59', true],
    ['1 October, 00:00', '2026-10-01 00:00', false],
    ['14 December', '2026-12-14 12:00', false],
  ])('summer note on %s', (_name, local, expected) => {
    expect(judge(new Map(), 0, wall(local)).summerNote).toBe(expected);
  });
});

describe('order and groups', () => {
  const now = wall('2026-12-14 12:00');
  const old = (id: string): [string, RoomSeries] => [id, { fine: [], hourly: [], lastAt: now - 2 * HOUR }];
  it('by floor in building order, then by room, rooms of no known floor last', () => {
    const rooms = new Map([old('X99'), old('105'), old('E10'), old('1Aula'), old('E2'), old('U01'), old('T3'), old('204')]);
    expect(judge(rooms, 0, now).silent.map((s) => s.room)).toEqual(['U01', 'E2', 'E10', '1Aula', '105', '204', 'T3', 'X99']);
  });
  it('a room can be listed in more than one group: window open and too cold on Monday morning', () => {
    const at = wall('2026-12-14 07:00');
    const start = wall('2026-12-14 04:00');
    const temps = [21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 21, 20, 19, 18.5, 18.2, 18, 17.9, 17.8]; // from 04:00, falling from 06:00
    const fine = temps.map((temperature, i) => p(start + i * 10 * MIN, LOW + 5, temperature));
    const hourly = [p(wall('2026-12-11 14:00'), LOW + 600, 22), p(wall('2026-12-11 15:00'), LOW + 600, 22)];
    const result = judge(one(room(fine, [...hourly, ...baseline(at)], at)), 0, at);
    expect(result.windows).toHaveLength(1);
    expect(result.temperatures).toHaveLength(1);
    expect(result.temperatures[0].kind).toBe('cold');
  });
  it('findings of several rooms follow the same order', () => {
    const at = wall('2026-12-14 22:10');
    const fine = run(wall('2026-12-14 18:00'), at, 10, (t) => [t <= wall('2026-12-14 21:30') ? 900 : LOW + 10, t <= wall('2026-12-14 21:40') ? 22.9 : 21.0]);
    const rooms = new Map([['204', room(fine, baseline(at))], ['E10', room(fine, baseline(at))], ['105', room(fine, baseline(at))]]);
    expect(judge(rooms, 0, at).windows.map((w) => w.room)).toEqual(['E10', '105', '204']);
  });
});

describe('recorded readings of room 105 (10-minute means, 21 November to 21 December 2026)', () => {
  const points: ClimatePoint[] = fixture('caretaker105.csv')
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => {
      const [t, co2, temperature] = line.split(',');
      return { t: Date.parse(t), co2: cellNumber(co2), temperature: cellNumber(temperature) };
    })
    .sort((a, b) => a.t - b.t);
  /** The lowest CO₂ of the room in the seven days up to `t`. */
  const lowAt = (t: number) => {
    let low: number | null = null;
    for (const q of points) if (q.t <= t && q.t >= t - 7 * DAY && q.co2 !== null && (low === null || q.co2 < low)) low = q.co2;
    return low;
  };
  const episodes = windowEpisodes(points, lowAt);
  const clock = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vienna', weekday: 'short' });
  const local = (t: number) => clock.format(t).replace(',', '');

  it('the fixture has the readings with their gaps (null CO₂ and null temperature, unordered rows)', () => {
    expect(points.length).toBeGreaterThan(3900);
    expect(points.some((q) => q.co2 === null)).toBe(true);
    expect(points.some((q) => q.temperature === null)).toBe(true);
  });
  it('finds exactly the 13 episodes of the reference', () => {
    expect(episodes.map((e) => local(e.detectedAt))).toEqual([
      '2026-11-23 07:50',
      '2026-11-24 20:20',
      '2026-11-26 07:50',
      '2026-12-02 08:40',
      '2026-12-09 16:00',
      '2026-12-10 07:50',
      '2026-12-11 07:40',
      '2026-12-11 14:20',
      '2026-12-14 11:10',
      '2026-12-15 07:50',
      '2026-12-16 08:40',
      '2026-12-18 07:40',
      '2026-12-21 07:50',
    ]);
  });
  it('none is detected on a Saturday or Sunday, none lasts longer than 90 minutes, none on 22 November (the restart of the box)', () => {
    for (const e of episodes) {
      expect(['Sat', 'Sun']).not.toContain(weekday.format(e.detectedAt));
      expect(local(e.detectedAt).startsWith('2026-11-22')).toBe(false);
      expect(e.endedAt).not.toBeNull();
      expect((e.endedAt as number) - e.detectedAt).toBeLessThanOrEqual(90 * MIN);
    }
  });
});
