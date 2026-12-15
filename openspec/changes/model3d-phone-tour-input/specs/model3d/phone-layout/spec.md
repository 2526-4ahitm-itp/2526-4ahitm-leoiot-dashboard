## MODIFIED Requirements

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
