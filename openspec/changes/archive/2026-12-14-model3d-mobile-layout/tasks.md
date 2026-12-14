## 1. Breakpoint

- [x] 1.1 Add `src/ui/phone.ts` with `PHONE_QUERY = '(max-width: 600px), (max-height: 500px)'` and a helper that reports the current state and calls back on `change`. Unit-test the query string against 360 × 740, 740 × 360 and 768 × 1024 with a stubbed `matchMedia`.
- [x] 1.2 In `styles.css`, replace the `@media (max-width: 600px)` blocks (three) with one block for the same query (CSS cannot import the constant; a comment points to `phone.ts`).
- [x] 1.3 `App` re-renders when the phone state changes; check that rotating keeps view, heatmap, selection and route.

## 2. Layout without overlaps

- [x] 2.1 Buttons at least 44 × 44 px in the phone layout.
- [x] 2.2 Publish the bar's height as `--bar-height` (ResizeObserver in `controls.ts`).
- [x] 2.3 Button row at the bottom: floor field, Reset View, Temperature, CO2 (CSS `order`); view buttons hidden; the floor field opens a modal `<dialog>` listing Gym, Floor 2, Floor 1, Ground floor, Basement from top to bottom (backdrop tap and Escape close it).
- [x] 2.4 Search box always open at the top (toggle hidden; field, Go, Clear in one row; suggestions and error over what is below). At most 420 px wide.
- [x] 2.5 Info panel below the search box, "Navigate here" in its title row, clear of the button bar.
- [x] 2.6 Previous/Next floor centred above the button bar.
- [x] 2.7 Hide `.heatmap-legend` in the phone layout.

## 3. Route legend on phones

- [x] 3.1 In `app.ts`, build the legend from all markers of the route in the phone layout and from the revealed markers otherwise; colours stay those of the full route. Unit-test the selection on a route across three floors.
- [x] 3.2 Phone CSS: `.route-legend` at the right edge directly above the floor steps, sliding in from the right when opened, sections scrolling inside, clear of the search box.
- [x] 3.3 `RouteLegend`: ▸ at its bottom and ◂ shown only when collapsed (≥ 44 px, accessible names in `strings.ts`), `collapsed` state and `onToggle`.
- [x] 3.4 `App.routeSheetOpen`: false on every new route, toggled by the arrows, kept across rotation; Previous/Next floor shown independent of it.
- [x] 3.5 Hide "Print route" in the phone layout.
- [x] 3.6 Phone layout: starting navigation highlights the destination but does not show its info panel; selecting any room, the destination included, ends the route and shows that room's panel.

## 4. Remove the first version's panel minimising

- [x] 4.1 Remove `InfoPanel.minimise()`/`expand()`, `Navigation.onOpen`/`close()` and the ➤ icon span with their CSS and strings; the toggle is as before outside the phone layout.

## 5. Watermark and start camera

- [x] 5.1 `RoomWatermark` draws nothing in the phone layout and redraws when the phone state changes.
- [x] 5.2 `Viewer.resetCamera()` uses 75 % of `START_OFFSET` in the phone layout (`PHONE_START_SCALE = 0.75`); start after loading and Reset View both go through it.

## 5b. Animation and hover (2026-12-14)

- [x] 5.3 `Viewer.show(root, level)`: on every screen size (phones only at first), without reduced motion and not for the gym, the higher model's floors above the lower view (by node group or room floor; shared materials copied) float away going down and float in going up, 500 ms; restored afterwards; a new change or a snapshot ends it at once.
- [x] 5.3b Going up, the route on the arriving floors (its growing part, markers) waits until they have landed; `showRoute` with unchanged points no longer rebuilds the route, so a re-render for new readings does not cut that short.
- [x] 5.5 "Clear" deselects the route's destination (`App.clearRoute`), on every screen size.
- [x] 5.6 Start of the route: red dot (`START_COLOUR`, radius 0.9, three times a marker) via `setRouteMarkers`, first legend entry "Start (entrance)" in its floor's section; palette red replaced by `#a29bfe`; test that no marker uses the start's red.
- [x] 5.7 Printed route bottom-up (`routePrint.ts`): arrival first, floors reversed, start last; each floor's steps in a reversed `<ol>` counting down.
- [x] 5.8 Next floor brighter (`rgba(98, 236, 152, 0.95)`), darker hover (`#27ae60`) on pointer devices only.
- [x] 5.4 Hover rules only under `@media (hover: hover)`; a pressed button keeps a (lighter) green on hover.

## 6. Verification

- [x] 6.1 Console check script (kept in `leoiot-3d/explorer/dev/`): pairwise overlap of all visible controls, tap size ≥ 44 px, share of the viewport covered by controls, `scrollWidth` vs viewport.
- [x] 6.2 Run it at 360 × 740 and 740 × 360 with a heatmap, an active route across three floors (list collapsed, then open), and separately a selected room's info panel: no overlap, ≤ 50 % covered with the list collapsed or the panel shown, no horizontal scroll, no room number behind the model, start camera at 75 % distance.
- [x] 6.3 At 768 × 1024 and 1920 × 1080: the larger-screen layout, unchanged (heatmap scale shown, legend revealed floor by floor, Print shown, watermark shown, start camera unchanged; floor change animated as on phones).
- [x] 6.4 Rotate 360 × 740 → 740 × 360 with everything on: state kept.
- [x] 6.5 Run the checks of `.github/ci/affected.sh origin/main HEAD` locally (`node`, `image` for `leoiot-3d/explorer`).
- [x] 6.6 Jonas Leitner tries it locally on a phone-sized viewport and approves. Done 2026-12-14: tried locally, asked to merge (#219).
- [x] 6.7 Tick the acceptance criteria in issue #207. Done 2026-12-14 by Jonas Leitner.
