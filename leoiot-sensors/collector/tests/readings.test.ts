import { afterEach, describe, expect, it } from 'vitest';
import { startCollector, type Collector } from '../src/collector.js';
import { parseDevices } from '../src/devices.js';
import { fakeConnect, logCollector, NILI3_CO2, startFakeInflux, testConfig } from './helpers.js';

const READINGS = 'nili3/readings';
const NOW = 1_795_507_200_000;

const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((f) => f()));
});

async function setup(topics: Record<string, string> = {}) {
  const fake = await startFakeInflux();
  const mqtt = fakeConnect();
  const clock = { t: NOW };
  const { log, lines } = logCollector();
  const devices = parseDevices({ devices: [{ device: 'nili3', room: '105', source: 'sensor', topics, readings: READINGS }] });
  const collector: Collector = startCollector({
    config: testConfig({ influxUrl: fake.url }),
    devices,
    log,
    now: () => clock.t,
    connect: mqtt.connect,
  });
  cleanup.push(() => collector.stop(), () => fake.close());
  mqtt.client.open();
  return { fake, mqtt, clock, lines, collector };
}

const reading = (t: number | undefined, co2 = 868) =>
  JSON.stringify({ ...(t === undefined ? {} : { t }), co2, temperature: 22.4, humidity: 47 });
const line = (fields: string, ms: number) => `room_climate,device=nili3,room=105,source=sensor ${fields} ${ms}000000`;

describe('Readings topic: subscription', () => {
  it('subscribes to the readings topic and to the quantity topics, never to a pattern', async () => {
    const { mqtt } = await setup({ co2: NILI3_CO2 });
    expect(mqtt.client.subscriptions).toEqual([[NILI3_CO2, READINGS]]);
  });
});

describe('Reading on a readings topic', () => {
  it('stores one point with all three quantities at the measurement time and publishes the live message', async () => {
    const { fake, mqtt, collector } = await setup();
    mqtt.client.deliver(READINGS, '{"t": 1795507200000, "co2": 868, "temperature": 22.4, "humidity": 47}');
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=868,temperature=22.4,humidity=47', 1795507200000)]);
    expect(mqtt.client.live()).toEqual([
      { room: '105', device: 'nili3', source: 'sensor', ts: 1795507200000, co2: 868, temperature: 22.4, humidity: 47 },
    ]);
  });

  it('a subset of the quantities is one point with only those fields; unknown fields are ignored', async () => {
    const { fake, mqtt, collector } = await setup();
    mqtt.client.deliver(READINGS, JSON.stringify({ t: NOW - 1000, co2: 700, rssi: -55, name: 'x' }));
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=700', NOW - 1000)]);
  });

  it('drops an invalid quantity individually and keeps the valid ones', async () => {
    const { fake, mqtt, collector, lines } = await setup();
    mqtt.client.deliver(READINGS, JSON.stringify({ t: NOW, co2: 700, humidity: 140, temperature: '22' }));
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=700', NOW)]);
    const log = lines.join('\n');
    expect(log).toMatch(/Dropped value of device nili3, humidity: received "140" \(out of range/);
    expect(log).toContain('Dropped value of device nili3, temperature: received');
    expect(log).toContain('(not a number)');
  });

  it('a retained replay on the readings topic is not a delivery', async () => {
    const { fake, mqtt, collector } = await setup();
    mqtt.client.deliver(READINGS, reading(NOW - 5000), true);
    await collector.flush();
    expect(fake.requests).toHaveLength(0);
    expect(mqtt.client.published).toHaveLength(0);
  });
});

describe('Unusable readings message', () => {
  for (const text of ['hello', '[1,2]', '42', 'null', '{}', '{"t": 1795507200000}', '{"co2": "x", "temperature": 500}']) {
    it(`stores and publishes nothing for ${text} and logs device and topic`, async () => {
      const { fake, mqtt, collector, lines } = await setup();
      mqtt.client.deliver(READINGS, text);
      await collector.flush();
      expect(fake.requests).toHaveLength(0);
      expect(mqtt.client.published).toHaveLength(0);
      const unusable = lines.filter((l) => l.startsWith('Unusable readings message'));
      expect(unusable).toHaveLength(1);
      expect(unusable[0]).toContain('nili3');
      expect(unusable[0]).toContain(READINGS);
    });
  }
});

describe('Backlog after a dropout', () => {
  it('stores each reading at its measurement time, in one batch', async () => {
    const { fake, mqtt, collector, clock } = await setup();
    const start = NOW - 220_000; // 10:00:00 of the example, received at 10:03:40
    clock.t = NOW;
    for (let i = 0; i <= 20; i++) mqtt.client.deliver(READINGS, reading(start + i * 10_000, 800 + i));
    await collector.flush();
    expect(fake.accepted).toHaveLength(21);
    expect(fake.accepted.map((l) => BigInt(l.split(' ')[2]!) / 1_000_000n)).toEqual(
      Array.from({ length: 21 }, (_, i) => BigInt(start + i * 10_000)),
    );
  });

  it('a resent duplicate gives the same point line', async () => {
    const { fake, mqtt, collector, clock } = await setup();
    mqtt.client.deliver(READINGS, reading(NOW - 30_000));
    clock.t += 5000;
    mqtt.client.deliver(READINGS, reading(NOW - 30_000));
    await collector.flush();
    expect(fake.accepted).toHaveLength(2);
    expect(fake.accepted[0]).toBe(fake.accepted[1]);
  });

  it('backlog does not move the live value back', async () => {
    const { mqtt, clock } = await setup();
    mqtt.client.deliver(READINGS, reading(NOW - 10_000, 900));
    expect(mqtt.client.live()).toHaveLength(1);
    clock.t += 1000;
    for (let i = 0; i < 5; i++) mqtt.client.deliver(READINGS, reading(NOW - 220_000 + i * 10_000, 400 + i));
    expect(mqtt.client.live()).toHaveLength(1);
    // A newer reading goes on, with its own values only.
    mqtt.client.deliver(READINGS, reading(NOW, 950));
    expect(mqtt.client.live().at(-1)).toMatchObject({ ts: NOW, co2: 950 });
  });

  it('an older backlog reading does not change the values of a later live message', async () => {
    const { mqtt } = await setup();
    mqtt.client.deliver(READINGS, JSON.stringify({ t: NOW - 10_000, co2: 900 }));
    mqtt.client.deliver(READINGS, JSON.stringify({ t: NOW - 100_000, temperature: 10 }));
    mqtt.client.deliver(READINGS, JSON.stringify({ t: NOW - 5_000, humidity: 50 }));
    expect(mqtt.client.live().at(-1)).toEqual({ room: '105', device: 'nili3', source: 'sensor', ts: NOW - 5000, co2: 900, humidity: 50 });
  });
});

describe('Time of the reading', () => {
  it('without t: stored at the time of receipt', async () => {
    const { fake, mqtt, collector } = await setup();
    mqtt.client.deliver(READINGS, reading(undefined));
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=868,temperature=22.4,humidity=47', NOW)]);
    expect(mqtt.client.live()[0]).toMatchObject({ ts: NOW });
  });

  it('t 5 minutes after receipt: stored and published at the time of receipt, logged', async () => {
    const { fake, mqtt, collector, lines } = await setup();
    mqtt.client.deliver(READINGS, reading(NOW + 300_000));
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=868,temperature=22.4,humidity=47', NOW)]);
    expect(mqtt.client.live()[0]).toMatchObject({ ts: NOW });
    const log = lines.find((l) => l.includes('after receipt'))!;
    expect(log).toContain('nili3');
    expect(log).toContain(String(NOW + 300_000));
  });

  it('t 2 days before receipt: not stored, not published, logged', async () => {
    const { fake, mqtt, collector, lines } = await setup();
    const t = NOW - 2 * 24 * 3_600_000;
    mqtt.client.deliver(READINGS, reading(t));
    await collector.flush();
    expect(fake.requests).toHaveLength(0);
    expect(mqtt.client.published).toHaveLength(0);
    const log = lines.find((l) => l.includes('before receipt'))!;
    expect(log).toContain('nili3');
    expect(log).toContain(String(t));
  });

  it('bounds are inclusive: exactly 24 h before and exactly 60 s after are used', async () => {
    const { fake, mqtt, collector } = await setup();
    mqtt.client.deliver(READINGS, reading(NOW - 86_400_000, 500));
    mqtt.client.deliver(READINGS, reading(NOW + 60_000, 600));
    await collector.flush();
    expect(fake.accepted.map((l) => l.split(' ')[1])).toEqual(['co2=500,temperature=22.4,humidity=47', 'co2=600,temperature=22.4,humidity=47']);
    expect(fake.accepted.map((l) => l.split(' ')[2])).toEqual([`${NOW - 86_400_000}000000`, `${NOW + 60_000}000000`]);
    mqtt.client.deliver(READINGS, reading(NOW - 86_400_001, 700));
    mqtt.client.deliver(READINGS, reading(NOW + 60_001, 800));
    await collector.flush();
    expect(fake.accepted.map((l) => l.split(' ')[2]).slice(2)).toEqual([`${NOW}000000`]);
  });

  it('a t that is not a number is ignored and logged', async () => {
    const { fake, mqtt, collector, lines } = await setup();
    mqtt.client.deliver(READINGS, JSON.stringify({ t: 'soon', co2: 700 }));
    await collector.flush();
    expect(fake.accepted).toEqual([line('co2=700', NOW)]);
    expect(lines.join('\n')).toContain('not a number');
  });
});

describe('Database down during a backlog', () => {
  it('keeps readings measured 90 minutes ago: the buffer limit counts from receipt, not from the measurement time', async () => {
    const { fake, mqtt, collector, clock } = await setup();
    fake.setStatus(500);
    const measured = NOW - 90 * 60_000;
    for (let i = 0; i < 5; i++) mqtt.client.deliver(READINGS, reading(measured + i * 10_000, 700 + i));
    await collector.flush();
    expect(collector.queued()).toBe(5);
    clock.t += 30 * 60_000;
    await collector.flush();
    expect(collector.queued()).toBe(5);
    fake.setStatus(204);
    await collector.flush();
    expect(fake.accepted).toHaveLength(5);
    expect(fake.accepted[0]).toContain(` ${measured}000000`);
    // Received more than an hour ago, though: dropped as before.
    fake.setStatus(500);
    mqtt.client.deliver(READINGS, reading(measured, 999));
    await collector.flush();
    clock.t += 61 * 60_000;
    await collector.flush();
    expect(collector.queued()).toBe(0);
  });
});
