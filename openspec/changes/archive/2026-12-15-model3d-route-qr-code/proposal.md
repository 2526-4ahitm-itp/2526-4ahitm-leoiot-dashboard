## Why

Parents planning a visit look up the way to a room on a laptop, but walk it with their phone (issue #238). Today they have to retype every room on the phone, and a route with several stops cannot be passed on at all: the explorer's address only holds one `navigate` room and does not follow the route on screen.

## What Changes

- The address can carry a whole itinerary: `/3d/?navigate=105,203,E26` starts the route over those stops in that order. `/3d/?navigate=105` (the form the MCP server's links use) keeps working unchanged.
- The address follows the active route: starting a route writes its stops into `navigate`, clearing it removes `navigate`, without adding browser history entries. Reloading or copying the address therefore reproduces the route.
- New: a QR code on larger screens. A small button at the bottom right opens it as a popup, the same way the route list opens on a phone (◂ to open, ▸ to close). Without a route the code leads to the explorer's start view; with a route it leads to the explorer with that route started.
- The QR code is not offered in the phone layout.

## Capabilities

### New Capabilities
- `model3d/route-qr-code`: the QR code popup on larger screens, what address it encodes and when it changes.

### Modified Capabilities
- `model3d/room-navigation`: "Navigation can be started from the address" accepts several stops, and a new requirement keeps the address in step with the active route.

## Impact

- `leoiot-3d/explorer`: `src/core/roomAddress.ts` (parse and build the multi-stop address), `src/app.ts` and `src/main.ts` (start from the address, update it on start and clear), a new `src/ui/qrCode.ts` with styles in `src/ui/styles.css`, strings in `src/ui/strings.ts`, tests.
- New runtime dependency of the explorer: a small QR encoder without dependencies of its own that outputs SVG (`uqr`, MIT).
- `leoiot-3d/mcp`: no change; its single-room links stay valid.
- Builds on the multi-stop itinerary of `model3d-multi-stop-route` (implemented; its spec not archived yet). This change does not touch the requirements that change modifies.
- No platform or data contract change: the address belongs to the 3D explorer alone.
