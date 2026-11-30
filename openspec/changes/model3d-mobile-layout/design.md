## Context

The explorer (`leoiot-3d/explorer`) puts its controls into fixed-position overlays above the 3D canvas, assembled in `src/main.ts`:

- `.nav` top-left: the "Navigate to a room" toggle, the search panel, and the `.floor-steps` (Previous/Next floor) fixed bottom-centre.
- `.panel` top-right: the info panel, `min(300px, 100vw - 32px)` wide.
- `.bar` left, vertically centred: heatmap buttons, Reset View, Gym, the floor buttons.
- `.side-right` right, vertically centred: heatmap legend above route legend.

Two `@media (max-width: 600px)` blocks in `src/ui/styles.css` move `.bar` to a wrapping bar at the bottom and shrink paddings. Measured from the CSS at 360 × 740: the floor steps (bottom 12 px) sit inside the bar (bottom 8 px, about 84 px high); the toggle (left 8 px, about 150 px wide) and the panel (from x ≈ 52 px) overlap; the right-hand column (about 150 × 230 px for the scale alone) covers the middle of the model. At 740 × 360 none of the phone rules apply.

The route legend is built in `App.render` from `visibleRouteMarkers()`, the markers of the floors shown so far; marker colours are assigned from the full route, so they stay stable.

Decisions for issue #207, made by Jonas Leitner (assignee) on 2026-11-30: phone = width ≤ 600 px or height ≤ 500 px; heatmap scale hidden on phones; route legend lists the whole route on phones, opens with the route and can be collapsed; Print hidden on phones; info panel minimises when navigation opens; tap targets ≥ 44 px; the model keeps ≥ 50 % of the screen.

## Goals / Non-Goals

**Goals:**
- Meet `model3d/phone-layout` at 360 × 740 and 740 × 360 with the same code path.
- Keep the larger-screen layout pixel-identical.

**Non-Goals:**
- A tablet layout, a bottom sheet, swipe gestures.
- Any change to the route, markers, heatmap colours or the print sheet.

## Decisions

### D1. One breakpoint, in CSS and in JS from the same query

`PHONE_QUERY = '(max-width: 600px), (max-height: 500px)'` lives in one module (`src/ui/phone.ts`). CSS uses the same query in one `@media` block that replaces both `max-width: 600px` blocks. JS uses `matchMedia(PHONE_QUERY)` and its `change` event where behaviour, not only styling, differs (route legend content, panel minimising). `App` re-renders on `change`, so rotating keeps the view, heatmap, selection and route (they live in `App`'s state, not in the DOM).

Alternative: a CSS-only solution. Rejected: the route legend's content (all markers vs revealed markers) is decided in `App`.

### D2. Phone layout grid

```
portrait, room selected         portrait, route (sheet collapsed)   landscape, room selected
┌────────────────────────┐      ┌────────────────────────┐          ┌──────────────────────────────────────┐
│[➤] ┌─────────────────┐ │      │[Navigate to a room]    │          │[➤]                ┌────────────────┐ │
│    │ 105           × │ │      │                        │          │                   │ 105          × │ │
│    │ CO₂ …  Temp …   │ │      │     model + route      │          │  model            │ CO₂ … Temp …   │ │
│    └─────────────────┘ │      │                        │          │                   └────────────────┘ │
│        model           │      │  [Prev ↓]   [Next ↑]   │          │[Temp][CO2][Reset][Gym][U][E][1][2]   │
│                        │      │           ▴            │          └──────────────────────────────────────┘
│ [Temp][CO2][Reset][Gym]│      │ [Temp][CO2][Reset][Gym]│
│ [U][E][1][2]           │      │ [U][E][1][2]           │
└────────────────────────┘      └────────────────────────┘
```

- `.bar` stays a bottom bar (one row in landscape, two in portrait), buttons ≥ 44 px high, short floor labels are not introduced (texts unchanged).
- `.floor-steps` are positioned above `.bar`. The bar's height is not fixed, so it is published as a CSS custom property `--bar-height` from a `ResizeObserver` on `.bar` and the floor steps use `bottom: calc(var(--bar-height) + 8px)`.
- Top row: the toggle (icon-only while the panel is expanded, D4) left, the panel to its right with `left` set past the toggle, so they never overlap.
- The route legend leaves `.side-right` in the phone layout and becomes a sheet directly above `.bar` (D3); `.side-right` holds nothing else there, since the scale is hidden.

### D3. Route legend on phones

`App` builds the legend from `phone ? allRouteMarkers() : visibleRouteMarkers()`; both share the colour assignment from the full route, and grouping stays `routeLegendSections`. In the phone layout CSS turns `.route-legend` into a sheet fixed above `.bar` (`bottom: var(--bar-height)`, full width, `max-height` about half the viewport, scrolling inside). `RouteLegend` gets a ▾ button at its top and a ▴ button shown only when collapsed (both ≥ 44 px, texts in `strings.ts` as accessible names), and a `collapsed` state with `onToggle`. `App` keeps `routeSheetOpen`, sets it to true on every new route, and passes it to `Navigation` so the floor steps are hidden while the sheet is open in the phone layout. The state lives in `App`, so it survives rotation. Print hidden by CSS in the phone layout.

```
open                                collapsed
├────────── ▾ ──────────┤           │ [Prev ↓]  [Next ↑]    │
│ FLOOR 2               │           │          ▴            │
│ ● ↱ Right             │           ├───────────────────────┤
│ FLOOR 1 …             │           │ [bar]                 │
├───────────────────────┤
│ [bar]                 │
```

Alternative: show all floors also in the 3D view on phones. Not asked for: the list should be complete, the view stays floor by floor.

### D4. Info panel minimised bar and icon toggle

`InfoPanel` gets `minimise()`/`expand()`: minimised it shows only the title row with an expand button. `Navigation` emits `onOpen`; on phones `App` minimises the panel when navigation opens. Selecting another room expands the panel again. The toggle gets an icon span (➤) and a text span; CSS hides the text span on phones while `.app-panel-expanded` is set on `#app`, and the button keeps `aria-label` = "Navigate to a room".

Starting navigation (`App.go`) still selects the destination (highlight, watermark logic unchanged), but in the phone layout `render` does not show the info panel while the selected room is the active route's destination. Selecting another room already ends the route (model3d-explorer-polish); its panel is then shown as usual. On a phone, selecting the destination itself also ends the route (on larger screens it keeps it), so the panel never has to share the screen with the sheet.

### D5. Watermark off on phones

`RoomWatermark` keeps its room but draws nothing while the phone query matches, and redraws on its `change` event (it already redraws on resize). Hiding it with CSS alone would also work, but the canvas would still be measured and drawn for nothing.

### D6. Closer start camera on phones

`Viewer.resetCamera()` uses `START_OFFSET × 0.75` (`PHONE_START_SCALE`) while the phone query matches, otherwise `START_OFFSET`. Only the start after loading and Reset View use it; rotating the phone does not move the camera (decided for #207). In portrait the building may reach past the screen's sides at this distance; that is accepted, the user can zoom out.

### D7. Verification

The phone requirements are layout rules a unit test can't see. Tasks verify them by hand in the browser at 360 × 740, 740 × 360 and 768 × 1024 (devtools device mode), plus a small script run in the console that checks overlaps (`getBoundingClientRect` of every control pairwise), the 44 px minimum and the covered share of the viewport. The breakpoint query itself and the "all markers vs revealed markers" choice are unit-tested.

## Risks / Trade-offs

- [Two-row bottom bar plus floor steps take about 150 px in portrait] → still well inside the 50 % rule; checked in task 5.
- [Landscape height 360 px leaves little room between panel and bottom bar for the route legend] → the legend scrolls inside itself; it starts open, the user collapses it to see the model.
- [Hiding the scale on phones loses the meaning of a colour] → the value labels show every number and the stale marker; decided for #207.
- [Older phones without `ResizeObserver`] → every browser the explorer already needs for WebGL2 has it.

## Migration Plan

Frontend only; ships with the next promotion to `release`. Rollback: revert the merge.

## Open Questions

None. Decided for #207 on 2026-11-30.
- At 75 % distance in portrait 360 × 740 the building's sides may be cut off; to be looked at in task 5, the factor can be changed then.
