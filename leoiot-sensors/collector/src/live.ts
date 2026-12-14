// The room's live message (platform/data-contract: "Room-climate live data is
// published per room"). The latest value of every quantity a device delivered
// since the collector started is kept in memory, and the time of the room's
// current live message: a reading older than that never replaces it.
import type { Device, Quantity } from './devices.js';

export const LIVE_TOPIC_PREFIX = 'leoiot/room-climate/';

export interface LiveMessage {
  topic: string;
  payload: string;
}

export function createLiveState() {
  const latest = new Map<string, Partial<Record<Quantity, number>>>();
  const liveTime = new Map<string, number>();

  return {
    /**
     * Records the values of a reading measured at `timeMs` and returns the
     * message to publish: all known values, the time of this reading. Returns
     * null, and changes nothing, when the reading is older than the room's
     * current live message (it is only stored).
     */
    update(device: Device, values: Partial<Record<Quantity, number>>, timeMs: number): LiveMessage | null {
      const current = liveTime.get(device.room);
      if (current !== undefined && timeMs < current) return null;
      liveTime.set(device.room, timeMs);
      const known = latest.get(device.device) ?? {};
      Object.assign(known, values);
      latest.set(device.device, known);
      const message: Record<string, unknown> = {
        room: device.room,
        device: device.device,
        source: device.source,
        ts: timeMs,
      };
      for (const q of ['co2', 'temperature', 'humidity'] as const) {
        const v = known[q];
        if (v !== undefined) message[q] = v;
      }
      return { topic: `${LIVE_TOPIC_PREFIX}${device.room}`, payload: JSON.stringify(message) };
    },
  };
}
