# Spec Delta

## MODIFIED Requirements

### Requirement: The box publishes its readings on its device topics
The box `nili3` SHALL publish its readings to the broker of `platform/broker` on vm23 with its own account, on the device topics `nili3/sensor/<sensor id>/state`. These SHALL include the topics for CO₂, temperature and humidity (`nili3/sensor/nili3_co2/state`, `nili3/sensor/nili3_temperature/state`, `nili3/sensor/nili3_humidity/state`), and the box's other sensors (pressure, illuminance, motion, Wi-Fi signal, the temperature of the CO₂ sensor) under the same prefix. In addition, every 10 seconds the box SHALL publish one reading with its latest CO₂, temperature and humidity on the readings topic `nili3/readings`, as `sensors/collector` specifies for readings topics, with QoS 1 and not retained, carrying the time it was measured once the box has synchronised its clock. The box SHALL publish no topic outside `nili3/`.

#### Scenario: A CO₂ reading
- **WHEN** the CO₂ sensor reports 868 ppm
- **THEN** the box publishes 868 on `nili3/sensor/nili3_co2/state` and includes 868 as `co2` in its next message on `nili3/readings`

#### Scenario: Other sensors
- **WHEN** the box measures air pressure
- **THEN** it publishes it under `nili3/sensor/`, and the collector ignores the topic because its mapping does not name it

#### Scenario: Clock not yet synchronised
- **WHEN** the box has just started and has no time from the network yet
- **THEN** its readings on `nili3/readings` carry no `t`

## ADDED Requirements

### Requirement: The box keeps its readings through a network dropout
While the box is not connected to the broker, it SHALL keep the readings it would have published on `nili3/readings` that carry a measurement time, at least the last 2 hours of them, dropping the oldest first when its memory is full. Once connected again it SHALL send the kept readings oldest first and no faster than 5 per second, and SHALL send new readings after them. Readings without a measurement time SHALL NOT be kept. The kept readings MAY be lost when the box restarts.

#### Scenario: Dropout during a lesson
- **WHEN** the box loses its network from 10:00:00 to 10:03:30
- **THEN** after it is connected again it sends the 21 readings measured in that time, oldest first, and the history of room `105` has no gap

#### Scenario: Long outage
- **WHEN** the box cannot reach the broker for 3 hours
- **THEN** after it is connected again it sends at least the last 2 hours of readings, and the oldest hour is lost

#### Scenario: Restart while disconnected
- **WHEN** the box restarts while it keeps readings
- **THEN** those readings are lost and the box continues with new readings
