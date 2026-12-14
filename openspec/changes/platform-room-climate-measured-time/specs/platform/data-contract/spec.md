# Spec Delta

## MODIFIED Requirements

### Requirement: Room-climate readings are stored as `room_climate`
Room-climate readings SHALL be stored in the InfluxDB organisation `leoiot`, bucket `server_data`, as measurement `room_climate` with these tags:

| Tag | Meaning |
|---|---|
| `room` | the room id of the room the reading was taken in, as specified in "Rooms are identified by their room id" |
| `device` | the name of the device that took the reading, for example `nili3`; unique among all devices |
| `source` | `sensor` for a reading taken by a physical device, `simulated` for a generated one |

and these fields, all floating-point numbers:

| Field | Unit | Meaning |
|---|---|---|
| `co2` | ppm | carbon dioxide concentration of the room air |
| `temperature` | °C | air temperature |
| `humidity` | % | relative humidity |

One point SHALL be written for every reading a device delivers. The timestamp of a point SHALL be the time the device measured the reading when the device delivers that time and it lies between 24 hours before and 60 seconds after the time the reading was received; otherwise it SHALL be the time the reading was received. A reading whose measurement time is more than 24 hours before its receipt SHALL NOT be stored. A point SHALL carry at least one of the fields; a reader SHALL treat a field that is missing from a point as unknown and not as zero. A reading delivered twice with the same measurement time SHALL result in one point.

#### Scenario: Reader asks for a room's recent values
- **WHEN** a reader queries `room_climate` for room `105` over the last ten minutes while its device is delivering
- **THEN** it receives points tagged `room` = `105`, each with at least one of `co2`, `temperature` and `humidity`

#### Scenario: Point with a single field
- **WHEN** a device delivers only a CO₂ reading
- **THEN** the point carries `co2` only, and a reader does not show temperature or humidity as zero for that time

#### Scenario: Device goes silent
- **WHEN** a device delivers nothing for some minutes
- **THEN** there are no points from that device for those minutes

#### Scenario: Two devices in one room
- **WHEN** two devices deliver readings for the same room
- **THEN** their points carry the same `room` and different `device` tags, and a reader can tell them apart

#### Scenario: Readings delivered after a network dropout
- **WHEN** `nili3` measured readings every 10 seconds from 10:00:00 to 10:03:20 while its network was down and delivers them at 10:03:40 with their measurement times
- **THEN** a reader finds points for room `105` at 10:00:00, 10:00:10 and so on up to 10:03:20, and no gap in those minutes

#### Scenario: Device clock ahead
- **WHEN** a device delivers a reading at 10:00 stamped 10:05
- **THEN** the point is stored at 10:00, the time of receipt

#### Scenario: Reading delivered twice
- **WHEN** a device delivers the same reading with the same measurement time twice
- **THEN** a reader finds one point for that time

### Requirement: Room-climate live data is published per room
For every reading that is not older than the room's current live message, the current values of the reading's device SHALL be published as a JSON object, retained, on the topic `leoiot/room-climate/<room>`, where `<room>` is the room id. The object SHALL carry `room`, `device`, `source` (as in storage), `ts` (the time of the reading as stored, in milliseconds since the epoch) and those of `co2`, `temperature` and `humidity` (numbers, units as in storage) for which the device has delivered a value. A reading older than the room's current live message SHALL only be stored, not published. Further fields may be present. A consumer SHALL ignore fields it does not know and SHALL judge how current a message is by `ts`, not by its arrival.

#### Scenario: New subscriber
- **WHEN** a client subscribes to `leoiot/room-climate/#`
- **THEN** it at once receives the latest message of every room that has one, without waiting for the next reading

#### Scenario: Device stops delivering
- **WHEN** a room's device has delivered nothing for ten minutes
- **THEN** the retained message for that room still carries the old `ts`, and a consumer can show the value as outdated

#### Scenario: Unknown extra field
- **WHEN** a message carries a field this contract does not name
- **THEN** the consumer ignores that field and processes the message

#### Scenario: Late readings after a dropout
- **WHEN** `nili3` delivers a reading measured at 10:03:30 and then the backlog from 10:00:00 to 10:03:20
- **THEN** the retained message keeps `ts` = 10:03:30 and its values, and the backlog is only stored
