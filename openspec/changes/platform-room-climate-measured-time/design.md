# Design

## Context

`nili3` (ESPHome on an ESP32) publishes each quantity as a plain number on `nili3/sensor/<id>/state` every 10 seconds. The collector (`leoiot-sensors/collector`) subscribes to the mapped topics, stamps each value with its time of receipt, writes one point per value to `room_climate` and publishes the retained live message `leoiot/room-climate/<room>` with `ts` = receipt time. Retained replays are not deliveries. The collector already buffers up to one hour of readings while the database is down, with their original receipt time.

Measurements 24–30 November 2026: reconnects only on school days between about 07:00 and 20:00 (up to 58 per hour), outages of 5 s to 3.5 min, 45–80 % ping loss to the box during lessons with RSSI −55 dBm; weekend complete.

## Goals / Non-Goals

**Goals:** no gaps in the stored history for dropouts of up to 2 hours; the live value never goes back in time; nothing changes for devices that do not send a time; duplicates are harmless.

**Non-Goals:** fixing the Wi-Fi, persisting the buffer across a box restart, a generic device protocol for other vendors.

## Decisions

**D1. Measurement time in the contract, with limits.** A point's timestamp is the device's measurement time if the device delivers one and it lies between 24 hours before and 60 seconds after the time of receipt; otherwise the time of receipt. 60 s tolerates clock skew; 24 h bounds what a wrong clock can do and is far above the box's buffer. A reading whose measurement time is more than 60 s in the future is stored at the time of receipt and logged (clock wrong); one older than 24 h is dropped and logged. Rejected: always trusting the device (a box with a 1970 clock would write into the past); stamping late readings with receipt time (wrong times in the charts).

**D2. Live message ordering.** The live message is published only for a reading whose time is not older than the room's current live `ts`; older readings are only stored. The live message's other values are the device's latest values by measurement time. So after a dropout the backlog fills the charts while the lamp keeps showing the newest value.

**D3. A readings topic per device.** The mapping gets an optional `readings` topic per device (beside or instead of the per-quantity topics). Payload: a JSON object `{"t": <ms since epoch, optional>, "co2": n, "temperature": n, "humidity": n}` with any non-empty subset of the three quantities; unknown fields ignored; invalid values dropped per quantity as today. One message becomes one point with all its fields. The box publishes it with QoS 1, not retained. A resent message (QoS 1 duplicate) has the same time and tags and overwrites the same point in InfluxDB, so it needs no extra deduplication. Rejected: a time on every per-quantity topic (ESPHome publishes plain states there; three messages per reading triple the traffic that is lost); a batch array per message (bigger messages are what ran into the broker's receive quota; single readings paced are simpler).

**D4. Box: SNTP, buffer, paced resend.** ESPHome `time: platform: sntp` with the school's or a public NTP server. Every 10 s the box builds one reading from the latest values; if it has a valid time it gets `t`. While MQTT is connected and the buffer is empty, it is published at once; otherwise it is appended to a ring buffer in RAM of 720 readings (2 hours at 10 s, about 12 kB), dropping the oldest when full. On reconnect the box sends the buffer oldest first at most 5 readings per second, so a full buffer drains in about 2.5 minutes, and new readings queue behind it. Readings taken before the first time sync have no `t` and are only sent live, never buffered. The per-sensor state topics stay unchanged, so the box's other consumers see no difference.

**D5. Rollout.** 1) this contract change, merged; 2) collector change (readings topic, D1, D2), deployed — it accepts both old and new input; 3) firmware change with one over-the-air update, then `devices.json` switches `nili3` from its three per-quantity topics to `nili3/readings`. Between 2 and 3 nothing changes in behaviour.

## Risks / Trade-offs

- Readings that arrive late are not part of the live channel; a viewer of the live page during a dropout still sees "Zuletzt …" until the box is back. That is correct: the value was not known earlier.
- The day summary ("Heute") computed in the browser from the 24-hour series fills in after the backlog is stored, so a summary can change a few minutes later.
- A box restart during a dropout loses the buffer (RAM only). Restarts were rare after #202.
