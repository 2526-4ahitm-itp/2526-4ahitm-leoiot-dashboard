# Spec Delta

## MODIFIED Requirements

### Requirement: Routes start at the building entrance
A navigation route SHALL visit an ordered list of one or more stops the user chose, starting at the building's main entrance waypoint (the ground floor) — or, when every stop is a gym room, the gym's entrance waypoint — and ending at the last stop, independent of the view or room currently shown. Between consecutive stops, the path SHALL continue from the stop just reached to the next one, the same way it reaches the first stop from the entrance.

#### Scenario: Starting a route while a different room is selected
- **WHEN** a user starts navigation while viewing or having selected an unrelated room
- **THEN** the displayed path begins at the building entrance (or the gym entrance, if every stop is a gym room) and visits each stop in order, ending at the last one

#### Scenario: A route with several stops
- **WHEN** a user adds rooms `105` and `203` as stops, in that order, and starts navigation
- **THEN** the displayed path goes from the entrance to `105`, then from `105` to `203`

### Requirement: A multi-floor route reveals one floor at a time
For a route that crosses more than one floor, the system SHALL show only the portion of the route on floors already shown — the current floor and everything beneath it, the same stacking rule the floor views themselves follow — up to the stop the user has most recently confirmed arrival at (see "Confirming arrival reveals the route's next leg"). It SHALL offer one visible "step forward" control that, within that confirmed leg, advances to the route's next floor, and one visible "step back" control that is its exact mirror; both are shared with confirming and undoing arrival at a stop, not separate controls (see "Confirming arrival reveals the route's next leg", "A confirmed arrival can be undone"). Once there is no further floor within the leg being walked, and no further leg to confirm, "step forward" SHALL NOT be shown; likewise "step back" SHALL NOT be shown at the very start of the route, with nothing confirmed yet to undo. A floor's newly-revealed portion SHALL draw in with a smooth, brief animation rather than appearing instantly, growing steadily along the route's own shape rather than visibly twisting or wobbling before settling; the portion already shown before advancing SHALL NOT be affected by that animation.

#### Scenario: Advancing through a multi-floor route
- **WHEN** a user activates "step forward" while the active route continues, within the leg being walked, onto a floor not yet shown
- **THEN** the view advances to that floor and the route's segment on it draws itself in, without the already-shown portion changing

#### Scenario: Stepping back a floor
- **WHEN** a user activates "step back" while a floor after the route's first one, within the leg being walked, is shown
- **THEN** the view returns to the floor the route crosses before it, showing the route as it is on that floor

#### Scenario: No further floor to advance to
- **WHEN** the floor currently shown is the last floor the active route crosses, and there is no further stop to confirm
- **THEN** "step forward" is not shown

#### Scenario: The reveal animation doesn't distort the route
- **WHEN** the newly-revealed portion is drawing itself in
- **THEN** it keeps the route's own straight-segment shape throughout the animation, reaching its final shape without visibly twisting or wobbling first

### Requirement: Visible controls to start and clear navigation
The explorer SHALL provide a visible, non-hidden control to choose a destination room and start navigation to it, and a visible control to clear the active route, consistent with providing clear navigation/actions without hidden primary controls. A selected room's info panel SHALL also offer a visible control to start navigation to that room directly, as a second way into the same navigation. The explorer SHALL also offer a visible control to add the room currently entered as a further stop before starting, and a visible control to remove a stop already added, each without a hidden menu or gesture.

#### Scenario: Starting navigation from the visible control
- **WHEN** a user opens the navigation control and picks a destination room
- **THEN** the system starts navigation and displays the resulting path without requiring any hidden menu or gesture

#### Scenario: Starting navigation from the room's info panel
- **WHEN** a user selects a room and activates the "navigate here" control on its info panel
- **THEN** the system starts navigation to that room, the same as choosing it through the search control

#### Scenario: Clearing an active route
- **WHEN** a user activates the clear/cancel control while a route is displayed
- **THEN** the system removes the displayed path and returns to the unguided view

#### Scenario: Adding a stop before starting
- **WHEN** a user enters a room and activates "add stop"
- **THEN** that room is added to the pending stop list and the search box clears, ready for the next room, without starting navigation yet

#### Scenario: Removing a pending stop
- **WHEN** a user has added one or more stops and activates the remove control on one of them
- **THEN** that stop is removed from the pending list and the rest keep their order

### Requirement: The destination is the selected room
Starting navigation SHALL select the route's last stop (the destination), replacing any other selected room, with its info panel, and it SHALL stay selected while the route is stepped through its floors, its highlight showing once its own floor is shown. The route's other stops SHALL NOT replace the selected room as the route is stepped through them; each is instead marked on the route by its own stop marker (see "Stop markers show arrival at an intermediate stop").

#### Scenario: Navigating while another room is selected
- **WHEN** room `152` is selected and the user starts navigation ending at `203`
- **THEN** `152` is no longer selected and `203` is selected with its info panel, also while the route's ground floor and floor 1 are shown

### Requirement: Selecting another room ends navigation
Selecting a room that is not one of the active route's stops SHALL clear the active route, the same as the dedicated clear control, and select that room. Selecting any of the route's stops, including the destination, SHALL keep the route and select that stop with its info panel. The room search box SHALL hold the active route's destination however navigation was started, and SHALL be emptied when the route is cleared, whether by the clear control, Reset View or selecting another room.

#### Scenario: Clicking another room during navigation
- **WHEN** a route ending at `203` is active and the user clicks room `105`, which is not one of the route's stops
- **THEN** the route, its markers, the legend and the floor step controls are cleared, the search box is emptied, and `105` is selected with its info panel

#### Scenario: Navigating from the info panel fills the search box
- **WHEN** the user selects room `203` and activates "navigate here"
- **THEN** the search box shows `203`

#### Scenario: Clicking the destination during navigation
- **WHEN** a route ending at `203` is active and the user clicks room `203`
- **THEN** the route stays and `203` is selected with its info panel

#### Scenario: Clicking an earlier stop during navigation
- **WHEN** a route visiting `105` then ending at `203` is active and the user clicks `105`
- **THEN** the route stays and `105` is selected with its info panel

### Requirement: Enter starts navigation from the search box
Pressing Enter in the room search box SHALL start navigation ending at the entered room, after any stops already added, the same as activating the "go" control.

#### Scenario: Confirming the search with Enter
- **WHEN** a user types a room id into the search box and presses Enter, with no stops already added
- **THEN** the system starts navigation to that room exactly as the "go" control would, including the "room not found" message for a room that does not exist

#### Scenario: Confirming a multi-stop route with Enter
- **WHEN** a user has already added `105` as a stop, types `203` and presses Enter
- **THEN** the system starts navigation from the entrance through `105` to `203`, exactly as activating "go" would

### Requirement: The active route can be printed
While a route is active, the explorer SHALL offer a visible control to print it. The printed route SHALL contain the destination, one section per floor the route crosses in the order the route walks them, each with that floor's turn, stairs and stop markers as numbered steps, ending with the arrival at the destination. Unless the route only passes through a floor's own stairwell between the stairs above and below with nothing else on that floor, each section SHALL also show a picture of that floor seen from directly above, with its walls, each of its rooms labelled by its id, its part of the route and, over each marker, its own step number. An intermediate stop's arrival SHALL appear as its own numbered step at the point it's reached, before the route continues. The printed route and its markers SHALL print in black, not their on-screen colours. It SHALL cover the whole route, independent of how many floors have been revealed on screen. Printing through the browser's own print command SHALL produce the same printed route.

#### Scenario: Printing a multi-floor route
- **WHEN** a user activates the print control while a route from the ground floor to floor 2 is active, with only the ground floor revealed
- **THEN** the printout shows sections for the ground floor, floor 1 and floor 2 in that order, each with its numbered steps, followed by the arrival at the destination

#### Scenario: A floor's picture only shows that floor
- **WHEN** a floor's section is pictured, and the building model for that floor also carries the floors beneath it
- **THEN** only that floor's own walls and room labels are drawn; the floors beneath show through only where the picture has nothing drawn over them, as on screen

#### Scenario: A floor that's only a stairwell pass-through has no picture
- **WHEN** a route climbs straight from one floor's stairs to the next floor's stairs, at the same stairwell, without visiting anything else on the floor in between
- **THEN** that floor's section shows its title and its one numbered step (the stairs onward) but no picture

#### Scenario: Printing without a route
- **WHEN** no route is active
- **THEN** no print control is shown and the browser's print command prints the page as it is

#### Scenario: Printing a route with an intermediate stop
- **WHEN** a route visits `105` then ends at `203`, and is printed
- **THEN** the printed steps include an arrival at `105` as its own step before the route continues towards `203`, ending with the arrival at `203`

### Requirement: Invalid destination does not start navigation
If any stop a user added or entered does not exist, the system SHALL NOT start or display a navigation path for any part of the route, and SHALL show a message naming that room as not found.

#### Scenario: Selecting a non-existent room
- **WHEN** a user searches for a room id that does not exist in the building
- **THEN** the system does not navigate and shows a message that the room cannot be found

#### Scenario: An unknown stop among several
- **WHEN** a user has added `105` as a stop, then enters a non-existent room id as the next stop and starts navigation
- **THEN** the system starts no part of the route and shows a message that room cannot be found

## ADDED Requirements

### Requirement: An itinerary can include more than one stop
The navigation search SHALL offer a visible control to add the room currently entered as a further stop, appended after any already added, keeping the search box open for the next one. Starting navigation SHALL use every added stop, in the order added, followed by the room currently entered, if any, as the final stop.

#### Scenario: Building a three-stop itinerary
- **WHEN** a user enters `105` and activates "add stop", enters `203` and activates "add stop", then enters `T19` and activates "go"
- **THEN** navigation starts over the stops `105`, `203` and `T19`, in that order

#### Scenario: Starting without adding any stop
- **WHEN** a user enters a room and activates "go" without ever activating "add stop"
- **THEN** navigation starts to that one room, exactly as it did before this change

### Requirement: Stop markers show arrival at an intermediate stop
Wherever the displayed portion of a route reaches a stop that is not the route's final destination, the system SHALL show a marker at that stop's point, distinct from a turn or stairs marker, naming the room reached. Each stop marker SHALL be shown the same way turn/stairs markers are (see "Turn and stairs markers show the way along the route"): a single, fully coloured dot hidden behind a wall the same way the route line is, with a legend entry of the same colour, grouped into the legend's per-floor sections alongside that floor's turn and stairs markers.

#### Scenario: Reaching an intermediate stop
- **WHEN** the displayed route reaches a stop that is not the route's last one
- **THEN** a marker at that point names the room reached, with a legend entry of the same colour in that floor's section

### Requirement: Confirming arrival reveals the route's next leg
For a route with more than one stop, the system SHALL NOT draw the leg from a stop to the next one until the user confirms having reached that stop — by activating "step forward" (see "A multi-floor route reveals one floor at a time") once it has revealed as much of the current leg as it can, there being no separate control for this from stepping through floors. "Step forward" SHALL NOT be shown once the route's last stop (the destination) has been reached. Activating it there SHALL reveal the next leg's floors for "step forward" to advance through next.

#### Scenario: The next leg waits for confirmation
- **WHEN** a route visits `105` then `203`, and the portion shown so far reaches `105` with no further floor to advance to
- **THEN** "step forward" is shown, and the path from `105` to `203` is not drawn until it's activated

#### Scenario: Confirming arrival reveals the next leg
- **WHEN** the user activates "step forward" with nothing further to reveal in the current leg
- **THEN** the leg from `105` to `203` is drawn, and "step forward" extends to cover any further floors it crosses

#### Scenario: No confirmation needed at the last stop
- **WHEN** the portion shown so far already reaches the route's last stop
- **THEN** "step forward" is not shown

#### Scenario: A single-destination route needs no confirmation
- **WHEN** a route has only one stop
- **THEN** it behaves exactly as before this change: "step forward" only ever advances floors, never waiting on a confirmation

### Requirement: Confirming arrival clears the stop's floor of the leg leading into it
The stop's own floor SHALL show only the leg currently being walked, not the one that led into the stop: once arrival is confirmed, that floor's drawn path and markers for the leg leading in SHALL be replaced by the leg leading out, instead of showing both at once. A floor already shown below the current one, by the stacking rule (see "A multi-floor route reveals one floor at a time"), SHALL keep showing everything revealed there regardless of which leg it came from — only the floor the stop itself is on is replaced.

#### Scenario: The arriving path is cleared once its leg is confirmed
- **WHEN** a route visits `105` then `203`, both on the same floor, and the user confirms arrival at `105`
- **THEN** that floor no longer shows the path from the entrance to `105`, only the path from `105` towards `203`

#### Scenario: A floor already left behind keeps its history
- **WHEN** a route's first leg crosses from the ground floor up to floor 1, where its first stop is, and arrival there is confirmed
- **THEN** the ground floor still shows that leg's path if the user steps back to it, even though floor 1 now shows only the next leg

### Requirement: A confirmed arrival can be undone
Undoing the most recently confirmed arrival SHALL use the same "step back" control a route steps back through floors with (see "A multi-floor route reveals one floor at a time"), there being no separate control for this: once "step back" has nothing earlier to return to within the leg being walked, activating it again SHALL instead lock the leg leading out of the most recently confirmed stop back up, the same as before it was confirmed. "Step back" SHALL NOT be shown while no floor and no confirmation remain to step back through.

#### Scenario: Undoing a confirmed arrival
- **WHEN** a user has confirmed arrival at `105` on a route continuing to `203`, and activates "step back" with no earlier floor of that leg left to return to
- **THEN** the leg from `105` to `203` is locked again, and "step forward"/"step back" return to covering only the leg up to `105`

#### Scenario: No undo possible before any arrival is confirmed
- **WHEN** a route is active, showing its very first floor, and no stop has been confirmed yet
- **THEN** "step back" is not shown

### Requirement: An itinerary cannot mix the gym with the rest of the building
The gym's waypoints have no modelled connection to the rest of the building's corridor graph (see "Routes start at the building entrance" and `src/nav/legacyData.ts`), so every stop of one itinerary SHALL be a gym room, or none of them SHALL be. If an itinerary mixes a gym room with a room on `U`, `E`, `1` or `2`, the system SHALL NOT start or display a navigation path for any part of the route, and SHALL show a message that a route cannot mix the gym with the rest of the building.

#### Scenario: Mixing the gym with the rest of the building
- **WHEN** a user adds room `105` and gym room `T19` as stops of the same route, in either order, and starts navigation
- **THEN** the system starts no part of the route and shows a message that a route cannot mix the gym with the rest of the building

#### Scenario: Several stops within the gym
- **WHEN** a user's stops are gym rooms `T19` then `T4`
- **THEN** navigation starts at the gym entrance and visits `T19` then `T4` in order
