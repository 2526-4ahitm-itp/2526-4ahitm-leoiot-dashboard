// The room given in the explorer's address, `/3d/?room=<room id>` (spec platform/room-links,
// "A room has an address in each web application"): which floor to show for it, or that the
// model has no such room. `/3d/?navigate=<room id>` starts navigation to a room instead
// (spec model3d/room-navigation, "Navigation can be started from the address").

import { floorOf, type FloorId } from './rooms';

// Room ids of platform/data-contract: letters, digits and dots only
const ROOM_ID = /^[A-Za-z0-9.]+$/;
const MAX_ROOM_LENGTH = 32;

function param(search: string, name: string): string | null {
  const room = new URLSearchParams(search).get(name);
  return room === null || room === '' ? null : room.slice(0, MAX_ROOM_LENGTH);
}

/** The `room` of the address as written, or null when the address names no room. */
export function roomFromAddress(search: string): string | null {
  return param(search, 'room');
}

/** The `navigate` of the address as written, or null when the address names none. */
export function navigateFromAddress(search: string): string | null {
  return param(search, 'navigate');
}

export type AddressAction = { kind: 'navigate'; room: string } | { kind: 'open'; room: string } | null;

/** What the address asks for once the models are there; `navigate` wins over `room`. */
export function addressAction(search: string): AddressAction {
  const navigate = navigateFromAddress(search);
  if (navigate !== null) return { kind: 'navigate', room: navigate };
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
