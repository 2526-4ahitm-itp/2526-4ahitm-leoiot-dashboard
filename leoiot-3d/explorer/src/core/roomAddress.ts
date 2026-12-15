// The room given in the explorer's address, `/3d/?room=<room id>` (spec platform/room-links,
// "A room has an address in each web application"): which floor to show for it, or that the
// model has no such room. `/3d/?navigate=<stops>` starts navigation over one room or several,
// separated by commas, instead (spec model3d/room-navigation, "Navigation can be started from
// the address"), and while a route is active the address names its stops ("The address follows
// the active route"; spec model3d/route-qr-code encodes the same address).

import { floorOf, type FloorId } from './rooms';

// Room ids of platform/data-contract: letters, digits and dots only
const ROOM_ID = /^[A-Za-z0-9.]+$/;
const MAX_ROOM_LENGTH = 32;
// Keeps a shared address, and the QR code made from it, short enough to scan reliably
export const MAX_STOPS = 10;

function param(search: string, name: string): string | null {
  const room = new URLSearchParams(search).get(name);
  return room === null || room === '' ? null : room.slice(0, MAX_ROOM_LENGTH);
}

/** The `room` of the address as written, or null when the address names no room. */
export function roomFromAddress(search: string): string | null {
  return param(search, 'room');
}

/**
 * The stops of the address's `navigate` as written, in order: split at commas, trimmed, empty
 * entries dropped, at most {@link MAX_STOPS} of at most 32 characters each. Null when it names none.
 */
export function navigateFromAddress(search: string): string[] | null {
  const value = new URLSearchParams(search).get('navigate');
  if (value === null) return null;
  const stops = value
    .split(',')
    .map((stop) => stop.trim())
    .filter((stop) => stop !== '')
    .slice(0, MAX_STOPS)
    .map((stop) => stop.slice(0, MAX_ROOM_LENGTH));
  return stops.length === 0 ? null : stops;
}

export type AddressAction = { kind: 'navigate'; stops: string[] } | { kind: 'open'; room: string } | null;

/** What the address asks for once the models are there; `navigate` wins over `room`. */
export function addressAction(search: string): AddressAction {
  const stops = navigateFromAddress(search);
  if (stops !== null) return { kind: 'navigate', stops };
  const room = roomFromAddress(search);
  return room === null ? null : { kind: 'open', room };
}

export type RoomTarget = { found: true; floor: FloorId } | { found: false };

/**
 * Where the room lies: its floor by the room id's first character, if that floor's model has the
 * room. An id that breaks the room id rule, or a room the model does not have, is not found.
 */
export function resolveRoom(room: string, hasRoom: (floor: FloorId, room: string) => boolean): RoomTarget {
  if (!ROOM_ID.test(room)) return { found: false };
  const floor = floorOf(room);
  return floor !== null && hasRoom(floor, room) ? { found: true, floor } : { found: false };
}

/**
 * `current` with the route's stops as its `navigate` (and without `room`), or without `navigate`
 * when `stops` is null or empty; every other part of the address is kept. The commas between
 * stops are written as they are, not as `%2C`: room ids never contain one, and the address stays
 * readable and its QR code small.
 */
export function routeAddress(current: URL, stops: readonly string[] | null): URL {
  const url = new URL(current.href);
  const params = url.searchParams;
  if (stops && stops.length > 0) {
    params.delete('room');
    params.set('navigate', stops.join(','));
  } else {
    params.delete('navigate');
  }
  const search = params.toString().replace(/%2C/gi, ',');
  url.search = search === '' ? '' : `?${search}`;
  return url;
}

/** The explorer's start address: where it was opened from, without any query or fragment. */
export function startAddress(current: URL): URL {
  return new URL(current.origin + current.pathname);
}
