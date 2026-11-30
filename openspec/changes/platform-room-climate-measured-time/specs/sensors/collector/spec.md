# Spec Delta

## MODIFIED Requirements

### Requirement: Devices are read through a mapping
The collector SHALL read only the devices listed in its device mapping. For each device the mapping SHALL name the device, the room id of the room it is in, its source (`sensor` or `simulated`) and the broker topics it delivers on: per quantity of the contract (CO₂, temperature, humidity) the one topic that carries that quantity as a plain number, or one readings topic that carries whole readings as JSON objects, or both. The collector SHALL subscribe to exactly these topics and to no topic pattern. The mapping SHALL be part of the collector's configuration and SHALL contain no credentials.

The first mapping SHALL contain the device `nili3` in room `105` with source `sensor`.

A message on a readings topic SHALL be a JSON object carrying any non-empty subset of `co2`, `temperature` and `humidity` as numbers and, optionally, `t`, the time the device measured the reading in milliseconds since the epoch. Fields the collector does not know SHALL be ignored.

#### Scenario: Mapped device delivers
- **WHEN** `nili3` publishes a CO₂ value on its mapped CO₂ topic
- **THEN** the collector handles it as a CO₂ reading of device `nili3` in room `105` with source `sensor`

#### Scenario: Topic outside the mapping
- **WHEN** a message arrives on a topic that resembles a device topic but is not in the mapping, for example a generated value published by a legacy simulator under the same prefix
- **THEN** the collector does not receive or handle it

#### Scenario: Invalid mapping
- **WHEN** the mapping names a room id that breaks the room id rule of `platform/data-contract`, names one device twice, names a source other than `sensor` or `simulated`, maps one topic to two quantities, or maps one topic both as a quantity topic and as a readings topic
- **THEN** the collector does not start and its log names the invalid entry

#### Scenario: Reading on a readings topic
- **WHEN** `nili3`'s readings topic carries `{"t": 1795507200000, "co2": 868, "temperature": 22.4, "humidity": 47}`
- **THEN** the collector handles one reading of device `nili3` in room `105` with all three quantities, measured at that time

#### Scenario: Unusable readings message
- **WHEN** a readings topic carries text that is not a JSON object, or an object without any of the three quantities
- **THEN** nothing is stored or published and the log names the device and the topic

### Requirement: Readings are stored as the contract specifies
For every valid value a mapped device delivers, the collector SHALL store room-climate readings exactly as specified in `platform/data-contract`, carrying the device's room, device name and source from the mapping. A value on a quantity topic SHALL be stored as one point with the one field of its quantity, stamped with the time of receipt. A message on a readings topic SHALL be stored as one point with all its valid quantities, stamped with its measurement time when the contract allows it and with the time of receipt otherwise; the collector SHALL log every reading whose measurement time it does not use.

#### Scenario: Reading stored
- **WHEN** `nili3` delivers a temperature of 22.4 on its temperature topic
- **THEN** a reader of room-climate readings finds within ten seconds one new point for room `105`, device `nili3`, source `sensor`, carrying only the temperature 22.4, stamped with the time of receipt

#### Scenario: Two quantities at nearly the same time
- **WHEN** `nili3` delivers temperature and humidity on their quantity topics within the same millisecond
- **THEN** two points are stored, one per value, with distinct timestamps, and neither carries the other quantity as zero

#### Scenario: Retained value replayed by the broker
- **WHEN** the collector subscribes (at start or after a reconnect) and the broker replays the last retained value of a device topic
- **THEN** the replayed value is not a delivery: it is neither stored nor published, because its time of receipt would not be the time it was measured

#### Scenario: Backlog after a dropout
- **WHEN** `nili3` sends, at 10:03:40, readings measured from 10:00:00 to 10:03:20 on its readings topic
- **THEN** each is stored at its measurement time

#### Scenario: Reading without a measurement time
- **WHEN** a readings message carries no `t`
- **THEN** it is stored at the time of receipt

#### Scenario: Measurement time out of bounds
- **WHEN** a readings message is stamped 5 minutes after its receipt, or 2 days before it
- **THEN** the first is stored at the time of receipt and the second is not stored, and the log names the device and the rejected time for both

### Requirement: Readings are published as the contract specifies
For every valid value a mapped device delivers whose time is not older than the room's current live message, the collector SHALL publish the room's live message as specified in `platform/data-contract`, carrying the device's latest value of every quantity it has delivered since the collector started, and as time the time of the reading just delivered as stored. A reading older than the room's current live message SHALL only be stored.

#### Scenario: Live message after a reading
- **WHEN** `nili3` has delivered CO₂ 868 and humidity 47 and then delivers a temperature of 22.4
- **THEN** the room's live message is published retained with CO₂ 868, temperature 22.4, humidity 47 and the time of the temperature reading

#### Scenario: First reading after a restart
- **WHEN** the collector has just started and `nili3` delivers its first value, a CO₂ reading
- **THEN** the live message carries CO₂ only, and temperature and humidity appear in later messages once they have been delivered

#### Scenario: Backlog does not move the live value back
- **WHEN** the live message of room `105` carries the reading measured at 10:03:30 and then the backlog from 10:00:00 to 10:03:20 arrives
- **THEN** no live message is published for the backlog and the retained message still carries the 10:03:30 reading
