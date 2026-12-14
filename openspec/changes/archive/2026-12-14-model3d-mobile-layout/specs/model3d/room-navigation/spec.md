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

### Requirement: The active route can be printed
While a route is active, the explorer SHALL offer a visible control to print it. The printed route SHALL contain the destination, one section per floor the route crosses, each with a picture of that floor showing its part of the route and its markers, and that floor's turn and stairs markers as numbered steps, colour-matched to their dots. It SHALL read from the bottom up, like the building: below the title, the arrival at the destination comes first, then the floors in the reverse of the order the route walks them, and the start at the entrance at the very bottom; within a floor the steps are listed with the lowest number at the bottom, step 1 being the lowest of the whole route. It SHALL cover the whole route, independent of how many floors have been revealed on screen. Printing through the browser's own print command SHALL produce the same printed route.

#### Scenario: Printing a multi-floor route
- **WHEN** a user activates the print control while a route from the ground floor to floor 2 is active, with only the ground floor revealed
- **THEN** the printout shows, from top to bottom, the title, the arrival at the destination, sections for floor 2, floor 1 and the ground floor, each with its picture and numbered steps counting down, and "Start at the entrance." at the very bottom

#### Scenario: Printing without a route
- **WHEN** no route is active
- **THEN** no print control is shown and the browser's print command prints the page as it is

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
