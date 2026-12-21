# Spec Delta

## Purpose

Describes the page for the school's facility manager: the list of rooms that need a visit or a decision, such as a window that is probably open, and the rules that put a room on that list.

## ADDED Requirements

### Requirement: The caretaker page is a list of exceptions
The system SHALL offer a page at `/sensors/caretaker/` that lists the rooms of the whole building that need attention, in these groups and in this order: window probably open, too cold or too warm, stayed warm while empty, no statement possible. Groups without an entry SHALL be left out. Each entry SHALL name the room as on its door sign and its floor, say what was found in words, and lead to the page of that room. Within a group, entries SHALL be ordered by floor in building order and then by room. A room MAY appear in more than one group. The page SHALL say how many rooms were judged and until when its readings reach. A group with more than ten entries SHALL show its number and open its entries on request; the window group SHALL always show all of them.

#### Scenario: Two rooms need attention
- **WHEN** 107 rooms are measured, a window is probably open in `105` and the box in `E10` has been silent for three hours
- **THEN** the page lists `105` under the windows and `E10` under "no statement possible", shows no other room, and says that 107 rooms were checked

#### Scenario: Nothing to do
- **WHEN** no room fulfils any rule
- **THEN** the page says that nothing was found and how many rooms were checked, and does not claim that all windows are closed

#### Scenario: Whole building stays warm at the weekend
- **WHEN** a window is probably open in `105` and 90 rooms stayed warm while empty
- **THEN** `105` is shown at once, and the group of the 90 rooms shows its number and opens its entries on request

#### Scenario: Opening a room
- **WHEN** the facility manager selects the entry of room `105`
- **THEN** the page of room `105` in the room-climate dashboard opens

### Requirement: A window that is probably open is listed
A room SHALL be listed as "window probably open" when its CO₂ is at most 50 ppm above the lowest value of that room in the last seven days, and its temperature is at least 1.0 °C below the highest temperature of the last 30 minutes. A fall that only returns to the level the room had one to two hours before SHALL NOT count. The entry SHALL show since when the temperature has been falling, the temperature before the fall and the current one. The page SHALL always word this as an estimate.

The room SHALL stay listed until its temperature has risen by at least 0.5 °C above the lowest value since the fall, or its CO₂ is at least 200 ppm above the lowest value of the last seven days. This SHALL work for windows opened up to 72 hours before.

#### Scenario: Window left open after the last lesson
- **WHEN** the last people leave room `105` at 21:40 with the window open, its CO₂ falls to the room's lowest level and its temperature falls from 22.9 °C to 21.4 °C by 22:10
- **THEN** `105` is listed as "window probably open" with the start of the fall and both temperatures

#### Scenario: Window still open the next morning
- **WHEN** a room was listed at 22:10 and its temperature has fallen or stayed low since then
- **THEN** it is still listed at 06:00 the next morning, with the start of the fall on the evening before

#### Scenario: Room empties with closed windows
- **WHEN** a class leaves a room with closed windows and the temperature falls by 1.2 °C within an hour while the CO₂ is still 400 ppm above the room's lowest level
- **THEN** the room is not listed

#### Scenario: Window closed again
- **WHEN** a listed room has warmed up by 0.5 °C from its lowest temperature
- **THEN** it is no longer listed

#### Scenario: Sensor box restarts
- **WHEN** the box of an empty room restarts, reads 0.8 to 1.2 °C too warm at first and returns to the earlier level within half an hour
- **THEN** the room is not listed

### Requirement: The page says where the window estimate ends
The page SHALL explain in one sentence that the estimate needs an empty room and clearly colder air outside. From 1 May to 30 September it SHALL say in the window group's place that open windows can be missed at this time of year, also when no room is listed.

#### Scenario: Summer evening
- **WHEN** the page is opened on 15 June and no room fulfils the window rule
- **THEN** the page says that open windows can be missed at this time of year

### Requirement: Rooms that are too cold or too warm are listed
A room SHALL be listed as too cold when, on a day from Monday to Friday, its mean temperature between 06:00 and 07:00 local time was below 19 °C and it was in use in the last four days; it SHALL stay listed until 12:00 of that day. A room SHALL be listed as too warm while its mean temperature of the last two hours is above 25 °C. A room SHALL count as in use while its CO₂ is at least 200 ppm above its lowest value of the last seven days. The entry SHALL show the temperature.

#### Scenario: Cold on Monday morning
- **WHEN** a room used on Friday had a mean of 17.8 °C between 06:00 and 07:00 on Monday
- **THEN** it is listed as too cold with 17.8 °C from 07:00 to 12:00

#### Scenario: Aired before the first lesson
- **WHEN** a room had 22.0 °C between 06:00 and 07:00 and falls to 16.2 °C at 08:00 because it is being aired
- **THEN** it is not listed as too cold

#### Scenario: Cold during the holidays
- **WHEN** a room has 16 °C on a Wednesday morning and was last used nine days before
- **THEN** it is not listed as too cold

### Requirement: Rooms that stay warm while empty are listed
A room SHALL be listed as "stayed warm while empty" when its CO₂ has stayed within 50 ppm of its lowest value of the last seven days for at least 48 hours, readings cover at least 80 percent of that time, and its temperature has not been below 21 °C since then. The entry SHALL show since when the room has been empty and its lowest temperature in that time. It SHALL suggest checking the heating times and SHALL NOT claim that the heating is on. The room SHALL leave the list when it is used again or falls below 21 °C.

#### Scenario: Weekend
- **WHEN** a room was last used on Friday at 18:50 and had between 22.6 and 23.4 °C until Sunday at 19:00
- **THEN** it is listed on Sunday at 19:00 with "empty since Friday" and 22.6 °C

#### Scenario: Room cools down
- **WHEN** an empty room falls to 19.5 °C on Saturday
- **THEN** it is not listed

### Requirement: Rooms without current readings are never called fine
A room that sent readings in the last 30 days but in the last 30 minutes not both a CO₂ value and a temperature SHALL be listed under "no statement possible" with the time of its last complete reading, and SHALL NOT be counted as checked. A room that was listed as "window probably open" when its readings stopped SHALL stay in the window group, marked with the time of its last reading.

#### Scenario: Box silent
- **WHEN** the last reading of room `118` is three hours old
- **THEN** `118` is listed under "no statement possible" with the time of that reading

#### Scenario: Only the CO₂ sensor fails
- **WHEN** the box in room `118` has sent temperatures but no CO₂ value for two hours
- **THEN** `118` is listed under "no statement possible" with the time of its last CO₂ value, and is not counted as checked

#### Scenario: Box fails while the window is open
- **WHEN** room `105` is listed as "window probably open" and its box stops sending at 23:00
- **THEN** at 06:00 `105` is still listed among the windows, marked as last measured at 23:00

#### Scenario: Readings cannot be loaded
- **WHEN** the stored readings cannot be loaded
- **THEN** the page says so and shows when it last succeeded, and does not say that nothing was found

### Requirement: Simulated rooms are never an entry
The page SHALL judge only readings taken by a physical device as marked in `platform/data-contract`. When there are rooms with simulated readings only, it SHALL say how many are not judged.

#### Scenario: One measured room
- **WHEN** room `105` is measured and 106 rooms have simulated readings only
- **THEN** the page says that one room was checked and that 106 rooms with simulated values are not judged, and lists none of the 106

### Requirement: The caretaker page needs a login
The page at `/sensors/caretaker/` SHALL be delivered only after a login with a user name and password. When no login has been set up on the server, the page SHALL be refused to everyone. All other addresses under `/sensors/` SHALL stay reachable without login. The page SHALL NOT be linked from the pages that need no login. The password SHALL NOT be in the repository or in any file delivered to browsers.

#### Scenario: Without login
- **WHEN** someone opens `/sensors/caretaker/` without valid login
- **THEN** the page is refused, and `/sensors/` still opens without login

#### Scenario: Login not set up
- **WHEN** the server has no login configured
- **THEN** `/sensors/caretaker/` is refused for every user name and password, and `/sensors/` works as before

### Requirement: Usable on the way through the building
The page SHALL show all entries without horizontal scrolling from a width of 360 CSS pixels up to a desktop screen. It SHALL bring its entries up to date at least every five minutes while it is open, without a reload. It SHALL be available in German and English, German by default, and SHALL NOT express a state by colour alone.

#### Scenario: Phone
- **WHEN** the page is opened on a phone 360 pixels wide with ten entries
- **THEN** every entry can be read and selected by scrolling down only

#### Scenario: Window closed during the round
- **WHEN** the page stays open and a listed room has met the condition to leave the list
- **THEN** the entry disappears within five minutes without a reload
