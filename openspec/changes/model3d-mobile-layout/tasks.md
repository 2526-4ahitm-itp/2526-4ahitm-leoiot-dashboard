## 1. Breakpoint

- [ ] 1.1 Add `src/ui/phone.ts` with `PHONE_QUERY = '(max-width: 600px), (max-height: 500px)'` and a helper that reports the current state and calls back on `change`. Unit-test the query string against 360 × 740, 740 × 360 and 768 × 1024 with a stubbed `matchMedia`.
- [ ] 1.2 In `styles.css`, replace both `@media (max-width: 600px)` blocks with one block for the same query (CSS cannot import the constant; a comment points to `phone.ts`).
- [ ] 1.3 `App` re-renders when the phone state changes; check that rotating keeps view, heatmap, selection and route.

## 2. Layout without overlaps

- [ ] 2.1 Bottom bar: buttons at least 44 × 44 px in the phone layout; one row in landscape where it fits.
- [ ] 2.2 Publish the bar's height as `--bar-height` (ResizeObserver in `controls.ts`) and place `.floor-steps` above the bar with it.
- [ ] 2.3 Top row: navigation toggle left, info panel to its right without overlap; nav panel below the toggle.
- [ ] 2.4 Hide `.heatmap-legend` in the phone layout.

## 3. Route legend on phones

- [ ] 3.1 In `app.ts`, build the legend from all markers of the route in the phone layout and from the revealed markers otherwise; colours stay those of the full route. Unit-test the selection on a route across three floors.
- [ ] 3.2 Phone CSS: `.route-legend` as a full-width sheet above `.bar`, `max-height` about half the viewport, scrolling inside.
- [ ] 3.3 `RouteLegend`: ▾ at the sheet's top and ▴ shown only when collapsed (≥ 44 px, accessible names in `strings.ts`), `collapsed` state and `onToggle`.
- [ ] 3.4 `App.routeSheetOpen`: true on every new route, toggled by the arrows, kept across rotation; `Navigation` hides the floor steps while it is open in the phone layout.
- [ ] 3.5 Hide "Print route" in the phone layout.
- [ ] 3.6 Phone layout: starting navigation highlights the destination but does not show its info panel; selecting any room, the destination included, ends the route and shows that room's panel.

## 4. Info panel and navigation toggle

- [ ] 4.1 `InfoPanel.minimise()` / `expand()`: one-line bar with the room id and an expand control (≥ 44 px, text in `strings.ts`).
- [ ] 4.2 `Navigation.onOpen`; in the phone layout `App` minimises the panel when navigation opens, the room stays selected.
- [ ] 4.3 Toggle with an icon span (➤) and a text span; text hidden in the phone layout while the panel is expanded, `aria-label` keeps "Navigate to a room".
- [ ] 4.4 Close and expand controls of the panel at least 44 × 44 px in the phone layout.

## 5. Watermark and start camera

- [ ] 5.1 `RoomWatermark` draws nothing in the phone layout and redraws when the phone state changes.
- [ ] 5.2 `Viewer.resetCamera()` uses 75 % of `START_OFFSET` in the phone layout (`PHONE_START_SCALE = 0.75`); start after loading and Reset View both go through it.

## 6. Verification

- [ ] 6.1 Console check script (kept in `leoiot-3d/explorer/dev/`): pairwise overlap of all visible controls, tap size ≥ 44 px, share of the viewport covered by controls, `scrollWidth` vs viewport.
- [ ] 6.2 Run it at 360 × 740 and 740 × 360 with a heatmap, an active route across three floors (sheet open, then collapsed), and separately a selected room's expanded info panel: no overlap, ≤ 50 % covered with the sheet collapsed or the panel expanded, no horizontal scroll, no room number behind the model, start camera at 75 % distance. Also with the navigation panel open over a minimised info panel.
- [ ] 6.3 At 768 × 1024 and 1920 × 1080: the larger-screen layout, unchanged (heatmap scale shown, legend revealed floor by floor, Print shown, watermark shown, start camera unchanged).
- [ ] 6.4 Rotate 360 × 740 → 740 × 360 with everything on: state kept.
- [ ] 6.5 Run the checks of `.github/ci/affected.sh origin/main HEAD` locally (`node`, `image` for `leoiot-3d/explorer`).
- [ ] 6.6 Jonas Leitner tries it locally on a phone-sized viewport and approves.
- [ ] 6.7 Tick the acceptance criteria in issue #207.
