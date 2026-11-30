#!/usr/bin/env node
// Publishes like the sensor box nili3 (ESPHome): each quantity on its own topic
// as a plain numeric string, retained, QoS 0. Values are a fixed sequence so
// that a test can compare them: CO2 700 + 10 i, temperature 22 + 0.1 i, humidity 45 + i.
//
//   node scripts/publish-nili3.mjs [--count N] [--interval ms] [--topic-prefix nili3]
//   node scripts/publish-nili3.mjs --readings-topic nili3/readings [--age-ms N] [--no-t] [--count N] [--interval ms]
//
// With --readings-topic it publishes whole readings instead, as the box will:
// one JSON object {"t": ms, "co2": n, "temperature": n, "humidity": n} per
// reading on that topic (QoS 1, not retained). Reading i is measured at
// (now - age-ms + i * 10 s), so --age-ms 600000 --count 60 --interval 100
// sends a backlog of the last ten minutes in six seconds. --no-t leaves out
// "t" (the collector then uses the time of receipt). Needs a mapping with that
// readings topic (see "Device mapping" in leoiot-sensors/README.md).
//
// Connects with SENSORS_MQTT_URL, DEVICE_MQTT_USER and DEVICE_MQTT_PASSWORD
// (see collector.env of scripts/stack.mjs). Without --count it runs until stopped.
import mqtt from 'mqtt';

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  if (process.argv[i] === '--no-t') continue;
  args.set(process.argv[i], process.argv[i + 1]);
  i += 1;
}
const count = args.has('--count') ? Number(args.get('--count')) : Infinity;
const interval = Number(args.get('--interval') ?? 10_000);
const prefix = args.get('--topic-prefix') ?? 'nili3';
const readingsTopic = args.get('--readings-topic');
const ageMs = Number(args.get('--age-ms') ?? 0);
const withT = !process.argv.includes('--no-t');

for (const name of ['SENSORS_MQTT_URL', 'DEVICE_MQTT_USER', 'DEVICE_MQTT_PASSWORD']) {
  if (!process.env[name]) {
    console.error(`${name} is not set (source collector.env first)`);
    process.exit(2);
  }
}

const client = mqtt.connect(process.env.SENSORS_MQTT_URL, {
  username: process.env.DEVICE_MQTT_USER,
  password: process.env.DEVICE_MQTT_PASSWORD,
});

const publish = (topic, text, options = { qos: 0, retain: true }) =>
  new Promise((resolve, reject) => client.publish(topic, text, options, (e) => (e ? reject(e) : resolve())));

client.once('connect', async () => {
  try {
    for (let i = 0; i < count; i++) {
      const values = {
        co2: String(700 + 10 * i),
        temperature: (22 + 0.1 * i).toFixed(1),
        humidity: String(45 + i),
      };
      if (readingsTopic) {
        const reading = {
          ...(withT ? { t: Date.now() - ageMs + i * 10_000 } : {}),
          co2: Number(values.co2),
          temperature: Number(values.temperature),
          humidity: Number(values.humidity),
        };
        await publish(readingsTopic, JSON.stringify(reading), { qos: 1, retain: false });
        console.log(`${readingsTopic} ${JSON.stringify(reading)}`);
        if (i + 1 < count) await new Promise((r) => setTimeout(r, interval));
        continue;
      }
      for (const [quantity, text] of Object.entries(values)) {
        await publish(`${prefix}/sensor/${prefix}_${quantity}/state`, text);
        console.log(`${prefix}_${quantity} = ${text}`);
      }
      if (i + 1 < count) await new Promise((r) => setTimeout(r, interval));
    }
  } finally {
    client.end(false, () => process.exit(0));
  }
});
client.on('error', (error) => {
  console.error(error.message);
  process.exit(1);
});
