# Proposal

## Why

Issue #207 asks for the 3D explorer to be fully usable on a phone. So far it was designed for desktop, with a single promise that the controls stay reachable at 360 px (`model3d/building-viewer`, "The layout does not break on small screens"). On a phone the controls now cover each other: the floor-step buttons sit on top of the floor buttons, the navigation toggle overlaps the info panel, and the heatmap scale and route legend cover the middle of the model. Landscape phones get the desktop layout, which does not fit in 360 px of height.

## What Changes

- A **phone layout** applies when the viewport is at most 600 px wide or at most 500 px high, so it covers portrait (360 × 740) and landscape (740 × 360) phones but not tablets (768 × 1024). Larger screens keep today's layout unchanged.
- In the phone layout no two controls overlap, the page never scrolls horizontally, every control has a tap target of at least 44 × 44 px, and at least half of the screen shows the building model while a heatmap and a route are active and a room is selected.
- The heatmap colour scale is **not shown** in the phone layout. The room labels already carry each value and the stale marker.
- The buttons form **one row at the bottom** in the phone layout: a **floor field**, Reset View, Temperature and CO2. The floor field names the shown floor and opens a **popup** over the screen to choose Gym, Floor 2, Floor 1, Ground floor or Basement (listed top to bottom, the basement at the bottom).
- The **search box is always open** at the top in the phone layout (field, Go, Clear in one row); there is no "Navigate to a room" button there. The info panel sits below it.
- The route legend becomes a **collapsible list at the right edge, above Previous/Next floor** in the phone layout, listing **the whole route at once**: every floor's turns and stairs, one section per floor in the building's order. It is **collapsed when the route starts** (the green route line in the model comes first); ◂ slides it in from the right, ▸ at its bottom collapses it. Previous/Next floor stay shown either way. No "Print route" on phones. Larger screens keep today's legend, revealed floor by floor.
- Starting navigation on a phone highlights the destination but **does not open its info panel** (no room for both). Selecting any room, the destination included, ends the navigation and shows that room's info panel.
- The floor-step buttons sit above the button row instead of on it.
- The room id behind the model (watermark) is **not shown** in the phone layout; on a narrow portrait screen it was squeezed into tall, thin glyphs.
- The start camera, and Reset View, are **25 % closer** in the phone layout (same direction and target, 75 % of the distance), so the building appears larger. Floor views keep moving nothing, as today.
- Changing floors is **animated** on every screen size (about 0.5 s): only the floors above the lower view move, each with its slab; they float away upwards when a lower floor is chosen and float in from above when a higher one is chosen, the route on them drawn once they have landed. Not for the gym, not with reduced motion. (First built for phones only; extended to larger screens on 2026-12-14.)
- Hover on a pressed (green) button no longer turns it dark, and hover colours apply only to devices with a real pointer, so a tapped button on a phone keeps the desktop colours.
- **Clear** ends the route and also deselects its destination, on every screen size (`model3d/room-navigation`): before, the room stayed highlighted, and on a phone its info panel appeared.
- The route's **start** is marked with a big red dot (three times a marker's size), listed first in the legend as "Start (entrance)"; the red is removed from the turn/stairs marker palette (lavender instead).
- The **printed route reads from the bottom up**: arrival at the top, floors in reverse walking order, the entrance at the very bottom, steps numbered upwards.
- **Next floor** is brighter (nearly solid light green) so it looks clickable; on desktop it gets darker under the pointer. Previous floor is unchanged.
- Not in this change: a different layout for tablets, gestures beyond what the camera controls already support, or changes to the route itself or the heatmap colours.

## Capabilities

### New Capabilities

- `model3d/phone-layout`: when the phone layout applies and how the explorer's controls are arranged and behave in it (overlap, tap size, share of the screen for the model, button row and floor popup, search box, route legend, info panel, floor steps, no room-number watermark).

### Modified Capabilities

- `model3d/building-viewer`: new requirement "Changing floors is animated". "The layout does not break on small screens" is removed; small screens are now specified by `model3d/phone-layout`. "Start view shows the whole building" gets the closer phone start camera.
- `model3d/room-navigation`: "Visible controls to start and clear navigation": Clear also deselects the destination. New requirement "The route's start is marked". "The active route can be printed": read from the bottom up.
- `model3d/room-heatmap`: "The shown heatmap's colour scale is explained" no longer applies in the phone layout.

The route legend itself belongs to `model3d/room-navigation`, which is still in the open change `model3d-room-navigation` and not in `openspec/specs/`. Its phone behaviour, and that of the room-number watermark from the same change, is therefore specified in `model3d/phone-layout`, which refers to that legend, instead of editing the open change's delta.

Depends on the sync of `model3d-building-explorer` into `openspec/specs/model3d/` (branch `docs/model3d-sync-building-explorer`), which this change is stacked on.

## Impact

- `leoiot-3d/explorer/src/ui/styles.css`: one phone media query (`(max-width: 600px), (max-height: 500px)`) replacing the two `max-width: 600px` blocks; tap sizes, top row, floor steps above the bar, right-hand column.
- `leoiot-3d/explorer/src/ui/heatmapLegend.ts`, `routeLegend.ts`: the scale hidden in the phone layout; the route legend becomes a collapsible list with ◂/▸ arrows and hides "Print route" there.
- `leoiot-3d/explorer/src/app.ts`: in the phone layout the route legend is built from all markers of the route, not only the visible floors; the list starts collapsed; starting navigation on a phone does not show the info panel.
- `leoiot-3d/explorer/src/ui/roomWatermark.ts`: draws nothing in the phone layout.
- `leoiot-3d/explorer/src/scene/viewer.ts`: `resetCamera` uses 75 % of `START_OFFSET` in the phone layout.
- `leoiot-3d/explorer/src/ui/strings.ts`: texts for the collapse and expand controls.
- No change to the `platform` data contract, `leoiot-sensors/` or `leoiot-pv/`.
