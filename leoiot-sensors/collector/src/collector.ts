// Wiring: broker messages become points (database) and live messages (broker).
import { createBroker, type MqttConnect } from './broker.js';
import { createWriteBuffer } from './buffer.js';
import { describeUrl, type Config } from './config.js';
import { topicTable, type Device } from './devices.js';
import { createHealth, writeStatusFile } from './health.js';
import { createInflux } from './influx.js';
import { createTimestamps, msToNs, toLine, toReadingLine } from './line.js';
import { createLiveState } from './live.js';
import type { Log } from './log.js';
import { parseReadings, parseValue, quoteReceived } from './reading.js';

export interface CollectorOptions {
  config: Config;
  devices: Device[];
  log: Log;
  now?: () => number;
  connect?: MqttConnect;
  fetchFn?: typeof fetch;
}

export function startCollector(options: CollectorOptions) {
  const { config, devices, log } = options;
  const now = options.now ?? Date.now;
  const table = topicTable(devices);
  const live = createLiveState();
  const stamp = createTimestamps();
  const health = createHealth(config, now);

  const influx = createInflux({
    url: config.influxUrl,
    org: config.influxOrg,
    bucket: config.influxBucket,
    token: config.influxToken,
    fetchFn: options.fetchFn,
  });
  const buffer = createWriteBuffer({
    write: (lines) => influx.write(lines),
    maxAgeMs: config.bufferMaxAgeMs,
    now,
    log,
    onWriteOk: () => health.writeOk(),
    onWriteFail: () => health.writeFailed(),
  });

  let retainedIgnored = 0;

  /** A device's measurement time may lie this far before the receipt (spec platform/data-contract). */
  const MAX_AGE_MS = 24 * 60 * 60 * 1000;
  /** ... and this far after it (clock skew). */
  const MAX_AHEAD_MS = 60_000;

  function handleReadings(device: Device, topic: string, text: string, receivedMs: number): void {
    const parsed = parseReadings(text);
    if (!parsed.ok) {
      log(`Unusable readings message of device ${device.device} on ${topic}: ${parsed.reason}, received ${quoteReceived(text)}`);
      return;
    }
    for (const d of parsed.dropped) {
      log(`Dropped value of device ${device.device}, ${d.quantity}: received ${d.received} (${d.reason})`);
    }
    let timeMs = receivedMs;
    let timestampNs: bigint | null = null;
    if (parsed.t !== undefined) {
      const t = Math.trunc(parsed.t);
      if (t < receivedMs - MAX_AGE_MS) {
        log(`Dropped reading of device ${device.device} on ${topic}: measurement time ${t} is more than 24 h before receipt ${receivedMs}`);
        return;
      }
      if (t > receivedMs + MAX_AHEAD_MS) {
        log(`Measurement time ${t} of device ${device.device} on ${topic} is more than 60 s after receipt ${receivedMs}, stored at the time of receipt`);
      } else {
        timeMs = t;
        // The same measurement time always gives the same timestamp, so that a
        // resent reading overwrites its point.
        timestampNs = msToNs(t);
      }
    } else if (parsed.badT !== undefined) {
      log(`Measurement time of device ${device.device} on ${topic} is not a number (${parsed.badT}), stored at the time of receipt`);
    }
    buffer.add({
      line: toReadingLine(device, parsed.values, timestampNs ?? stamp(receivedMs)),
      receivedMs,
    });
    const message = live.update(device, parsed.values, timeMs);
    if (message) broker.publish(message);
  }

  function handle(topic: string, payload: Buffer, retained: boolean): void {
    const entry = table.get(topic);
    // Only mapped topics are subscribed; this guards against anything else.
    if (!entry) return;
    // The broker replays the last value of a retained device topic on every
    // subscribe. It is old, so it is not a delivery: stamping it with the
    // current time would invent a reading.
    if (retained) {
      retainedIgnored++;
      if (retainedIgnored === 1) log(`Ignoring retained device message(s), e.g. on ${topic}: replayed old value, not a delivery`);
      return;
    }
    const receivedMs = now();
    const text = payload.toString('utf8');
    if (entry.quantity === null) {
      handleReadings(entry.device, topic, text, receivedMs);
      return;
    }
    const parsed = parseValue(entry.quantity, text);
    if (!parsed.ok) {
      log(`Dropped value of device ${entry.device.device}, ${entry.quantity}: received ${quoteReceived(text)} (${parsed.reason})`);
      return;
    }
    buffer.add({
      line: toLine(entry.device, entry.quantity, parsed.value, stamp(receivedMs)),
      receivedMs,
    });
    const message = live.update(entry.device, { [entry.quantity]: parsed.value }, receivedMs);
    if (message) broker.publish(message);
  }

  const broker = createBroker({
    url: config.mqttUrl,
    username: config.mqttUser,
    password: config.mqttPassword,
    reconnectMs: config.mqttReconnectMs,
    topics: [...table.keys()],
    log,
    onMessage: handle,
    onConnected: () => health.brokerConnected(),
    onDisconnected: () => health.brokerLost(),
    connect: options.connect,
  });

  async function writeHealth(): Promise<void> {
    try {
      await writeStatusFile(config.healthFile, health.status());
    } catch (error) {
      log(`Status file not written: ${(error as Error).message}`);
    }
  }

  log(
    `Start: ${devices.length} device(s), broker ${describeUrl(config.mqttUrl)}, ` +
      `database ${describeUrl(config.influxUrl)} bucket ${config.influxBucket}`,
  );
  broker.start();
  void writeHealth();
  const flushTimer = setInterval(() => void buffer.flush(), config.flushIntervalMs);
  const healthTimer = setInterval(() => void writeHealth(), config.healthIntervalMs);

  return {
    flush: () => buffer.flush(),
    queued: () => buffer.size(),
    status: () => health.status(),
    /** Stops the timers, writes what is queued once more and closes the broker connection. */
    async stop(): Promise<void> {
      clearInterval(flushTimer);
      clearInterval(healthTimer);
      await broker.close();
      await buffer.flush();
      await writeHealth();
    },
  };
}

export type Collector = ReturnType<typeof startCollector>;
