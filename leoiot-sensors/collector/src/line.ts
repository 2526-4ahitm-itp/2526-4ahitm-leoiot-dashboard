// InfluxDB line protocol for measurement room_climate (platform/data-contract:
// "Room-climate readings are stored as room_climate").
import type { Device, Quantity } from './devices.js';

/** Tag values: backslash-escape comma, equals sign and space. */
export function escapeTag(value: string): string {
  return value.replace(/[,= ]/g, (c) => `\\${c}`);
}

/** One point with one field; floats are written without the integer suffix. */
export function toLine(device: Device, quantity: Quantity, value: number, timestampNs: bigint): string {
  // Tags in key order (device, room, source), as InfluxDB recommends.
  return (
    `room_climate,device=${escapeTag(device.device)},room=${escapeTag(device.room)},` +
    `source=${escapeTag(device.source)} ${quantity}=${value} ${timestampNs}`
  );
}

/** One point with all the given fields, in a fixed order, at the given timestamp (a reading of a readings topic). */
export function toReadingLine(device: Device, values: Partial<Record<Quantity, number>>, timestampNs: bigint): string {
  const fields = (['co2', 'temperature', 'humidity'] as const)
    .filter((q) => values[q] !== undefined)
    .map((q) => `${q}=${values[q]}`)
    .join(',');
  return (
    `room_climate,device=${escapeTag(device.device)},room=${escapeTag(device.room)},` +
    `source=${escapeTag(device.source)} ${fields} ${timestampNs}`
  );
}

/** A measurement time (ms) as a nanosecond timestamp, exactly: the same time always gives the same timestamp. */
export function msToNs(ms: number): bigint {
  return BigInt(Math.trunc(ms)) * 1_000_000n;
}

/**
 * Receipt time (ms) as a nanosecond timestamp. Every point gets its own
 * timestamp: when two values arrive in the same millisecond the later one is
 * moved by a few nanoseconds, so that InfluxDB keeps one point per value.
 */
export function createTimestamps() {
  let last = 0n;
  return (receivedMs: number): bigint => {
    let ns = BigInt(Math.trunc(receivedMs)) * 1_000_000n;
    if (ns <= last) ns = last + 1n;
    last = ns;
    return ns;
  };
}
