## ADDED Requirements

### Requirement: Only rooms of the building can be added or started
The navigation search SHALL grey out (disable) the control that adds a stop while the search field does not hold a room id of the building. It SHALL grey out "Go" while the field holds text that is not a room id of the building, and while the field is empty and no stop has been added. Pressing Enter in such a state SHALL start nothing and, if the field holds text, say that the room cannot be found. The buttons SHALL become usable again as soon as the field holds a room of the building.

#### Scenario: Typing a room
- **WHEN** the user types `10` into the empty search field
- **THEN** "Add stop" and "Go" are greyed out, and both become usable once the field reads `105`

#### Scenario: Unknown room
- **WHEN** the field holds `201`, which is not a room of the building
- **THEN** "Add stop" and "Go" are greyed out, and Enter says that room `201` cannot be found

#### Scenario: Starting the added stops
- **WHEN** the stops `105` and `203` are added and the field is empty
- **THEN** "Add stop" is greyed out and "Go" starts navigation over `105` and `203`

### Requirement: An added stop can be corrected
Each stop added with "add stop" and not yet started SHALL be shown with its position and room id, a control to correct it and a control labelled "X" to remove it. The remove control SHALL be named "Remove" plus the room for screen readers.

Correcting a stop SHALL put its room id into the search field, focus the field and mark the stop as being corrected. While a stop is being corrected:
- "add stop" SHALL be labelled "Save" and SHALL put the field's room back at that stop's position, leaving the other stops and their order unchanged;
- "Save" SHALL be disabled while the field does not hold a room id of the building; Enter and "Go" SHALL then save nothing, start nothing and say that the room cannot be found;
- Enter SHALL save it like "Save", and Escape, or activating the same stop's correct control again, SHALL leave the stop unchanged and empty the field;
- "Go" SHALL save it first and then start navigation over the added stops.

On larger screens the correct control SHALL be a button labelled "Edit" beside the stop. In the phone layout of `model3d/phone-layout` it SHALL be the stop's chip itself (its number and room id), and no "Edit" button SHALL be shown.

#### Scenario: Correcting a stop on a larger screen
- **WHEN** the stops `105`, `203` and `E26` are added and the user activates "Edit" beside `203`, changes the field to `204` and activates "Save"
- **THEN** the stops are `105`, `204` and `E26`, in that order, and the field is empty

#### Scenario: Correcting a stop on a phone
- **WHEN** in the phone layout the chips `1 105`, `2 203` and `3 E26` are shown and the user taps chip `2 203`, enters `204` and taps "✓ Save"
- **THEN** the chips are `1 105`, `2 204` and `3 E26`

#### Scenario: Correcting to a room that does not exist
- **WHEN** the user is correcting `203` and changes the field to `201`, which is not a room of the building
- **THEN** "Save" is disabled; pressing Enter or "Go" keeps `203`, starts nothing and says that room `201` cannot be found

#### Scenario: Cancelling a correction
- **WHEN** the user is correcting `203` and presses Escape
- **THEN** the stops are unchanged and the field is empty

#### Scenario: Starting while correcting
- **WHEN** the user is correcting `203`, has changed the field to `204` and activates "Go"
- **THEN** navigation starts over `105`, `204` and `E26`

#### Scenario: Removing a stop
- **WHEN** the user activates "X" beside `203`
- **THEN** `203` is no longer a stop and the following stops move up one position
