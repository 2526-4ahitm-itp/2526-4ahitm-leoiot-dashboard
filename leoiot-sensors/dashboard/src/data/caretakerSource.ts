// Where the caretaker page gets its readings (design D3): ten-minute means of the last 72 hours,
// hourly means of seven days and the latest reading per room, all of physical devices only. The
// first load fetches everything; every five minutes the hourly and latest queries are repeated and
// only the last 30 minutes of the ten-minute means are fetched again and merged into what is held.
// The query and the timers are injected, so that tests need neither a database nor real time.
import { parseAnnotatedCsv, type CsvRecord } from '../core/csv';
import type { ClimatePoint, RoomSeries } from '../core/caretaker';
import { climateMeansQuery, roomsLatestQuery } from '../core/flux';
import { isValidRoomId } from '../core/room';
import { cellNumber } from '../core/snapshot';
import type { Query } from './api';
import type { Timers } from './feed';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How often the page brings its readings up to date. */
export const REFRESH_MS = 5 * MINUTE;
/** Length of the fine means, and how much of them is held. */
export const FINE_STEP_MS = 10 * MINUTE;
export const FINE_SPAN_MS = 72 * HOUR;
/** Length of the hourly means, and how much of them is loaded. */
export const HOURLY_STEP_MS = HOUR;
export const HOURLY_SPAN_MS = 7 * 24 * HOUR;
/** A normal round fetches only this much of the fine means again (the last window of the last round was cut short). */
export const FINE_REFRESH_MS = 30 * MINUTE;
/** When the last successful load is older than this (failed rounds, a sleeping laptop), the whole 72 hours are loaded again. */
export const FULL_RELOAD_AFTER_MS = 25 * MINUTE;

/** Rows of `climateMeansQuery`: the points per room, ascending; rows with a bad room or time, or without any value, are dropped. */
export function parseClimateMeans(records: readonly CsvRecord[]): Map<string, ClimatePoint[]> {
  const rooms = new Map<string, ClimatePoint[]>();
  for (const r of records) {
    const room = r.room ?? '';
    const t = Date.parse(r._time ?? '');
    if (!isValidRoomId(room) || !Number.isFinite(t)) continue;
    const co2 = cellNumber(r.co2);
    const temperature = cellNumber(r.temperature);
    if (co2 === null && temperature === null) continue;
    const list = rooms.get(room) ?? [];
    list.push({ t, co2, temperature });
    rooms.set(room, list);
  }
  for (const list of rooms.values()) list.sort((a, b) => a.t - b.t);
  return rooms;
}

export interface Latest {
  /**
   * Newest complete reading per measured room: the older of its newest CO2 and its newest
   * temperature. A box whose CO2 sensor failed still sends temperatures, but its windows cannot be
   * judged any more, so the room must not count as current.
   */
  measured: Map<string, number>;
  /** Rooms with simulated readings only. */
  simulated: number;
}

/** Rows of `roomsLatestQuery`: a room is measured when any row of a physical device exists for it. */
export function parseLatestRooms(records: readonly CsvRecord[]): Latest {
  const newest = new Map<string, Map<string, number>>();
  const simulated = new Set<string>();
  for (const r of records) {
    const room = r.room ?? '';
    const at = Date.parse(r._time ?? '');
    if (!isValidRoomId(room) || !Number.isFinite(at)) continue;
    if (r.source === 'sensor') {
      const fields = newest.get(room) ?? new Map<string, number>();
      fields.set(r._field ?? '', Math.max(fields.get(r._field ?? '') ?? at, at));
      newest.set(room, fields);
    }
    else if (r.source === 'simulated') simulated.add(room);
  }
  const measured = new Map<string, number>();
  for (const [room, fields] of newest) {
    simulated.delete(room);
    const needed = ['co2', 'temperature'].flatMap((name) => fields.get(name) ?? []);
    measured.set(room, Math.min(...(needed.length > 0 ? needed : fields.values())));
  }
  return { measured, simulated: simulated.size };
}

/** Queries start on the clock: windows are aligned to it, and a start in the middle of a window would cut the first one short. */
const alignDown = (ms: number, step: number) => Math.floor(ms / step) * step;

export interface CaretakerSourceOptions {
  query: Query;
  timers: Timers;
  /** The clock; tests move it. */
  now: () => number;
  /** Called after every round, whether it worked or not. */
  onChange: () => void;
}

export interface CaretakerSource {
  /** The measured rooms with their means; the same map until the next successful round. */
  rooms(): ReadonlyMap<string, RoomSeries>;
  /** Rooms with simulated readings only. */
  simulatedRooms(): number;
  /** True once a load has worked; before that `rooms()` is empty. */
  ready(): boolean;
  /** The last round failed (cleared by the next success); the data of the round before is kept. */
  failed(): boolean;
  /** Time at which the last successful round started, or null. */
  lastLoadAt(): number | null;
  stop(): void;
}

export function startCaretakerSource(o: CaretakerSourceOptions): CaretakerSource {
  let fine = new Map<string, ClimatePoint[]>();
  let rooms: ReadonlyMap<string, RoomSeries> = new Map();
  let simulated = 0;
  let ready = false;
  let failed = false;
  let lastLoadAt: number | null = null;
  let running = false;
  let stopped = false;

  async function round(): Promise<void> {
    if (running || stopped) return; // rounds never overlap: a slow one makes the next tick wait for the one after
    running = true;
    const at = o.now();
    try {
      const full = lastLoadAt === null || at - lastLoadAt > FULL_RELOAD_AFTER_MS;
      const fineStart = alignDown(at - (full ? FINE_SPAN_MS : FINE_REFRESH_MS), FINE_STEP_MS);
      const hourlyStart = alignDown(at - HOURLY_SPAN_MS, HOURLY_STEP_MS);
      const [fineRows, hourlyRows, latestRows] = await Promise.all([
        o.query(climateMeansQuery(fineStart, at, '10m')),
        o.query(climateMeansQuery(hourlyStart, at, '1h')),
        o.query(roomsLatestQuery()),
      ]);
      const fresh = parseClimateMeans(parseAnnotatedCsv(fineRows));
      const hourly = parseClimateMeans(parseAnnotatedCsv(hourlyRows));
      const latest = parseLatestRooms(parseAnnotatedCsv(latestRows));
      if (stopped) return;
      // Merge: what was held after the start of the new answer is replaced by it (this includes the cut-short last window), and what is too old goes.
      const oldest = at - FINE_SPAN_MS;
      const merged = new Map<string, ClimatePoint[]>();
      for (const room of new Set([...fine.keys(), ...fresh.keys()])) {
        const kept = (fine.get(room) ?? []).filter((p) => p.t <= fineStart && p.t >= oldest);
        const points = [...kept, ...(fresh.get(room) ?? []).filter((p) => p.t >= oldest)];
        if (points.length > 0) merged.set(room, points);
      }
      fine = merged;
      const next = new Map<string, RoomSeries>();
      for (const [room, lastAt] of latest.measured) next.set(room, { fine: fine.get(room) ?? [], hourly: hourly.get(room) ?? [], lastAt });
      rooms = next;
      simulated = latest.simulated;
      failed = false;
      ready = true;
      lastLoadAt = at;
    } catch {
      if (stopped) return;
      failed = true; // the next round tries again; what was loaded before stays
    } finally {
      running = false;
    }
    o.onChange();
  }

  void round();
  const timer = o.timers.setInterval(() => void round(), REFRESH_MS);
  return {
    rooms: () => rooms,
    simulatedRooms: () => simulated,
    ready: () => ready,
    failed: () => failed,
    lastLoadAt: () => lastLoadAt,
    stop() {
      stopped = true;
      o.timers.clearInterval(timer);
    },
  };
}
