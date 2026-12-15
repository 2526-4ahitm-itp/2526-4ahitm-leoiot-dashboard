## Why

On a phone, building a tour with several stops is unusable (issue #239). The phone layout puts everything into one row: the list of added stops, the search field and the buttons "Add stop", "Go" and "Clear". At 360 px, after three stops, the field is 22 px wide and 188 px tall, and every stop takes a full-height "Remove" button. Parents are most likely to plan a tour on their phone, more so now that a QR code sends routes there (`model3d-route-qr-code`).

## What Changes

- Phone layout of the search box (spec `model3d/phone-layout`):
  - The first row stays the field with its buttons: field, "+ Stop", "Go", "Clear". "Add stop" gets the short label "+ Stop" on a phone, and its accessible name stays "Add stop". The field always keeps a usable width.
  - The stops added so far go below it as numbered chips (`1 105 ×`, `2 203 ×`, …). The first stop sits at the left of the first chip line, and the chips continue on the next line. Each × removes its stop and is large enough to tap.
  - The box grows with its chips. The info panel and the route list are placed below its real height, which is measured, instead of a fixed 74 px.
- The phone keyboard's action key reads "Go" and starts the route, like Enter does now.
- An added stop can be corrected in place: on a phone by tapping its chip, on larger screens with a new "Edit" button beside it. The field then holds the stop, and "Save" puts it back at the same position. The remove control reads "X" everywhere.
- A tour planned on a phone has at most 5 stops, because a phone screen has no room for more chips. At 5, "+ Stop" and the field are disabled and the field says that "Go" starts the tour. Larger screens keep their current behaviour; the address still carries up to 10 stops.
- Larger screens keep their layout, with the stops numbered, an "Edit" button and "X" to remove.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `model3d/phone-layout`: "The search box is always shown on a phone" covers adding stops: one row for the field and buttons, the added stops as chips below it, and the panel and route list placed below the box's real height.
- `model3d/room-navigation`: adds "An added stop can be corrected" (both layouts).

## Impact

- `leoiot-3d/explorer`:
  - `src/ui/navigation.ts`: chip markup, short label, `enterkeyhint`, stop limit, and measuring the box height as `--below-search` with a `ResizeObserver`, like `--bar-height` in `controls.ts`.
  - `src/ui/strings.ts`, and the phone `@media` block of `src/ui/styles.css`.
  - Tests.
- Builds on the itinerary of `model3d-multi-stop-route`, implemented but not archived yet. This change only modifies `model3d/phone-layout`.
- No change to the address, the MCP server or the platform.
