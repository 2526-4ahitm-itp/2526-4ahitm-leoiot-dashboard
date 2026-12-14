# Proposal

## Why

Room 105's box `nili3` loses its Wi-Fi link many times a day, but only while the school is busy. Measured from 24 to 30 November 2026: on school days the broker saw 147 to 360 reconnects a day, all between about 07:00 and 20:00, and only 68 to 89 % of the day's CO₂ readings reached the database (during morning lessons sometimes only 1 to 53 % per hour). Over the weekend one connection lasted 48 hours and 100 % arrived. The box reports a good signal (−55 dBm) and ran three days without a restart, so the box is fine; the 2.4 GHz network is congested during lessons, which only the school's IT can change.

Today a reading that cannot be sent at once is lost, because the contract stamps every reading with the time the collector received it: a reading sent late would land at the wrong time. If the box keeps its readings during a dropout and sends them afterwards with the time it measured them, the history stays complete even while the network is bad.

## What Changes

- **Contract (`platform/data-contract`):** a stored room-climate reading is stamped with the time the device measured it when the device delivers one that can be trusted (not in the future, not older than 24 hours); otherwise, as today, with the time of receipt. The live message's `ts` follows the same rule, and a reading older than a room's current live message never replaces it, so late readings fill the history without making the live value jump back.
- **Collector (`sensors/collector`):** besides the per-quantity topics, the device mapping may name one readings topic per device, on which the device sends JSON readings with their measurement time. Readings with a measurement time are stored at that time; resent duplicates overwrite themselves.
- **Box (`sensors/box-firmware`):** `nili3` gets its time from the network (SNTP), publishes every reading with its measurement time on `nili3/readings`, keeps readings in memory while it is not connected (at least 2 hours, oldest dropped first) and sends them oldest first, paced, once connected again. Its existing per-sensor topics stay as they are.

Not in this change: the network itself (a separate request to the school's IT), a box account of its own, buffering across a restart of the box.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `platform/data-contract`: "Room-climate readings are stored as `room_climate`", "Room-climate live data is published per room".
- `sensors/collector`: "Devices are read through a mapping", "Readings are stored as the contract specifies", "Readings are published as the contract specifies".
- `sensors/box-firmware`: "The box publishes its readings on its device topics"; new "The box keeps its readings through a network dropout".

## Impact

- Spec only in this change; code follows in `sensors-…` changes once it is merged: `leoiot-sensors/collector/` (mapping, readings topic, time check, live-message ordering, tests), `leoiot-sensors/firmware/nili-ldr/` (SNTP, buffer, readings topic, one over-the-air update), `leoiot-sensors/collector/devices.json` (the readings topic of `nili3`).
- Readers (room-climate dashboard, 3D explorer) need no change: they already read points by time and judge live messages by `ts`.
- The demo and the 3D simulator keep stamping with the time of receipt; they are unaffected.
