## RENAMED Requirements

- FROM: `### Requirement: Browsers read room-climate live data from the broker`
- TO: `### Requirement: Browsers and services read room-climate live data from the broker`

## MODIFIED Requirements

### Requirement: Browsers and services read room-climate live data from the broker
The platform SHALL make the broker reachable for browsers as MQTT over WebSocket at the path `/mqtt` of the host that serves the web applications. A connection there SHALL need no credentials. Such a connection SHALL be allowed to subscribe to `leoiot/room-climate/#` and to nothing else, and SHALL NOT be allowed to publish. A service MAY read room-climate live data through the same path, with the same rights and without credentials, instead of with an account of its own.

#### Scenario: Browser subscribes
- **WHEN** a browser connects to `/mqtt` without credentials and subscribes to `leoiot/room-climate/#`
- **THEN** it receives the retained room messages and every new one

#### Scenario: Service subscribes
- **WHEN** a service, for example the 3D explorer's MCP server, connects to `/mqtt` without credentials and subscribes to `leoiot/room-climate/#`
- **THEN** it receives the retained room messages and every new one, exactly as a browser does

#### Scenario: Browser tries to publish
- **WHEN** a connection without credentials publishes to any topic, including `leoiot/room-climate/105` or `co2/threshold/high`
- **THEN** the broker does not deliver the message to any subscriber and does not change any retained message

#### Scenario: Browser subscribes outside the room-climate topics
- **WHEN** a connection without credentials subscribes to `#` or to a device topic
- **THEN** it receives no message from outside `leoiot/room-climate/#`
