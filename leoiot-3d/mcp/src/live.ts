// Live room climate: one subscription to the room-climate topics over /mqtt
// (spec platform/data-contract, read access for services; design D3).

import mqtt from 'mqtt';
import { ROOM_TOPIC_FILTER } from 'leoiot-3d-explorer/src/core/messages';
import type { RoomStore } from 'leoiot-3d-explorer/src/core/store';

export interface Live {
  /** Whether the broker connection is up right now. */
  connected(): boolean;
  close(): Promise<void>;
}

/** Connects without credentials, subscribes to every room and feeds the store; reconnects by itself. */
export function connectLive(url: string, store: RoomStore, log: (msg: string) => void = console.log): Live {
  const client = mqtt.connect(url, { reconnectPeriod: 5000, connectTimeout: 10_000, clean: true });
  // Subscribe on every (re)connect: a clean session forgets subscriptions
  client.on('connect', () => {
    log(`broker connected: ${url}`);
    client.subscribe(ROOM_TOPIC_FILTER, { qos: 0 });
  });
  client.on('message', (topic, payload) => store.apply(topic, payload.toString()));
  client.on('offline', () => log('broker offline, retrying'));
  // Retried by the reconnect; the tools answer "no data" meanwhile
  client.on('error', (err) => log(`broker error: ${err.message}`));
  return {
    connected: () => client.connected,
    close: async () => {
      await client.endAsync(true);
    },
  };
}
