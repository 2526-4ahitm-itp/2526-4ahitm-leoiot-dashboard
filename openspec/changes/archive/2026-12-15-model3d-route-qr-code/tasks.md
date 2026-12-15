## 1. Multi-stop address

- [x] 1.1 In `src/core/roomAddress.ts`, parse `navigate` into an ordered list of stops (comma-separated, trimmed, empty entries dropped, at most 10 stops of at most 32 characters); `addressAction` returns `{ kind: 'navigate', stops }`
- [x] 1.2 Add `routeAddress(current: URL, stops: readonly string[] | null): URL`: sets `navigate` and removes `room` for a route, removes `navigate` for none, keeps other parameters
- [x] 1.3 Unit tests in `tests/roomAddress.test.ts`: single room (MCP link form), several stops, empty entries, too many stops, `navigate` wins over `room`, building and round-tripping the address

## 2. Address follows the route

- [x] 2.1 `main.ts`/`App.navigateFromAddress` take the stop list and start it through `App.navigate(stops)`, so unknown rooms and gym mixing show the search's messages
- [x] 2.2 On route start and on every way a route ends (clear, Reset View, selecting another room) write `routeAddress(...)` with `history.replaceState`
- [x] 2.3 Tests for the app-level wiring where it can be tested without WebGL (route start/clear → address)

## 3. QR popup

- [x] 3.1 Add `uqr` to the explorer's dependencies (pinned, lockfile updated)
- [x] 3.2 New `src/ui/qrCode.ts`: collapsed ◂ "QR" button, popup with the inline SVG code (≥ 160 CSS px, white quiet zone), scan hint, ▸ at its bottom; `update(url)`; open state kept across routes
- [x] 3.3 Strings in `src/ui/strings.ts` (label, hint, accessible names of ◂ and ▸)
- [x] 3.4 Styles in `src/ui/styles.css`: fixed bottom right, slide-in like the phone route list, no overlap with info panel, route legend and heatmap legend; hidden in the phone `@media` block and in `@media print`
- [x] 3.5 Wire it in `main.ts`/`app.ts`: start address on load, route address on route start, start address on route end; hide on `watchPhone` changes
- [x] 3.6 Unit test that the encoded URL equals `routeAddress(...)` for no route and for a multi-stop route

## 4. Check

- [x] 4.1 `npm ci && npm test && npm run build` in `leoiot-3d/explorer`; `openspec validate model3d-route-qr-code --strict`
- [x] 4.2 Manually at 1366×768 and 1920×1080: popup opens/closes, does not overlap the legends; scan the code with a real phone for no route and for a three-stop route, and confirm the route starts on the phone
- [x] 4.3 Phone layout (`dev/phone-check.js` or DevTools): no QR button; print preview with popup open: no QR code
- [x] 4.4 Document the `navigate=a,b,c` address in `leoiot-3d/README.md`
