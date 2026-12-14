// What the MCP tools answer, computed with the explorer's own rules (spec
// model3d/ai-connector, "The server answers like the explorer"; design D2, D5).
// Nothing here knows about MCP or the network: tools.ts wraps these answers.

import { freshness } from 'leoiot-3d-explorer/src/core/age';
import { floorOf, type FloorId } from 'leoiot-3d-explorer/src/core/rooms';
import { filterRooms } from 'leoiot-3d-explorer/src/core/roomSearch';
import { co2Status, type Co2Status } from 'leoiot-3d-explorer/src/core/status';
import { readingTime } from 'leoiot-3d-explorer/src/core/time';
import type { RoomStore } from 'leoiot-3d-explorer/src/core/store';
import { routeMarkers } from 'leoiot-3d-explorer/src/nav/markers';
import { knownRooms, routeFloors, routeTo } from 'leoiot-3d-explorer/src/nav/route';
import { ROOM_POSITIONS } from 'leoiot-3d-explorer/src/nav/room-positions.generated';
import { strings } from 'leoiot-3d-explorer/src/ui/strings';

export const MAX_SEARCH_RESULTS = 20;

/** Where the answers' links point to, e.g. `https://vm23.htl-leonding.ac.at`. */
export interface Context {
  readonly store: RoomStore;
  readonly publicBase: string;
  readonly now: () => number;
}

export type StatusName = 'good' | 'elevated' | 'high';
const STATUS_NAME: Record<Co2Status, StatusName> = { green: 'good', yellow: 'elevated', red: 'high' };

/** The explorer's names of the floors: "Basement", "Ground floor", "Floor 1", "Floor 2", "Gym". */
export function floorName(floor: FloorId): string {
  return strings.views[floor];
}

const ROOMS = knownRooms();

/** The room id of the building model the text names, ignoring case and surrounding spaces; null when there is none. */
export function findRoom(text: string): string | null {
  const wanted = text.trim();
  if (ROOMS.includes(wanted)) return wanted;
  const lower = wanted.toLowerCase();
  return ROOMS.find((r) => r.toLowerCase() === lower) ?? null;
}

function floorOfRoom(room: string): FloorId {
  return floorOf(room) ?? ROOM_POSITIONS[room].floor;
}

function link(ctx: Context, param: 'room' | 'navigate', room: string): string {
  return `${ctx.publicBase.replace(/\/+$/, '')}/3d/?${param}=${encodeURIComponent(room)}`;
}

export interface RoomRef {
  room: string;
  floor: string;
  link: string;
}

function roomRef(ctx: Context, room: string): RoomRef {
  return { room, floor: floorName(floorOfRoom(room)), link: link(ctx, 'room', room) };
}

/** `search_rooms`: rooms whose id contains the text, in the order of the explorer's search box. */
export function searchRooms(ctx: Context, query: string): RoomRef[] {
  return filterRooms(query, ROOMS, MAX_SEARCH_RESULTS).map((room) => roomRef(ctx, room));
}

export interface RoomClimate extends RoomRef {
  /** False: the room has never reported (the explorer's "No data for room"). */
  hasData: boolean;
  co2?: { ppm: number; status: StatusName };
  temperature?: { celsius: number };
  /** When the values were measured, ISO 8601 (UTC). */
  measuredAt?: string;
  /** The same in school time (Europe/Vienna) as the explorer shows it, e.g. "13:05:22" or "2026-10-29 13:05:22". */
  measuredAtSchoolTime?: string;
  /** No new reading for more than 5 minutes, as the explorer judges it. */
  outdated?: boolean;
}

/** `room_climate` for a room id of the model (see {@link findRoom}). */
export function roomClimate(ctx: Context, room: string): RoomClimate {
  const reading = ctx.store.get(room);
  const ref = roomRef(ctx, room);
  if (!reading || (reading.co2 === undefined && reading.temperature === undefined)) return { ...ref, hasData: false };
  const out: RoomClimate = {
    ...ref,
    hasData: true,
    measuredAt: new Date(reading.ts).toISOString(),
    measuredAtSchoolTime: readingTime(reading.ts, ctx.now()),
    outdated: freshness(reading.ts, ctx.now()) === 'stale',
  };
  if (reading.co2 !== undefined) out.co2 = { ppm: Math.round(reading.co2), status: STATUS_NAME[co2Status(reading.co2)] };
  if (reading.temperature !== undefined) out.temperature = { celsius: Math.round(reading.temperature * 10) / 10 };
  return out;
}

export interface RoomsClimateQuery {
  measure?: 'co2' | 'temperature';
  above?: number;
  below?: number;
  order?: 'highest' | 'lowest';
  includeOutdated?: boolean;
}

function valueOf(c: RoomClimate, measure: 'co2' | 'temperature'): number | undefined {
  return measure === 'co2' ? c.co2?.ppm : c.temperature?.celsius;
}

/**
 * `rooms_climate`: every room with values for the chosen measure (CO₂ unless asked otherwise),
 * optionally only those above and/or below a value, highest first unless `order` is `lowest`.
 * Outdated values only when asked for. Compares the values as the explorer shows them (ppm
 * rounded, °C to one decimal), so a room shown at 1200 ppm is never "above 1200".
 */
export function roomsClimate(ctx: Context, q: RoomsClimateQuery): RoomClimate[] {
  const measure = q.measure ?? 'co2';
  const rows: { climate: RoomClimate; value: number }[] = [];
  for (const room of ROOMS) {
    const climate = roomClimate(ctx, room);
    const value = valueOf(climate, measure);
    if (value === undefined) continue;
    if (climate.outdated && !q.includeOutdated) continue;
    if (q.above !== undefined && !(value > q.above)) continue;
    if (q.below !== undefined && !(value < q.below)) continue;
    rows.push({ climate, value });
  }
  const sign = q.order === 'lowest' ? 1 : -1;
  rows.sort((a, b) => sign * (a.value - b.value) || a.climate.room.localeCompare(b.climate.room));
  return rows.map((r) => r.climate);
}

export interface RouteStep {
  text: string;
  floor: string;
}

export interface Route {
  room: string;
  floors: string[];
  steps: RouteStep[];
  link: string;
}

/**
 * `route_to`: the route the explorer draws to a room, as steps in walking order: the start, every
 * turn and stairs of the explorer's route markers, the arrival. Null for a room without a route.
 */
export function routeSteps(ctx: Context, room: string): Route | null {
  const result = routeTo([room]);
  if (!result.ok) return null;
  const { points } = result;
  const first = points[0].floor;
  const last = points[points.length - 1].floor;
  const steps: RouteStep[] = [{ text: 'Start at the entrance', floor: floorName(first) }];
  // A single-destination route has no stop but the destination itself, which `stops: [room]` never
  // marks (stopMarkers skips the last stop) — so only turn/stairs markers ever reach this loop.
  for (const m of routeMarkers(points, [room])) {
    if (m.kind === 'stop') continue;
    const text = m.kind === 'turn' ? `Turn ${m.direction}` : `Stairs ${m.direction} to ${floorName(m.toFloor)}`;
    steps.push({ text, floor: floorName(m.point.floor) });
  }
  steps.push({ text: `Arrive at ${room}`, floor: floorName(last) });
  return { room, floors: routeFloors(points).map(floorName), steps, link: link(ctx, 'navigate', room) };
}
