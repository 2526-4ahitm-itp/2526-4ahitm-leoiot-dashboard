// A delivered text becomes a reading or is rejected (spec sensors/collector:
// "Invalid values are dropped").
import type { Quantity } from './devices.js';

/** What a room-climate device can measure. */
export const RANGES: Record<Quantity, { min: number; max: number; unit: string }> = {
  co2: { min: 0, max: 10_000, unit: 'ppm' },
  temperature: { min: -40, max: 85, unit: '°C' },
  humidity: { min: 0, max: 100, unit: '%' },
};

export type ParsedValue = { ok: true; value: number } | { ok: false; reason: string };

// Plain decimal numbers only: Number() would also accept '', '0x10' and 'Infinity'.
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

export function parseValue(quantity: Quantity, text: string): ParsedValue {
  const trimmed = text.trim();
  if (!NUMBER.test(trimmed)) return { ok: false, reason: 'not a number' };
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, reason: 'not a finite number' };
  return checkRange(quantity, value);
}

/** Range rule of "Invalid values are dropped" for an already numeric value. */
export function checkRange(quantity: Quantity, value: number): ParsedValue {
  if (!Number.isFinite(value)) return { ok: false, reason: 'not a finite number' };
  const { min, max } = RANGES[quantity];
  if (value < min || value > max) return { ok: false, reason: `out of range ${min} to ${max}` };
  return { ok: true, value };
}

export type ParsedReadings =
  | { ok: false; reason: string }
  | {
      ok: true;
      values: Partial<Record<Quantity, number>>;
      /** Quantities present but unusable, with the reason, for the log. */
      dropped: { quantity: Quantity; received: string; reason: string }[];
      /** The device's measurement time (ms since epoch); undefined when absent. */
      t?: number;
      /** Set when `t` was present but not a usable number. */
      badT?: string;
    };

/** A message of a readings topic: a JSON object with any of co2, temperature, humidity and an optional t. */
export function parseReadings(text: string): ParsedReadings {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not JSON' };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return { ok: false, reason: 'not a JSON object' };
  const object = raw as Record<string, unknown>;
  const values: Partial<Record<Quantity, number>> = {};
  const dropped: { quantity: Quantity; received: string; reason: string }[] = [];
  for (const quantity of ['co2', 'temperature', 'humidity'] as const) {
    if (!(quantity in object)) continue;
    const value = object[quantity];
    const result = typeof value === 'number' ? checkRange(quantity, value) : ({ ok: false, reason: 'not a number' } as const);
    if (result.ok) values[quantity] = result.value;
    else dropped.push({ quantity, received: quoteReceived(JSON.stringify(value) ?? 'undefined'), reason: result.reason });
  }
  if (Object.keys(values).length === 0) return { ok: false, reason: 'no valid co2, temperature or humidity' };
  const result: ParsedReadings = { ok: true, values, dropped };
  if ('t' in object) {
    if (typeof object.t === 'number' && Number.isFinite(object.t)) result.t = object.t;
    else result.badT = quoteReceived(JSON.stringify(object.t) ?? 'undefined');
  }
  return result;
}

/** The received text for a log line: quoted and cut, so that it cannot break the line. */
export function quoteReceived(text: string): string {
  const cut = text.length > 40 ? `${text.slice(0, 40)}...` : text;
  return JSON.stringify(cut);
}
