# Proposal

## Why

The room list and the room page answer "should this room be aired?" for the people in it. The facility manager (Schulwart) asks something else: "where in the building do I have to go?" A window left open in an empty room, a room that is cold before the first lesson or a sensor box that stopped sending is only visible today to someone who opens every room and reads its charts, and the school will have about 107 rooms with a box. Facility managers are primary users in `docs/functional-specification.md`, but no view is made for them. Elias Pointinger asked for one on 2026-12-21.

The stored readings of room 105 (21 November to 21 December 2026) show that an open window can be recognised in an empty room: the rule of this change finds 13 events that look like airing, all on school days, and reports nothing overnight or on a weekend. Whether it also recognises a window that is known to be open still has to be tested (task 1.1).

## What Changes

- A new page "Hausdienst" at `/sensors/caretaker/`: one list of the rooms that need a visit or a decision, for the whole building, instead of a value for every room. Rooms where nothing is wrong are only counted.
- Four kinds of entries, in this order:
  - **Window probably open:** the room is empty and its temperature is falling fast; with the time since when, and the temperature before and now.
  - **Too cold / too warm:** colder than 19 °C before the school day, or warmer than 25 °C for two hours.
  - **Stayed warm while empty:** a room unused for at least two days (weekend, holidays) that never cooled below 21 °C, as a hint to check the heating times.
  - **No statement possible:** a room whose box has sent nothing for 30 minutes, with the time of its last reading.
- Only measured rooms are judged. Rooms with simulated values are counted in one line and never appear as an entry, because nobody should walk to a room because of a generated value.
- The page asks for a login. The rest of `/sensors/` stays open to everyone.
- The page works on a phone and on a PC, in German and English.

Not in this change: messages by mail or push, an outdoor temperature, water or mould warnings, a report over weeks, marking entries as done, showing entries in the 3D explorer, anything that controls windows or heating.

## Capabilities

### New Capabilities

- `sensors/caretaker-view`: the page for the facility manager, what it lists, the rules behind each entry, and who may open it.

### Modified Capabilities

None. `sensors/dashboard` keeps all its requirements.

## Impact

- Code in `leoiot-sensors/dashboard/`: a second page, pure rules with tests, two new queries, `nginx/dashboard.conf.template` and its start script (login).
- `leoiot-sensors/compose.yaml`: the dashboard service reads an optional file with the login from outside the checkout. This is a shared file by the repository rules and goes into a pull request of its own.
- vm23: one new file with the user name and the password hash, created by hand. Without it the page refuses everyone and the rest of the dashboard keeps working.
- Docs: `leoiot-sensors/PRODUCT.md` (the page is the one exception to "without login"), `DESIGN.md`, `README.md`.
- No change to the data contract, the collector, the firmware or the platform proxy.
