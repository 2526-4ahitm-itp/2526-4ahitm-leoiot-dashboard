## ADDED Requirements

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
In the phone layout no two controls SHALL overlap: the navigation toggle and panel, the info panel, the view, heatmap and Reset View buttons, the Previous/Next floor buttons and the route sheet. The page SHALL NOT scroll horizontally, and every button SHALL be reachable without scrolling the page.

#### Scenario: Everything on at once, portrait
- **WHEN** at 360 × 740 px a floor view with a heatmap and an active route crossing several floors is shown, with the sheet open and with it collapsed, and separately with a selected room's info panel
- **THEN** no two controls overlap, the page width equals the viewport width and every button can be reached

#### Scenario: Everything on at once, landscape
- **WHEN** the same state is shown at 740 × 360 px
- **THEN** no two controls overlap, the page width equals the viewport width and every button can be reached

#### Scenario: Floor steps and floor buttons
- **WHEN** a route is active in the phone layout and its sheet is collapsed
- **THEN** "Previous floor" and "Next floor" are shown above the view buttons, not on top of them

### Requirement: Controls are large enough to tap
In the phone layout every button and other control the user can tap SHALL have a tap target of at least 44 × 44 px.

#### Scenario: Tapping a floor button
- **WHEN** the explorer is shown at 360 × 740 px
- **THEN** each view button, heatmap button, Reset View, the navigation toggle, the Previous/Next floor buttons, the route sheet's arrows and the info panel's close and expand controls are at least 44 × 44 px

### Requirement: The building model keeps most of a phone screen
In the phone layout, while a heatmap is shown and either a route is active with its sheet collapsed or a room is selected with its info panel expanded, the controls together SHALL cover at most half of the viewport, so that at least half of it shows the building model.

#### Scenario: Busy phone screen
- **WHEN** at 360 × 740 px and at 740 × 360 px a heatmap is on and a route is active with its sheet collapsed, or a heatmap is on and a room's info panel is expanded
- **THEN** in both cases the controls cover at most half of the viewport's area

### Requirement: The route legend on a phone is a sheet listing the whole route
In the phone layout the route legend of `model3d/room-navigation` SHALL be a sheet above the button bar. It SHALL list every turn and stairs marker of the whole active route, not only those of the floors revealed so far, still in one section per floor in the building's own top-to-bottom order and with each marker in the colour of its dot on the route. When a route starts the sheet SHALL be open; while it is open, "Previous floor" and "Next floor" SHALL NOT be shown. A downward arrow at the sheet's top SHALL collapse it; collapsed, only an upward arrow above the button bar remains, together with "Previous floor" and "Next floor", so the route can be followed in the model. The upward arrow SHALL open the sheet again. The sheet stays as the user left it while the route is active, also when the phone is rotated. The "Print route" button SHALL NOT be shown in the phone layout. The 3D view SHALL still reveal the route floor by floor, and the layout for larger screens SHALL keep revealing the legend floor by floor.

#### Scenario: Route across three floors on a phone
- **WHEN** in the phone layout the user starts navigation to a room whose route crosses the ground floor, Floor 1 and Floor 2
- **THEN** the sheet opens with one section each for Floor 2, Floor 1 and the ground floor, listing all their turn and stairs markers, no "Previous floor"/"Next floor" is shown, and the 3D view shows the route's first floor only

#### Scenario: Collapsing the sheet
- **WHEN** the sheet is open and the user taps the downward arrow at its top
- **THEN** the sheet closes, an upward arrow remains above the button bar, and "Previous floor"/"Next floor" are shown for walking the route floor by floor

#### Scenario: Opening the sheet again
- **WHEN** the sheet is collapsed and the user taps the upward arrow
- **THEN** the sheet opens again with the whole route, and "Previous floor"/"Next floor" are hidden

#### Scenario: No printing on a phone
- **WHEN** a route is active in the phone layout
- **THEN** the sheet has no "Print route" button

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
- **THEN** the route ends, its sheet and the floor steps disappear, and the info panel of room 105 is shown

### Requirement: The info panel makes room for the navigation on a phone
In the phone layout, opening the navigation panel SHALL minimise the info panel of a selected room to a one-line bar showing the room id and a control to expand it; tapping that control SHALL expand the panel again, and selecting another room SHALL show that room's panel expanded. The room SHALL stay selected while its panel is minimised. While the info panel is expanded, the navigation toggle SHALL be shown as an arrow icon (➤) only, with its full name kept as its accessible name.

#### Scenario: Opening the navigation with a room selected
- **WHEN** in the phone layout room 105 is selected and the user opens the navigation panel
- **THEN** the info panel shrinks to a bar reading "105" with an expand control, room 105 stays highlighted, and the navigation panel does not overlap the bar

#### Scenario: Expanding the panel again
- **WHEN** the info panel is minimised and the user taps its expand control
- **THEN** the full info panel of the room is shown again

#### Scenario: Selecting another room while minimised
- **WHEN** the info panel of room 105 is minimised and the user selects room 106
- **THEN** the info panel of room 106 is shown expanded

#### Scenario: Toggle beside an expanded panel
- **WHEN** in the phone layout a room's info panel is expanded
- **THEN** the navigation toggle shows only the arrow icon ➤, next to the panel without overlapping it, and is announced as "Navigate to a room"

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
