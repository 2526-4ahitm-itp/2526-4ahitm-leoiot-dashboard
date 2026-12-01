# Tasks

## 1. Contract

- [x] 1.1 Review the deltas with the Sensoren team lead (Elias Pointinger decides contract changes) and merge this change; verify `openspec validate platform-room-climate-measured-time --strict` passes. — merged as #211 on 2026-11-30.

## 2. Follow-up changes (each its own `sensors-…` change and pull request)

- [x] 2.1 Collector: readings topic in the mapping, JSON parsing, measurement-time bounds (D1), live-message ordering (D2), tests; deployed before the firmware changes.
- [x] 2.2 Firmware: SNTP, the 2-hour ring buffer, paced resend, `nili3/readings` (D4); one over-the-air update of `nili3`. — merged as #214; flashed by USB on 2026-12-01 after the over-the-air try of 2026-11-30 broke off at 15 %. The box syncs SNTP and connects to the broker.
- [ ] 2.3 Switch `nili3` in `leoiot-sensors/collector/devices.json` to `nili3/readings`; verify over one school day that the stored CO₂ readings of room 105 are complete (8,640 per day) while the broker still logs reconnects.

## 3. Network

- [ ] 3.1 Ask the school's IT which access point and channel `nili3` uses and how busy it is during lessons (independent of this change).
