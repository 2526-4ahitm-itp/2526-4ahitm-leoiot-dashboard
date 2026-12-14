# model3d/ai-connector Specification

## Purpose

Lets people ask the AI assistant they already use (Claude, ChatGPT, Gemini) about the school's rooms through a public, read-only MCP server of the 3D explorer: live room climate, rooms by condition, room search and the route to a room, each answer linking into the explorer.

## Requirements

### Requirement: The explorer offers an MCP server for AI assistants
The 3D explorer SHALL offer a server following the Model Context Protocol (MCP) over Streamable HTTP at `/3d/mcp` of the host that serves the web applications, so that an AI assistant the user adds it to (for example Claude, ChatGPT or Gemini) can answer questions about the school's rooms. It SHALL need no login and SHALL offer only the tools specified here.

#### Scenario: Adding the server to an assistant
- **WHEN** a user adds `https://vm23.htl-leonding.ac.at/3d/mcp` as a custom MCP server to their AI assistant
- **THEN** the assistant lists the tools `search_rooms`, `room_climate`, `rooms_climate` and `route_to`

### Requirement: The server only reads
Every tool SHALL only read and SHALL be marked as read-only to the assistant. No tool SHALL change any data, publish any message or change what another user sees.

#### Scenario: Tools are read-only
- **WHEN** an assistant asks the server for its tools
- **THEN** each one is marked read-only

### Requirement: Rooms can be searched
The tool `search_rooms` SHALL return the rooms of the building model whose room id contains the given text, ignoring case, each with its floor and its link in the 3D explorer, at most 20, in the order the explorer's room search uses.

#### Scenario: Searching by number
- **WHEN** the assistant calls `search_rooms` with `15`
- **THEN** it gets rooms such as `150`, `151`, `152`, each with its floor (Floor 1) and a link like `https://vm23.htl-leonding.ac.at/3d/?room=150`

#### Scenario: Nothing found
- **WHEN** the assistant calls `search_rooms` with `X99`
- **THEN** it gets an empty list and a note that no room matches

### Requirement: A room's current climate can be asked for
The tool `room_climate` SHALL return for one room its current CO₂ in ppm with the CO₂ status the explorer shows (good below 600 ppm, elevated up to 1200 ppm, high above), its temperature in °C, the time each value was measured, and whether the values are outdated (no new reading for more than 5 minutes), as the explorer judges them. A room of the model without any reading SHALL be answered with "no data"; an unknown room id with an error naming it. The answer SHALL include the room's link in the 3D explorer.

#### Scenario: Room with current values
- **WHEN** room `105` last reported 850 ppm and 22.4 °C two minutes ago and the assistant calls `room_climate` with `105`
- **THEN** it gets 850 ppm with status "elevated", 22.4 °C, the measurement time, "not outdated" and the link `https://vm23.htl-leonding.ac.at/3d/?room=105`

#### Scenario: Outdated values
- **WHEN** room `154` last reported ten minutes ago
- **THEN** its values are returned marked as outdated, with their measurement time

#### Scenario: Unknown room
- **WHEN** the assistant calls `room_climate` with `X99`
- **THEN** it gets an error saying that the building has no room `X99`

### Requirement: Rooms can be compared by their climate
The tool `rooms_climate` SHALL return every room with current values, each with the same values and link as `room_climate`. It SHALL optionally keep only rooms whose CO₂ or temperature is above or below a given value, and SHALL sort by the chosen measure, highest first unless the assistant asks for lowest first. Outdated values SHALL be included only when the assistant asks for them, marked as outdated.

#### Scenario: High CO₂
- **WHEN** the assistant calls `rooms_climate` for CO₂ above 1200 ppm
- **THEN** it gets exactly the rooms whose current CO₂ is above 1200 ppm, highest first, with their values and links

#### Scenario: Coolest rooms
- **WHEN** the assistant calls `rooms_climate` sorted by temperature, lowest first
- **THEN** the room with the lowest current temperature comes first

### Requirement: The route to a room can be asked for
The tool `route_to` SHALL return the route the 3D explorer draws from the entrance to a room as steps: the start at the entrance, then for every floor the route crosses, in walking order, its turns (left or right) and stairs (up or down, naming the floor they lead to), then the arrival. The answer SHALL include the link `/3d/?navigate=<room id>`, which opens the explorer with this route started. An unknown room id SHALL be answered with an error naming it.

#### Scenario: Route to a room upstairs
- **WHEN** the assistant calls `route_to` with `203`
- **THEN** it gets "Start at the entrance", the ground floor's turns, "Stairs up to Floor 1", the following steps per floor up to Floor 2, "Arrive at 203", and the link `https://vm23.htl-leonding.ac.at/3d/?navigate=203`

### Requirement: The server answers like the explorer
Room ids, floors, routes, the CO₂ status and when a value counts as outdated SHALL come from the same rules the 3D explorer uses, so that an answer never contradicts what the explorer shows. Live values SHALL be read from the room-climate live data of `platform/data-contract` over `/mqtt`, as that contract allows for services.

#### Scenario: Same value as on screen
- **WHEN** the explorer shows room `105` with 850 ppm, "elevated"
- **THEN** `room_climate` for `105` returns 850 ppm, "elevated"

### Requirement: The server limits its use
The server SHALL limit the requests it accepts in total, so that it stays available and cannot burden the website; requests over the limit SHALL get an HTTP 429 answer. Request bodies over 64 KiB SHALL be refused. It SHALL answer a health check at `/3d/mcp/healthz`, which is not limited.

#### Scenario: Too many requests
- **WHEN** clients send far more requests than the limit within a short time
- **THEN** the requests over the limit are answered with 429, while the 3D explorer's page and `/3d/mcp/healthz` are still served

#### Scenario: Too large a request
- **WHEN** a client sends a request body over 64 KiB
- **THEN** it is answered with 413 and not processed
