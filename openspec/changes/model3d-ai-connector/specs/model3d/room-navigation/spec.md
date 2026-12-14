## ADDED Requirements

### Requirement: Navigation can be started from the address
Opening the 3D explorer as `/3d/?navigate=<room id>` SHALL start navigation to that room once the models have loaded, exactly as if the user had searched for it and pressed "Go". An unknown room id SHALL leave the explorer in its start view and say that the room cannot be found. If the address also has `room`, `navigate` SHALL win.

#### Scenario: Link from an AI answer
- **WHEN** a visitor opens `/3d/?navigate=203`
- **THEN** the route to `203` is shown from its first floor, as after searching for `203` and pressing "Go"

#### Scenario: Unknown room
- **WHEN** a visitor opens `/3d/?navigate=X99`
- **THEN** no route is started and the explorer says that the room cannot be found
