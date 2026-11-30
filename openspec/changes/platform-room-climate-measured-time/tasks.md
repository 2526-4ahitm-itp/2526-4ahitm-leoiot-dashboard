# Tasks

## 1. Contract

- [ ] 1.1 Review the deltas with the Sensoren team lead (Elias Pointinger decides contract changes) and merge this change; verify `openspec validate platform-room-climate-measured-time --strict` passes.

## 2. Follow-up changes (each its own `sensors-…` change and pull request)

- [ ] 2.1 Collector: readings topic in the mapping, JSON parsing, measurement-time bounds (D1), live-message ordering (D2), tests; deployed before the firmware changes.
- [ ] 2.2 Firmware: SNTP, the 2-hour ring buffer, paced resend, `nili3/readings` (D4); one over-the-air update of `nili3`.
- [ ] 2.3 Switch `nili3` in `leoiot-sensors/collector/devices.json` to `nili3/readings`; verify over one school day that the stored CO₂ readings of room 105 are complete (8,640 per day) while the broker still logs reconnects.

## 3. Network

- [ ] 3.1 Ask the school's IT which access point and channel `nili3` uses and how busy it is during lessons (independent of this change).
