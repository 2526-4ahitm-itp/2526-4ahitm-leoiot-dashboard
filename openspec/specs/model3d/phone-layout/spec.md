# model3d/phone-layout Specification

## Purpose
Describes the 3D building explorer's layout on phones, portrait and landscape: when it applies and how the explorer's controls are arranged and behave there (button row and floor popup, room search, info panel, route list, tap sizes, the share of the screen kept for the model, what is left out). The controls themselves are those of `model3d/building-viewer`, `model3d/room-climate-view`, `model3d/room-heatmap` and `model3d/room-navigation`.

## Requirements

### Requirement: The phone layout applies to small viewports in both orientations
The explorer SHALL use the phone layout whenever its viewport is at most 600 px wide or at most 500 px high, and the layout for larger screens otherwise. It SHALL switch between the two when the viewport changes, for example when a phone is rotated, without reloading and without losing the shown view, heatmap, selected room or active route.

#### Scenario: Portrait phone
- **WHEN** the explorer is opened at 360 × 740 px
- **THEN** it uses the phone layout

#### Scenario: Landscape phone
- **WHEN** the explorer is opened at 740 × 360 px
- **THEN** it uses the phone layout

#### Scenario: Tablet
- **WHEN** the explorer is opened at 768 × 1024 px
- **THEN** it uses the layout for larger screens

#### Scenario: Rotating the phone
- **WHEN** the floor view "Floor 1" with the CO₂ heatmap and an active route is shown at 360 × 740 px and the viewport changes to 740 × 360 px
- **THEN** the phone layout is still used and the floor, the heatmap and the route are still shown

### Requirement: Controls do not overlap on a phone
In the phone layout no two controls SHALL overlap: the search box, the info panel, the button row, the Previous/Next floor buttons and the route list. The page SHALL NOT scroll horizontally, and every button SHALL be reachable without scrolling the page.

#### Scenario: Everything on at once, portrait
- **WHEN** at 360 × 740 px a floor view with a heatmap and an active route crossing several floors is shown, with the route list collapsed and with it open, and separately with a selected room's info panel
- **THEN** no two controls overlap, the page width equals the viewport width and every button can be reached

#### Scenario: Everything on at once, landscape
- **WHEN** the same state is shown at 740 × 360 px
- **THEN** no two controls overlap, the page width equals the viewport width and every button can be reached

### Requirement: Controls are large enough to tap
In the phone layout every button and other control the user can tap SHALL have a tap target of at least 44 × 44 px.

#### Scenario: Tapping a floor button
- **WHEN** the explorer is shown at 360 × 740 px
- **THEN** each heatmap button, Reset View, the floor field and each choice in its popup, the search field, "Go", "Clear", the Previous/Next floor buttons, the route list's arrows and the info panel's close control are at least 44 × 44 px

### Requirement: The building model keeps most of a phone screen
In the phone layout, while a heatmap and a route with its list collapsed are shown, or while a room's info panel is shown, the controls together SHALL cover at most half of the viewport, so that at least half of it shows the building model.

#### Scenario: Busy phone screen
- **WHEN** at 360 × 740 px and at 740 × 360 px a heatmap is on and a route is active with its list collapsed, or a room's info panel is shown
- **THEN** in both cases the controls cover at most half of the viewport's area

### Requirement: The buttons form one row at the bottom on a phone, the floors in a popup
In the phone layout the heatmap buttons, Reset View and a floor field SHALL form one row at the bottom of the screen, from left to right: floor field, "Reset View", "Temperature", "CO2"; the separate view buttons of the larger layout SHALL NOT be shown. The floor field SHALL name the shown view, or "Floors" while the whole building is shown. Tapping it SHALL open a popup over the screen listing "Gym", "Floor 2", "Floor 1", "Ground floor" and "Basement" from top to bottom, the shown one marked. Choosing one SHALL show that view and close the popup; tapping beside the popup or pressing Escape SHALL close it without a change.

#### Scenario: Button row
- **WHEN** the explorer is shown at 360 × 740 px or at 740 × 360 px with any view
- **THEN** the floor field, "Reset View", "Temperature" and "CO2" are shown in one row at the bottom in this order, and no other view button is shown

#### Scenario: Choosing a floor
- **WHEN** in the phone layout the user taps the floor field and then "Floor 2"
- **THEN** the popup closes, Floor 2 is shown and the floor field reads "Floor 2"

#### Scenario: Closing the popup without a choice
- **WHEN** the popup is open and the user taps beside it
- **THEN** the popup closes and the shown view does not change

### Requirement: The search box is always shown on a phone
In the phone layout the room search of `model3d/room-navigation` SHALL always be open at the top of the screen; the "Navigate to a room" button that opens it on a larger screen SHALL NOT be shown.

Its first row SHALL hold the search field, the control that adds the entered room as a stop, "Go" and "Clear":
- The add-stop control SHALL be labelled "+ Stop" and keep the accessible name "Add stop".
- The field SHALL keep at least 110 CSS pixels of width and a single line's height, however many stops have been added.

The stops added so far SHALL be shown below the first row, as chips in the order they were added, filling each line from left to right and continuing on the next line:
- Each chip shows its position (1, 2, …), its room id and a control labelled "X" that removes that stop. Tapping the chip itself corrects the stop (`model3d/room-navigation`, "An added stop can be corrected"); while one is corrected, "+ Stop" reads "✓ Save" and the keyboard's action key "Done".
- The chips SHALL wrap onto further lines instead of narrowing the first row.
- Every chip's remove control SHALL be at least 44 × 44 CSS pixels to tap.
- With no stops added, no chip row SHALL be shown.

The phone keyboard's action key SHALL be labelled as "Go" and start navigation like Enter. A tour planned on a phone SHALL have at most 5 stops: with 5 stops added and none being corrected, the add-stop control and the search field SHALL be disabled, the field SHALL say that 5 stops is the maximum, a note after the last chip SHALL say that "Go" starts the tour, and "Go" SHALL start navigation over the 5 added stops. Removing a stop SHALL enable both again. The limit SHALL NOT apply outside the phone layout.

The info panel of a selected room, and the route list, SHALL be placed below the search box's actual height, so that neither overlaps it however many chip lines it has. Suggestions and error messages of the search MAY lie over the controls below the box while they are shown.

#### Scenario: Opening the explorer on a phone
- **WHEN** the explorer is opened at 360 × 740 px
- **THEN** the search field, "+ Stop", "Go" and "Clear" are shown in one row at the top without tapping anything, no chip row is shown, and no "Navigate to a room" button is shown

#### Scenario: Selecting a room on a phone
- **WHEN** in the phone layout the user selects room 105
- **THEN** its info panel is shown below the search box, not overlapping it

#### Scenario: Building a tour on a phone
- **WHEN** at 360 × 740 px the user enters `105` and taps "+ Stop", enters `203` and taps "+ Stop", then enters `E26` and taps "+ Stop"
- **THEN** the first row still shows the field at a usable width with "+ Stop", "Go" and "Clear", and below it the chips `1 105`, `2 203` and `3 E26`, each readable on one line with its remove control

#### Scenario: Removing a stop
- **WHEN** the chips `1 105`, `2 203` and `3 E26` are shown and the user taps the remove control of `203`
- **THEN** the chips `1 105` and `2 E26` remain

#### Scenario: Chips wrap
- **WHEN** the user has added 5 stops at 320 × 640 px
- **THEN** chip 1 is at the left of the first chip line, the chips continue on the next line where the first is full, the first row keeps its layout, and a selected room's info panel starts below the last chip line

#### Scenario: Stop limit
- **WHEN** in the phone layout the user has added 5 stops
- **THEN** "+ Stop" and the search field are disabled, the field says that 5 stops is the maximum, a note after the last chip says to tap "Go", and "Go" starts the tour over the 5 stops

#### Scenario: Removing a stop at the limit
- **WHEN** 5 stops are added and the user removes one
- **THEN** "+ Stop" and the search field are enabled again

#### Scenario: Starting from the keyboard
- **WHEN** on a phone the user has added stops, enters a room and taps the keyboard's "Go" key
- **THEN** navigation starts over the added stops and that room, as with the "Go" button

### Requirement: The route legend on a phone is a collapsible list of the whole route
In the phone layout the route legend of `model3d/room-navigation` SHALL be a list at the right edge of the screen, directly above "Previous floor" and "Next floor" (a route on a phone does not show the info panel). It SHALL list every turn and stairs marker of the whole active route, not only those of the floors revealed so far, still in one section per floor in the building's own top-to-bottom order and with each marker in the colour of its dot on the route. When a route starts the list SHALL be collapsed, so the route itself is seen in the model first: only a left-pointing arrow (◂) is shown, at the right edge directly above "Previous floor" and "Next floor". The left-pointing arrow SHALL open the list, which slides in from the right edge; a right-pointing arrow (▸) at its bottom SHALL collapse it again. The list stays as the user left it while the route is active, also when the phone is rotated; a new route starts collapsed. "Previous floor" and "Next floor" SHALL be shown above the button row whenever the route has a floor before or after the shown one, whether the list is open or not, without overlapping it. The "Print route" button SHALL NOT be shown in the phone layout. The 3D view SHALL still reveal the route floor by floor, and the layout for larger screens SHALL keep its legend unchanged, revealed floor by floor.

#### Scenario: Route across three floors on a phone
- **WHEN** in the phone layout the user starts navigation to a room whose route crosses the ground floor, Floor 1 and Floor 2
- **THEN** the route's first floor is shown with the route, the list is collapsed to its left-pointing arrow at the right edge above the floor steps, and "Next floor" is shown

#### Scenario: Opening the list
- **WHEN** the list is collapsed and the user taps the left-pointing arrow
- **THEN** the list slides in from the right edge, above the floor steps, with one section each for Floor 2, Floor 1 and the ground floor, listing all their turn and stairs markers, and "Previous floor"/"Next floor" stay shown

#### Scenario: Collapsing the list
- **WHEN** the list is open and the user taps the right-pointing arrow at its bottom
- **THEN** only the left-pointing arrow remains

#### Scenario: No printing on a phone
- **WHEN** a route is active in the phone layout
- **THEN** no "Print route" button is shown

#### Scenario: Larger screen unchanged
- **WHEN** a route across several floors is active outside the phone layout
- **THEN** the legend shows only the sections of the floors revealed so far, with "Print route", as before

### Requirement: Navigating on a phone leaves the info panel closed
In the phone layout, starting navigation to a room SHALL select and highlight the destination as on a larger screen but SHALL NOT show its info panel. Selecting any room while a route is active, the destination included, SHALL end the navigation, as "Clear" does, and show that room's info panel.

#### Scenario: Starting navigation on a phone
- **WHEN** in the phone layout the user starts navigation to room 105
- **THEN** room 105 is highlighted, the route is shown and no info panel is open

#### Scenario: Clicking another room during navigation
- **WHEN** in the phone layout a route to room 105 is active and the user selects room 106
- **THEN** the route ends and the info panel of room 106 is shown

#### Scenario: Clicking the destination during navigation
- **WHEN** in the phone layout a route to room 105 is active and the user selects room 105
- **THEN** the route ends, its list and the floor steps disappear, and the info panel of room 105 is shown

### Requirement: No room number behind the model on a phone
In the phone layout the room id behind the building model (the watermark of `model3d/room-navigation`) SHALL NOT be shown, neither for an active route's destination nor for a selected room. Outside the phone layout it SHALL be shown as before.

#### Scenario: Route on a phone
- **WHEN** in the phone layout the user starts navigation to room 105
- **THEN** no room id is drawn behind the model

#### Scenario: Larger screen unchanged
- **WHEN** outside the phone layout the user starts navigation to room 105
- **THEN** "105" is drawn behind the model as before

#### Scenario: Rotating to a larger layout
- **WHEN** room 105 is selected in the phone layout and the viewport grows beyond it
- **THEN** "105" is drawn behind the model
