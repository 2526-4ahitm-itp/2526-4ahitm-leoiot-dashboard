# Proposal

## Why

Issue #207 asks for the 3D explorer to be fully usable on a phone. So far it was designed for desktop, with a single promise that the controls stay reachable at 360 px (`model3d/building-viewer`, "The layout does not break on small screens"). On a phone the controls now cover each other: the floor-step buttons sit on top of the floor buttons, the navigation toggle overlaps the info panel, and the heatmap scale and route legend cover the middle of the model. Landscape phones get the desktop layout, which does not fit in 360 px of height.

## What Changes

- A **phone layout** applies when the viewport is at most 600 px wide or at most 500 px high, so it covers portrait (360 × 740) and landscape (740 × 360) phones but not tablets (768 × 1024). Larger screens keep today's layout unchanged.
- In the phone layout no two controls overlap, the page never scrolls horizontally, every control has a tap target of at least 44 × 44 px, and at least half of the screen shows the building model while a heatmap and a route are active and a room is selected.
- The heatmap colour scale is **not shown** in the phone layout. The room labels already carry each value and the stale marker.
- The route legend becomes a **sheet above the button bar** in the phone layout, listing **the whole route at once**: every floor's turns and stairs, one section per floor in the building's order. It is open when the route starts, with Previous/Next floor hidden. A ▾ arrow at its top collapses it; then only a ▴ arrow remains above the bar, Previous/Next floor appear and the route is followed in the model floor by floor. ▴ opens the sheet again. No "Print route" on phones. Larger screens keep today's legend, revealed floor by floor.
- Starting navigation on a phone highlights the destination but **does not open its info panel** (no room for both). Selecting any room, the destination included, ends the navigation and shows that room's info panel.
- The info panel **minimises to a one-line bar** (room id and an expand control) when the navigation panel is opened in the phone layout; tapping the bar, or selecting another room, expands it again. While the info panel is expanded, the navigation toggle shrinks to an arrow icon (➤) so both fit at the top.
- The floor-step buttons sit above the button bar instead of on it.
- The room id behind the model (watermark) is **not shown** in the phone layout; on a narrow portrait screen it was squeezed into tall, thin glyphs.
- The start camera, and Reset View, are **25 % closer** in the phone layout (same direction and target, 75 % of the distance), so the building appears larger. Floor views keep moving nothing, as today.
- Not in this change: a different layout for tablets, gestures beyond what the camera controls already support, or changes to the route, the heatmap colours or the print sheet.

## Capabilities

### New Capabilities

- `model3d/phone-layout`: when the phone layout applies and how the explorer's controls are arranged and behave in it (overlap, tap size, share of the screen for the model, route legend, info panel, navigation toggle, floor steps, no room-number watermark).

### Modified Capabilities

- `model3d/building-viewer`: "The layout does not break on small screens" is removed; small screens are now specified by `model3d/phone-layout`. "Start view shows the whole building" gets the closer phone start camera.
- `model3d/room-heatmap`: "The shown heatmap's colour scale is explained" no longer applies in the phone layout.

The route legend itself belongs to `model3d/room-navigation`, which is still in the open change `model3d-room-navigation` and not in `openspec/specs/`. Its phone behaviour, and that of the room-number watermark from the same change, is therefore specified in `model3d/phone-layout`, which refers to that legend, instead of editing the open change's delta.

Depends on the sync of `model3d-building-explorer` into `openspec/specs/model3d/` (branch `docs/model3d-sync-building-explorer`), which this change is stacked on.

## Impact

- `leoiot-3d/explorer/src/ui/styles.css`: one phone media query (`(max-width: 600px), (max-height: 500px)`) replacing the two `max-width: 600px` blocks; tap sizes, top row, floor steps above the bar, right-hand column.
- `leoiot-3d/explorer/src/ui/heatmapLegend.ts`, `routeLegend.ts`: the scale hidden in the phone layout; the route legend becomes a sheet with ▾/▴ arrows and hides "Print route" there.
- `leoiot-3d/explorer/src/ui/panel.ts`, `navigation.ts`: minimised panel bar; icon-only toggle while the panel is expanded.
- `leoiot-3d/explorer/src/app.ts`: in the phone layout the route legend is built from all markers of the route, not only the visible floors; panel minimises when navigation opens; starting navigation on a phone does not show the info panel; floor steps hidden while the sheet is open.
- `leoiot-3d/explorer/src/ui/roomWatermark.ts`: draws nothing in the phone layout.
- `leoiot-3d/explorer/src/scene/viewer.ts`: `resetCamera` uses 75 % of `START_OFFSET` in the phone layout.
- `leoiot-3d/explorer/src/ui/strings.ts`: texts for the collapse and expand controls.
- No change to the `platform` data contract, `leoiot-sensors/` or `leoiot-pv/`.
