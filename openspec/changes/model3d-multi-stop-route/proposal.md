# Proposal

## Why

Navigation currently draws a route to exactly one destination room. Several real uses need to visit a sequence of rooms in one trip — a teacher walking a class past three labs, a technician checking a round of sensor boxes, a visitor with several stops before an office — and today that means restarting navigation from scratch after reaching each room, losing the printed sheet's single continuous route. Letting a user plan one route through several rooms, in the order they chose, covers that case directly.

## What Changes

- The navigation search gains an ordered list of stops instead of a single destination: a user adds one or more rooms, in the order they want to visit them, then starts the route.
- The computed route chains a leg per consecutive pair of stops (building entrance → stop 1 → stop 2 → … → last stop), each leg following the same corridor/stair pathfinding and gym walk the single-destination route already uses.
- Each intermediate stop gets its own visible arrival marker along the route (distinct from the existing turn/stairs markers) and its own legend entry, so a multi-stop route reads as one continuous path with clear checkpoints.
- "Selecting another room ends navigation" now ends the route only when the room isn't one of the itinerary's stops; selecting any stop keeps the route active, matching today's behaviour for the single destination.
- The printed route lists every stop's arrival as its own milestone within the walked order, instead of only the final arrival.
- **Non-goals for this change**: reordering stops after adding them (remove and re-add instead), and mixing a gym room with a room on `U`/`E`/`1`/`2` in the same itinerary — the gym's waypoint graph has no modelled connection to the rest of the building at all (checked `src/nav/legacyData.ts`/`route.ts`: `GYM_ENTRANCE` and the gym's intersections never appear in `CORRIDOR_ADJACENCY`/`STAIR_ADJACENCY`), so today's single-destination system already only reaches the gym by starting there; this change does not add that connection. Several stops entirely within the gym are fine.

## Capabilities

### New Capabilities
(none — this extends the existing navigation capability, not a new one)

### Modified Capabilities
- `model3d/room-navigation`: a route is now planned over an ordered list of stops instead of a single destination — requirements covering where a route starts/ends, what counts as "the destination" for selection and the printed sheet, and how markers/legend/print represent the route all change to describe a multi-stop route instead of a single-leg one.

## Impact

- `leoiot-3d/explorer/src/nav/route.ts`: `routeTo(room)` becomes a multi-stop router that chains a leg per consecutive pair of stops; the main-floor leg builder needs to start a leg from an arbitrary door point (the previous stop), not only the fixed building-entrance waypoint it starts every route from today.
- `leoiot-3d/explorer/src/nav/markers.ts`: a new "stop" marker kind, alongside today's turn/stairs markers.
- `leoiot-3d/explorer/src/app.ts`: `destination: string | null` becomes an ordered list of stops; every place that currently treats "the destination" as one room (selection, the search box, the watermark, the printed sheet) is updated to treat it as the list's last stop plus its own stop markers.
- `leoiot-3d/explorer/src/ui/navigation.ts`: the search panel gains add/remove controls for an ordered stop list, in place of the single input + Go button.
- `leoiot-3d/explorer/src/ui/routePrint.ts`, `routeLegend.ts`: each stop's arrival becomes its own entry in the printed steps and the on-screen legend.
- No change to `leoiot-platform/` or any other sub-project; this stays entirely inside `leoiot-3d/explorer`.
