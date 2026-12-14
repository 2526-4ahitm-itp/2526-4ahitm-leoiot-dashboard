## ADDED Requirements

### Requirement: The route's start is marked
The start of an active route SHALL be marked with a red dot three times the size of a turn or stairs marker, at the route's first point, shown whenever the floor it lies on is shown. No turn or stairs marker SHALL use that red. The route legend SHALL list the start as its first entry in its floor's section, "Start (entrance)" with the red swatch; outside the phone layout once that floor is shown, in the phone layout always, as the whole route is listed there.

#### Scenario: Starting navigation
- **WHEN** the user starts navigation to room `203`
- **THEN** a big red dot marks the entrance where the route begins, and the legend's ground-floor section starts with "Start (entrance)" in red

#### Scenario: Turn markers keep their own colours
- **WHEN** a route has eight or more turn and stairs markers
- **THEN** none of them is drawn in the start's red

## MODIFIED Requirements

### Requirement: Visible controls to start and clear navigation
The explorer SHALL provide a visible, non-hidden control to choose a destination room and start navigation to it, and a visible control to clear the active route, consistent with providing clear navigation/actions without hidden primary controls. A selected room's info panel SHALL also offer a visible control to start navigation to that room directly, as a second way into the same navigation. Clearing the route SHALL also deselect its destination, so no room is highlighted and no info panel is shown afterwards.

#### Scenario: Starting navigation from the visible control
- **WHEN** a user opens the navigation control and picks a destination room
- **THEN** the system starts navigation and displays the resulting path without requiring any hidden menu or gesture

#### Scenario: Starting navigation from the room's info panel
- **WHEN** a user selects a room and activates the "navigate here" control on its info panel
- **THEN** the system starts navigation to that room, the same as choosing it through the search control

#### Scenario: Clearing an active route
- **WHEN** a user activates the clear/cancel control while a route to room `105` is displayed
- **THEN** the system removes the displayed path, `105` is no longer selected or highlighted and its info panel is closed, and the explorer returns to the unguided view
