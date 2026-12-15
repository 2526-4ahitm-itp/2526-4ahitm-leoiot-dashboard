## Context

The explorer reads its address once, after the models load (`src/main.ts` → `addressAction` in `src/core/roomAddress.ts`): `?navigate=<room>` starts a route to one room, `?room=<room>` opens a room. Navigation itself already takes an ordered list of stops (`App.navigate(stops)`, from `model3d-multi-stop-route`), but nothing writes the route back into the address. On a phone the route list is collapsed to ◂ at the right edge and slides in (`src/ui/routeLegend.ts`, spec `model3d/phone-layout`); the QR popup reuses that pattern on larger screens.

## Goals / Non-Goals

**Goals:**
- One address that fully describes an itinerary, used by the QR code, by reload and by copying the address bar.
- A QR popup on larger screens, collapsed by default, that always encodes the current state.

**Non-Goals:**
- Progress within a route (which floor or leg is shown) in the address: a scanned route starts at its beginning.
- Putting `?room=` selection into the address.
- A QR code on the printed route sheet or on a phone.
- Changing the MCP server's links.

## Decisions

### Stops separated by commas in one `navigate` parameter
`?navigate=105,203,E26` rather than repeated `?navigate=105&navigate=203`. Room ids are `[A-Za-z0-9.]` (`platform/data-contract`), so a comma never occurs inside one and needs no encoding; the address stays short (a smaller QR code) and readable. Parsing: split on `,`, trim, drop empty entries, cap the number of stops (e.g. 10) and each id's length (the existing 32). The existing single-room form is the one-stop case, so the MCP links need no change.

### `history.replaceState`, not `pushState`
Starting and clearing routes are frequent; pushing would turn the back button into an undo of routes and break "back leaves the explorer". `replaceState` keeps one history entry. The address is built from `location` (origin + pathname, other query parameters kept), so it works behind the `/3d/` proxy and on localhost without configuration.

### One function builds the address; QR and address bar share it
`routeAddress(base, stops)` in `src/core/roomAddress.ts` returns the absolute URL; the app calls it on route start/end, writes it with `replaceState` and hands it to the QR popup. The QR code is not derived from `location.href` directly, so a later change to the address bar cannot desynchronise them.

### Address-started routes use the itinerary checks of the search
`navigateFromAddress` gets the parsed stop list and goes through `App.navigate(stops)`, so unknown rooms and gym mixing produce exactly the messages of `model3d-multi-stop-route`. On an invalid address the `navigate` parameter is left as it is (the user can see what was wrong); the QR code shows the start address because no route is active.

### QR encoding: `uqr`
Small (MIT, no dependencies, ~80 kB unpacked, tree-shaken much smaller), encodes to an SVG string or a boolean matrix. The popup renders the SVG inline, so it scales sharply and needs no canvas. Alternative `qrcode` is larger and pulls in dependencies for features not needed here. Error correction level M (default), a quiet zone of 4 modules, dark on white regardless of theme, because phone scanners handle inverted codes poorly.

### Popup layout mirrors the phone route list
New `src/ui/qrCode.ts` with the same structure as `RouteLegend`: a collapsed ◂ button (with a "QR" label), a body, a ▸ button at its bottom; `aria-expanded` on the toggle, `aria-label`s from `strings.ts`. Position: `position: fixed; right; bottom`. On larger screens the right edge is used by the info panel (top right) and the route/heatmap legends, so the popup sits at the bottom right below them and the legends' maximum height is reduced by the collapsed button's height where needed. Hidden by the phone `@media` block (`PHONE_QUERY`) and by `@media print`.

## Risks / Trade-offs

- [Reload now restarts the route] → intended (spec "Reloading keeps the route"); clearing the route clears it from the address.
- [Bottom-right space collides with the route legend on short laptop screens] → the legend's `max-height` accounts for the QR button; checked at 1366×768 and 1280×720.
- [Long itineraries make a dense QR code] → stops are capped; 10 short ids stay far below the size where scanning gets unreliable.
- [The QR code on localhost or a dev host points there] → accepted; production is opened via vm23, so its codes point to vm23.
- [`model3d-multi-stop-route` is not archived yet] → this change only modifies "Navigation can be started from the address", which that change does not touch; archive order does not matter.
