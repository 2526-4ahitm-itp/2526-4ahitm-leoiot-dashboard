## Context

The explorer (`leoiot-3d/explorer`) puts its controls into fixed-position overlays above the 3D canvas, assembled in `src/main.ts`:

- `.nav` top-left: the "Navigate to a room" toggle, the search panel, and the `.floor-steps` (Previous/Next floor) fixed bottom-centre.
- `.panel` top-right: the info panel, `min(300px, 100vw - 32px)` wide.
- `.bar` left, vertically centred: heatmap buttons, Reset View, Gym, the floor buttons.
- `.side-right` right, vertically centred: heatmap legend above route legend.

Three `@media (max-width: 600px)` blocks in `src/ui/styles.css` move `.bar` to a wrapping bar at the bottom and shrink paddings. Measured from the CSS at 360 × 740: the floor steps (bottom 12 px) sit inside the bar (bottom 8 px, about 84 px high); the toggle (left 8 px, about 150 px wide) and the panel (from x ≈ 52 px) overlap; the right-hand column (about 150 × 230 px for the scale alone) covers the middle of the model. At 740 × 360 none of the phone rules apply.

The route legend is built in `App.render` from `visibleRouteMarkers()`, the markers of the floors shown so far; marker colours are assigned from the full route, so they stay stable.

Decisions for issue #207, made by Jonas Leitner (assignee) on 2026-11-30: phone = width ≤ 600 px or height ≤ 500 px; heatmap scale hidden on phones; route legend lists the whole route on phones, collapsed when the route starts and opened on demand; Print hidden on phones; buttons as one row at the bottom with the floors in a popup; search box always open; tap targets ≥ 44 px; the model keeps ≥ 50 % of the screen.

## Goals / Non-Goals

**Goals:**
- Meet `model3d/phone-layout` at 360 × 740 and 740 × 360 with the same code path.
- Keep the larger-screen layout pixel-identical.

**Non-Goals:**
- A tablet layout, swipe gestures.
- Any change to the route, markers, heatmap colours or the print sheet.

## Decisions

### D1. One breakpoint, in CSS and in JS from the same query

`PHONE_QUERY = '(max-width: 600px), (max-height: 500px)'` lives in one module (`src/ui/phone.ts`). CSS uses the same query in one `@media` block that replaces the `max-width: 600px` blocks. JS uses `matchMedia(PHONE_QUERY)` and its `change` event where behaviour, not only styling, differs (route legend content, info panel during a route). `App` re-renders on `change`, so rotating keeps the view, heatmap, selection and route (they live in `App`'s state, not in the DOM).

Alternative: a CSS-only solution. Rejected: the route legend's content (all markers vs revealed markers) is decided in `App`.

### D2. Phone layout grid

Revised twice on 2026-11-30/12-01 after Jonas Leitner tried it: search box always open, route list collapsed at the start, and the buttons as one row at the bottom with the floors in a popup.

```
portrait, room selected         portrait, route (list collapsed)    landscape, route (list open)
┌────────────────────────┐      ┌────────────────────────┐          ┌──────────────────────────────────────┐
│[search……… ][Go][Clear] │      │[search……… ][Go][Clear] │          │[search…………………][Go][Clear]            │
│ ┌─────────────────────┐│      │                     ◂  │          │                   ┌────────────────┐ │
│ │105 [Navigate here] ×││      │                        │          │                   │FLOOR 2 …       │ │
│ │CO₂ …  Temp …        ││      │     model + route      │          │   model           └────────────────┘ │
│ └─────────────────────┘│      │                        │          │        [Previous ↓] [Next ↑]         │
│        model           │      │  [Previous ↓] [Next ↑] │          │  [Floor 1 ▾][Reset][Temperature][CO2]│
│[Fl ▾][Reset][Temp][CO2]│      │[Fl ▾][Reset][Temp][CO2]│          └──────────────────────────────────────┘
└────────────────────────┘      └────────────────────────┘

floor popup (modal <dialog>, backdrop over the screen)
┌──────────────────┐
│ Choose a floor   │
│ [ Gym          ] │
│ [ Floor 2      ] │
│ [ Floor 1      ] │
│ [ Ground floor ] │
│ [ Basement     ] │
└──────────────────┘
```

- `.bar` is one row at the bottom, centred, from left to right: floor field, Reset View, Temperature, CO2 (CSS `order`, so the DOM and the larger layout stay as they are). The view buttons of the larger layout (`.bar-views`) are hidden; the floor field (`.bar-floor-field`, hidden outside the phone layout) names the shown view ("Floors" for the whole building) and opens a modal `<dialog>` with Gym, Floor 2, Floor 1, Ground floor, Basement from top to bottom (the basement at the bottom, as in the building). `showModal()` gives the backdrop, Escape and focus handling; a click on the dialog element itself (its backdrop) closes it. Paddings are tight enough that the longest name ("Ground floor ▾") keeps one row at 360 px (measured 337 px of 344 px). Buttons ≥ 44 px, popup choices 48 px.
- The bar's height is published from a `ResizeObserver` on `.bar` as `--bar-height`.
- Search box at the top: `.nav-panel` is always shown (the `hidden` attribute is overridden by CSS), the toggle hidden; field, Go and Clear in one row of 44 px, at most 420 px wide. Suggestions and the error message lie over what is below (absolutely positioned) while shown, so the box has a fixed height and what is below can be placed by it.
- Info panel below the search box, right-aligned, width `min(300px, 100vw - 16px)`; "Navigate here" moves into its title row to save height. Its `max-height` keeps it clear of the bar; it scrolls inside if needed.
- Previous/Next floor centred directly above the bar.
- `.side-right` holds nothing in the phone layout (`display: contents`): the scale is hidden and the route legend is placed on its own (D3).

### D3. Route legend on phones

`App` builds the legend from `legendMarkers(route, view, phone)` (`src/nav/legend.ts`): all markers in the phone layout, the revealed ones otherwise, both with the colours of the full route; grouping stays `routeLegendSections`. In the phone layout CSS places `.route-legend` at the right edge directly above the floor steps (`bottom: var(--bar-height) + 68px`), same width as the info panel, slid in from the right by a 250 ms keyframe animation when opened (none with reduced motion); its sections scroll inside it, its `max-height` keeps it below the search box. Revised 2026-12-14 after Jonas Leitner tried it: the arrows were ▾/▴ at the top right. `RouteLegend` has a ▸ button at its bottom (collapse, CSS `order`) and a ◂ button shown only when collapsed (expand), both ≥ 44 px with accessible names from `strings.ts`, a `collapsed` flag and `onToggle`. `App.routeSheetOpen` is false on every new route, so the route is seen first; it lives in `App` and survives rotation. Previous/Next floor are shown independent of it. Print hidden by CSS.

```
collapsed                 open (slid in from the right)
│   model + route     │   │       ┌───────────┐ │
│                     │   │ model │ FLOOR 2   │ │
│                 ◂   │   │       │ ● ↱ Right │ │
│ [Previous][Next]    │   │       └─────▸─────┘ │
│ [Fl ▾][Reset]…      │   │ [Previous][Next]    │
```

### D4. Info panel and destination on phones

Starting navigation (`App.go`) still selects the destination (highlight, watermark logic unchanged), but in the phone layout `render` does not show the info panel while the selected room is the active route's destination. Selecting another room already ends the route (model3d-explorer-polish); its panel is then shown as usual. On a phone, selecting the destination itself also ends the route (on larger screens it keeps it), so the panel never has to share its place with the route list.

The first version minimised the info panel when the navigation panel opened and shrank the toggle to ➤; with the search box always open both are gone.

### D5. Watermark off on phones

`RoomWatermark` keeps its room but draws nothing while the phone query matches, and redraws on its `change` event (it already redraws on resize). Hiding it with CSS alone would also work, but the canvas would still be measured and drawn for nothing.

### D6. Closer start camera on phones

`Viewer.resetCamera()` uses `START_OFFSET × 0.75` (`PHONE_START_SCALE`) while the phone query matches, otherwise `START_OFFSET`. Only the start after loading and Reset View use it; rotating the phone does not move the camera (decided for #207). In portrait the building may reach past the screen's sides at this distance; that is accepted, the user can zoom out.

### D7. Verification

The phone requirements are layout rules a unit test can't see. Tasks verify them by hand in the browser at 360 × 740, 740 × 360 and 768 × 1024 (devtools device mode), plus a small script run in the console that checks overlaps (`getBoundingClientRect` of every control pairwise), the 44 px minimum and the covered share of the viewport. The breakpoint query itself and the "all markers vs revealed markers" choice are unit-tested.

### D8. Floor change animation

`App` passes each view's level to `Viewer.show(root, level)`: basement 0, ground floor 1, Floor 1 2, Floor 2 3, whole building 4, gym `null`. Between two levels, on every screen size (phones only until 2026-12-14) and without reduced motion, the higher of the two models is the *mover*, and only its floors above the lower view move. Each mesh's floor comes from its node group in the model files (`basement`/`cellar` 0, `ground_floor` 1, `first_floor` 2, `second_floor` 3, `ceiling_floor` 4, the roof) or, for a room node outside a group, from its room id's floor. A floor group holds that floor's slab and walls (`second_floor` 5.90–9.30, measured 2026-12-14), so a floor moves with its own slab and room parts. The mover's other meshes are hidden meanwhile, since the model that stays shows them:

- going down, the new lower model is shown at once and the old model's upper floors rise by 60 units and fade out, eased in (`t²`: they linger, then speed away);
- going up, the old lower model stays as the base and the new model's upper floors come down from 60 units above and fade in, eased out (they arrive fast and settle); then the base is removed.

Glass, metal and walls share one material across all models (`scene/materials.ts`), so the mover's meshes get copies of them for the fade, put back and disposed afterwards; room parts have their own materials and are faded directly. After 500 ms position, visibility and materials are restored, since the models are reused. A new view change, or a print snapshot, ends a running animation at once. Picking only ever hits the current model. Revised twice on 2026-12-14 after Jonas Leitner tried it: first the whole previous model floated away, also for the gym; then a clipping plane at the lower model's top left the upper floor's slab (below that line) behind and, through the shared materials, faded every model.

### D9. Hover

`.button:hover` (white tint) out-ranked `.button[aria-pressed='true']` (green), so a pressed button turned dark under the pointer, and on touch screens `:hover` stays after a tap. All hover rules now sit in `@media (hover: hover)`, and a pressed button gets a lighter green on hover.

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
