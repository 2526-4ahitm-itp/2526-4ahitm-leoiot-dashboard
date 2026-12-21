// The Flux queries (design D10). Only fixed text plus the room id and the source go into them, and
// both are checked here, whatever the caller did before.
import { LIMIT_BAD } from './air';
import { assertRoomId } from './room';
import type { Every } from './ranges';

export const BUCKET = 'server_data';
export const MEASUREMENT = 'room_climate';
export const SOURCES = ['sensor', 'simulated'] as const;
export type Source = (typeof SOURCES)[number];

export function isSource(value: unknown): value is Source {
  return value === 'sensor' || value === 'simulated';
}

/** How far back the latest values are searched; a room silent for longer counts as without data. */
export const LATEST_LOOKBACK = '30d';

const FIELDS = `r._field == "co2" or r._field == "temperature" or r._field == "humidity"`;

/**
 * The newest value of each field per series (device and source), with its time and tags. The caller
 * picks the newest reading overall and takes its source as the source of the shown readings.
 */
export function latestQuery(room: string): string {
  assertRoomId(room);
  return [
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: -${LATEST_LOOKBACK})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}" and r.room == "${room}")`,
    `  |> filter(fn: (r) => ${FIELDS})`,
    `  |> last()`,
    `  |> keep(columns: ["_time", "_value", "_field", "device", "source"])`,
  ].join('\n');
}

/**
 * Like `latestQuery`, for every room: the newest value of each field per series (room, device and
 * source). The room list takes its rooms from this while the live channel is down.
 */
export function roomsLatestQuery(): string {
  return [
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: -${LATEST_LOOKBACK})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}")`,
    `  |> filter(fn: (r) => ${FIELDS})`,
    `  |> last()`,
    `  |> keep(columns: ["_time", "_value", "_field", "room", "device", "source"])`,
  ].join('\n');
}

/**
 * Means of fixed windows (five minutes for 24 h, thirty for 7 days), all devices of the room and
 * source merged, empty windows kept so that they come back as gaps, one row per window with the
 * fields as columns. The window's time is its end (its start for 4h and 1d windows).
 */
export function historyQuery(room: string, source: Source, bounds: { start: number; end: number }, every: Every): string {
  assertRoomId(room);
  if (!isSource(source)) throw new Error('invalid source');
  const { start, end } = bounds;
  const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
  // Long windows start at local midnight (not UTC) and are stamped at their start; short ones stay as they were.
  const long = every === '4h' || every === '1d';
  return [
    ...(long ? [`import "timezone"`, `option location = timezone.location(name: "Europe/Vienna")`] : []),
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: ${iso(start)}, stop: ${iso(end)})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}" and r.room == "${room}" and r.source == "${source}")`,
    `  |> filter(fn: (r) => ${FIELDS})`,
    `  |> keep(columns: ["_start", "_stop", "_time", "_value", "_field"])`,
    `  |> group(columns: ["_field"])`,
    `  |> aggregateWindow(every: ${every}, fn: mean, createEmpty: true${long ? ', timeSrc: "_start"' : ''})`,
    `  |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")`,
  ].join('\n');
}

/**
 * The highest single CO2 reading of the room and source from `startMs` (local midnight) until
 * `endMs` (now), all devices merged, with the time it was taken.
 */
export function peakQuery(room: string, source: Source, startMs: number, endMs: number): string {
  assertRoomId(room);
  if (!isSource(source)) throw new Error('invalid source');
  const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return [
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: ${iso(startMs)}, stop: ${iso(endMs)})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}" and r.room == "${room}" and r.source == "${source}")`,
    `  |> filter(fn: (r) => r._field == "co2")`,
    `  |> group()`,
    `  |> max()`,
    `  |> keep(columns: ["_time", "_value"])`,
  ].join('\n');
}

/**
 * The number of whole minutes from `startMs` (local midnight) until `endMs` (now) in which the
 * highest stored CO2 reading of the room and source (all devices merged) is above the red limit.
 * One row with the count, or no row when there is no such minute.
 */
export function aboveMinutesQuery(room: string, source: Source, startMs: number, endMs: number): string {
  assertRoomId(room);
  if (!isSource(source)) throw new Error('invalid source');
  const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return [
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: ${iso(startMs)}, stop: ${iso(endMs)})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}" and r.room == "${room}" and r.source == "${source}")`,
    `  |> filter(fn: (r) => r._field == "co2")`,
    `  |> group()`,
    `  |> aggregateWindow(every: 1m, fn: max, createEmpty: false)`,
    `  |> filter(fn: (r) => r._value > ${LIMIT_BAD}.0)`,
    `  |> count()`,
    `  |> keep(columns: ["_value"])`,
  ].join('\n');
}

/** The window lengths of the caretaker page: ten minutes for the last 72 hours, one hour for seven days. */
export type ClimateEvery = '10m' | '1h';

/**
 * Means of fixed windows for all rooms at once, only readings of physical devices (`source == "sensor"`),
 * only CO2 and temperature, all devices of a room merged, windows without readings left out, one row per
 * room and window with `room`, `_time`, `co2` and `temperature`. The window's time is its end; the last
 * window is cut at `endMs` and stamped with it. Windows are aligned to the clock, so `startMs` should be
 * aligned too (a window cut at the start would be a short one).
 */
export function climateMeansQuery(startMs: number, endMs: number, every: ClimateEvery): string {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) throw new Error('invalid time range');
  if (every !== '10m' && every !== '1h') throw new Error('invalid window');
  const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
  return [
    `from(bucket: "${BUCKET}")`,
    `  |> range(start: ${iso(startMs)}, stop: ${iso(endMs)})`,
    `  |> filter(fn: (r) => r._measurement == "${MEASUREMENT}" and r.source == "sensor")`,
    `  |> filter(fn: (r) => r._field == "co2" or r._field == "temperature")`,
    `  |> keep(columns: ["_start", "_stop", "_time", "_value", "_field", "room"])`,
    `  |> group(columns: ["room", "_field"])`,
    `  |> aggregateWindow(every: ${every}, fn: mean, createEmpty: false)`,
    `  |> pivot(rowKey: ["room", "_time"], columnKey: ["_field"], valueColumn: "_value")`,
  ].join('\n');
}
