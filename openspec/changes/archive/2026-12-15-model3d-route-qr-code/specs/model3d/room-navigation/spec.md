## MODIFIED Requirements

### Requirement: Navigation can be started from the address
Opening the 3D explorer as `/3d/?navigate=<stops>` SHALL start navigation over those stops once the models have loaded, exactly as if the user had added them as stops in that order and pressed "Go". `<stops>` is one room id or several room ids separated by commas (`,`); empty entries SHALL be ignored. A single room id, `/3d/?navigate=<room id>`, SHALL keep starting navigation to that one room. If any stop does not exist, or the stops mix the gym with the rest of the building, no part of the route SHALL be started and the explorer SHALL stay in its start view with the same message the search shows for that itinerary. If the address also has `room`, `navigate` SHALL win.

#### Scenario: Link from an AI answer
- **WHEN** a visitor opens `/3d/?navigate=203`
- **THEN** the route to `203` is shown from its first floor, as after searching for `203` and pressing "Go"

#### Scenario: Several stops in the address
- **WHEN** a visitor opens `/3d/?navigate=105,203,E26`
- **THEN** navigation starts over the stops `105`, `203` and `E26`, in that order, as after adding `105` and `203` as stops, entering `E26` and pressing "Go"

#### Scenario: Unknown room
- **WHEN** a visitor opens `/3d/?navigate=X99`
- **THEN** no route is started and the explorer says that the room cannot be found

#### Scenario: Unknown room among several stops
- **WHEN** a visitor opens `/3d/?navigate=105,X99`
- **THEN** no part of the route is started and the explorer says that `X99` cannot be found

## ADDED Requirements

### Requirement: The address follows the active route
While a route is active, the explorer's address SHALL be `/3d/?navigate=<stops>` with the route's stops in order, separated by commas, so that the address reproduces the route when reloaded, copied or opened on another device. Starting a route SHALL set `navigate` and remove `room`; ending the route (clearing it, Reset View, or selecting another room) SHALL remove `navigate`. Other parts of the address SHALL be kept. Updating the address SHALL NOT add browser history entries and SHALL NOT reload the page.

#### Scenario: Starting a route updates the address
- **WHEN** the user adds `105` as a stop, enters `203` and presses "Go"
- **THEN** the address is `/3d/?navigate=105,203`, and the browser's back button still leads to the page visited before the explorer

#### Scenario: Reloading keeps the route
- **WHEN** a route over `105` and `203` is active and the user reloads the page
- **THEN** the route over `105` and `203` is started again from its first floor

#### Scenario: Clearing the route
- **WHEN** a route is active and the user clears it
- **THEN** the address is `/3d/` without `navigate`
