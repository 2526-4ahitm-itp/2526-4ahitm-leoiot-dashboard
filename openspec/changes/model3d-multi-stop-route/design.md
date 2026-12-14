# Design

## Context

Today's single-destination router (`leoiot-3d/explorer/src/nav/route.ts`) has two independent algorithms, chosen by `routeTo(room)`:
- **Main floors (`U`/`E`/`1`/`2`)**: Dijkstra over an explicit waypoint graph (`buildGraph()`, wired from `CORRIDOR_ADJACENCY`/`STAIR_ADJACENCY`). The path always starts at the named node `FLOOR_WAYPOINTS.E.start`. The destination room's centre is snapped onto the graph by `shortestPathToDoor`, which projects it onto the nearest real corridor edge on its floor (a synthetic `__door__`/`__approach__` node pair) rather than connecting it straight to the edge's endpoints — the fix for a prior shortcut bug (see the comment at `route.ts:210`). Only the *end* of the path is ever an arbitrary point; the *start* must already be a named graph node.
- **Gym (`T`)**: a separate greedy walk (`routeInGym`) that always starts at the fixed `GYM_ENTRANCE` waypoint and repeatedly moves to the reachable intersection that most reduces the remaining distance to the destination door. `GYM_ENTRANCE` and the gym's intersections never appear in `CORRIDOR_ADJACENCY`/`STAIR_ADJACENCY` — the two algorithms, and the geometry they walk, are entirely disconnected (confirmed by grep; see proposal.md's non-goal).

`App` (`src/app.ts`) carries a single `destination: string | null` and a flat `activeRoute: RoutePoint[] | null`. Markers (`src/nav/markers.ts`) are derived from that point list by comparing consecutive points (`turnMarkers`, `stairMarkers`), not stored separately. The print sheet (`src/app.ts#printSheet`) and the on-screen legend both walk the same marker list.

## Goals / Non-Goals

**Goals:**
- Chain the *same* per-leg algorithms (main-floor Dijkstra, gym greedy walk) across an ordered list of stops, instead of running them once from a fixed entrance.
- Derive "stop reached" markers the same way existing turn/stairs markers are derived — from the route's own point list — rather than tracking them as separate state that could drift out of sync.
- Keep the single-destination case (one stop) behaviourally identical to today, bit-for-bit, so existing behaviour isn't a special case of the new code, it's the new code's smallest input.

**Non-Goals:**
- Reordering stops after they're added (see proposal.md).
- Connecting the gym's waypoint graph to the main building's — mixing gym and non-gym stops is rejected, not routed (proposal.md non-goal).
- Changing the main-floor Dijkstra graph itself, the gym's greedy heuristic, or any per-room special-casing in `routeInGym` (the `gymIntersectionAllowed` rules) — each leg still runs the exact algorithm single-destination routing already uses.

## Decisions

### Chaining main-floor legs: generalize `shortestPathToDoor` to snap both ends

**Decision**: Generalize `shortestPathToDoor(startName, doorPoint, doorFloor)` into `shortestPathBetweenPoints(start, end)`, where both `start` and `end` are `{ point: {x,z}, floor }`. The first leg's start is still the literal `FLOOR_WAYPOINTS.E.start` waypoint (a real graph node, snapped trivially — a point that already *is* a node needs no projection); every later leg's start is the previous stop's door point, snapped onto the graph with the exact same nearest-edge projection `shortestPathToDoor` already uses for the destination side (just a second synthetic node instead of one).

**Why**: The existing projection logic exists specifically to avoid a real bug (the U85/U86 shortcut described in the code comment) — reimplementing a separate, simpler snap for the start side would risk reintroducing it. Making the function symmetric (snap whichever ends aren't already named nodes) reuses the one proven implementation for both ends and keeps leg 1 identical to today's single call.

**Alternative considered**: Add a synthetic waypoint node per room up front (precompute every room's nearest-edge projection once). Rejected — it would double the graph's node count for a case (multi-stop routing) that most routes never use, for no benefit over snapping on demand per leg.

### A leg's first two points can duplicate the previous leg's last two, in reverse — skip up to exactly that many, no more

**Decision (bug fix)**: `snapOntoGraph` is called with the *same* `(point, floor)` once for a leg's end (the stop) and again for the next leg's start (the same stop) — since the nearest-edge projection it computes is a pure function of that input, both calls produce the same synthetic "approach" node, so leg `i-1` ends `[…, approach, stop]` and leg `i` begins `[stop, approach, …]`. Concatenated and only the shared `stop` removed, the route visibly doubled back over `approach` before continuing. Fixed in `routeTo`'s assembly loop: compare leg `i`'s points, from the front, against leg `i-1`'s already-pushed points, from the back, in reverse, and skip while they match **up to a cap of 2** — the known maximum size of this synthetic pair. The comparison checks `floor` as well as `(x, z)`, not `(x, z)` alone: every floor's stairs sit at the same `(x, z)` (only the height differs — see `STAIR_ADJACENCY`'s own comment), so an uncapped or floor-blind version of this check could keep matching into completely unrelated, real waypoints that merely happen to share a stair's horizontal position on a different floor (an earlier version of this fix did exactly that, found by tracing `routeTo(['105', '203'])`'s real output by hand).

**Why cap at 2, not keep matching for as long as values align**: Beyond the synthetic pair, a leg's *real* waypoints can legitimately coincide with the leg before it — a room reachable only through one dead-end spur really is walked in and back out through the same real corridor points. Those aren't an artifact: `stairMarkers`/`turnMarkers` need the real waypoint nearest a floor crossing or a bend to anchor on, and an open-ended match (tried first, before landing on the 2-point cap) silently absorbed a real stairs waypoint into "already shown," leaving the departing leg's stairs marker anchored at the stop's own door instead of the actual stairwell. Capping at the amount the snap mechanism is *known* to produce — never more — fixes the backtrack without that side effect.

### Chaining gym legs: let `routeInGym` start from an arbitrary point

**Decision**: Add an optional `start: WorldPoint` parameter to `routeInGym` (defaulting to `GYM_ENTRANCE`, so leg 1 is unchanged) and seed its `visited` set fresh from that point for every leg — a later leg does not inherit the waypoints an earlier leg already visited.

**Why**: Each leg is a new walk toward a new destination; biasing it with a previous leg's visited set would change today's single-destination behaviour as a side effect of this feature, which the Goals explicitly rule out.

### Route points carry which stop they reached

**Decision**: `RoutePoint` gains an optional `stopIndex?: number` — set only on the exact point where stop `stopIndex` (0-based into the ordered stop list) was reached, undefined everywhere else. `nav/markers.ts` gains `stopMarkers(points)`, parallel to `stairMarkers`: it scans for points with `stopIndex` set, skipping the last stop (the destination — already handled by selection, not a marker).

**Why**: `turnMarkers`/`stairMarkers` already derive markers purely from the point list's own shape (an angle, a floor change) rather than from separate bookkeeping passed alongside it; tagging the point that *is* the stop keeps `stopMarkers` the same shape of function, and guarantees a stop marker's position is always exactly the point the printed/legend text claims it is — there's only one source of truth for where a leg ends.

**Alternative considered**: Track stops and their point-list indices as separate state on `App`. Rejected — two parallel structures that must stay in lock-step is exactly the kind of drift `turnMarkers`/`stairMarkers`'s existing design avoids; reusing that pattern is both less code and less risk.

### `RouteResult` names which room failed, and why

**Decision**:
```ts
type RouteResult =
  | { ok: true; points: RoutePoint[] }
  | { ok: false; reason: 'unknown-room'; room: string }
  | { ok: false; reason: 'mixed-gym' };
```
`routeTo` validates the whole stop list up front (every room exists; stops are either all-gym or all-non-gym) before computing any leg, so a bad stop anywhere in the list prevents the route from starting at all (spec: "Invalid destination does not start navigation").

**Why**: The error message must name which room wasn't found (today's single-destination message already does, implicitly, since there's only one room); with several stops, "room not found" alone would be ambiguous about which one.

### Navigation UI: one input, "add stop", "go" — not a growing list of inputs

**Decision**: Keep the single search input and its autocomplete exactly as they are. Add one "add stop" button next to "go": it pushes the input's current room onto a small, visibly ordered pending-stops list (each with its own remove control) and clears the input for the next one. "Go" (or Enter) starts navigation over `[...pendingStops, currentInput]` (the current input is the implicit final stop; "add stop" is only needed for a stop that *isn't* the last one). Once a route is active, the pending list is cleared and the search box reverts to showing just the destination, exactly as today.

**Why**: This makes the single-destination path — type a room, press Enter — require zero behavioural change: with no pending stops, `[...[], currentInput]` is exactly today's one-room list. A separate input row per stop (considered and rejected) would need its own add/remove/reorder affordances from day one and would change the common case's interaction even when a user only ever wants one destination.

### One "step forward"/"step back" sequence of *segments* — not two counters reconciled ad hoc

**Decision (final; supersedes two earlier, buggy passes — see below)**: Add `routeSegments(points)` to `nav/route.ts`: it splits `activeRoute` into runs that share both a floor *and* a leg, starting a new segment on either a floor change or a `stopIndex` boundary, whichever comes first (`{ floor, leg, count }`). `App.revealedSegments: number` (1 on `navigate()`, 0 with no route) is the *only* reveal-progress counter — there is no separate floor-index and leg-index to keep in sync. `revealedRoute()` sums `count` across the first `revealedSegments` segments and slices `activeRoute` to that length. `nextStep()`/`previousStep()` just move `revealedSegments` by one and `setView()` to that segment's floor, skipping a segment whose own `count < 2` (it would draw nothing by itself — a tube needs two points) straight through to the next one. `onScreenRoute()` (the "clear the arrival floor" filter, below) reads the *current* segment's `leg` from `routeSegments()[revealedSegments - 1]`, not a value tracked separately.

**Why one counter instead of two**: A floor a route crosses can belong to two different legs (leg 0 arrives at a stop on floor 1, leg 1 departs from that same floor 1 point) — floor identity alone can't tell you which leg's portion should be on screen. The first two passes at this feature kept `revealedStops` (which leg) and a derived `revealedFloorSequence()` (which floors, for that leg) as two values `nextStep`/`previousStep` tried to advance in the right order, with the floor-step always tried first and the leg-step only as a fallback — this is where both of the following confirmed bugs came from:
- **Stepping back could never reliably return to the leg that led you to a shared floor.** `previousFloor`'s index check ran against the *whole* revealed route's floor sequence (spanning every confirmed leg), which almost always has an earlier floor to offer, so the undo-arrival fallback was only ever reached at the very first floor of the *entire* route — not at the point where undoing the one confirmation you actually wanted to undo would happen.
- **Confirming could swap to a visibly near-empty path with no floor change to explain it.** Nothing stopped a leg's own first floor from being represented by only its single shared arrival point — isolating that to "the current leg only" left nothing to draw (one point) until the *next* click moved to a new floor, reading as the path vanishing for no reason.

Both were reproduced by tracing `routeTo(['105', '203'])`'s actual points by hand (floor 1 is shared by both legs there) rather than by inspection alone. Collapsing to one counter over one ordered segment list removes the two-sequences-in-step problem structurally: there is only one "next" and one "previous", period, so nothing can disagree about which leg a given floor-step belongs to.

**Alternatives considered**: (1) Gate only by floor, letting a multi-stop route's full extent draw in immediately (this change's very first pass) — rejected because a route revisiting a floor across two legs would show both at once, and a multi-stop route confined to one floor got no pacing at all, no floor crossing to gate anything. (2) Two independent counters reconciled with fallbacks in `nextStep`/`previousStep` (this change's second pass, described above) — rejected after it produced the two bugs above; the fallback ordering is exactly the kind of thing that's easy to get subtly wrong in one direction while it looks right in the other.

### `revealedRoute()` includes one point past its own boundary, for markers that need to look ahead

**Decision (bug fix)**: `revealedRoute()` slices one point further than the revealed segments' own point count (capped at `activeRoute`'s length). That extra point is never drawn — `onScreenRoute` or the floor-stacking filter in `render()` always removes it before it reaches the viewer, the same way they'd remove it once it's genuinely revealed — but it lets `stairMarkers` (which detects a crossing by comparing a point to the *next* one, the same way `turnMarkers` does) find a crossing sitting exactly on the current boundary.

**Why**: Segments cut precisely at a floor-or-leg boundary — that's the whole point of the segment model — but a stairs marker is a relationship *between* the last point of one segment and the first of the next, not a property of either point alone. The segment model's own precision is exactly what exposed this: the older `stopIndex`-boundary slice (the model's first pass) always included a *whole* leg at once, so the next floor's first point — and the crossing it completes — was already present as soon as the current leg was. Once the segment model started cutting at the *floor* boundary within a leg too, a route's very first floor could be fully revealed with no next point in sight yet, and its "stairs to the next floor" marker went missing from the legend until the next step supplied one. Found by checking why a route's ground-floor legend section was missing its stairs line until the view had already advanced to the floor above.

### Confirming arrival clears the stop's own floor, by filtering on the current segment's leg

**Decision**: `onScreenRoute(revealed)` walks `revealed` once, counting `stopIndex` boundaries into a per-point leg number (the same scan `routeSegments` does, inlined here against the already-sliced `revealed` rather than recomputed), and drops any point whose floor is the one currently shown (`this.view`) but whose leg isn't `routeSegments(activeRoute)[revealedSegments - 1].leg`. `render()` passes its result — not `revealedRoute()` directly — to `viewer.showRoute` and `visibleRouteMarkers`. A floor other than the one currently shown is never touched by this filter — it's governed only by the existing stacking rule, so it keeps every leg's history exactly as before, and because `revealedSegments` (not a separately-derived floor index) decides which leg is "current" everywhere, stepping back to a floor shared by two legs now shows whichever leg's segment you actually stepped back to, not whichever leg happens to be most recently confirmed.

One side effect, accepted rather than worked around: dropping the arriving leg's points from the current floor means `Viewer.showRoute`'s "did the point list just grow a tail" check sees a list that didn't simply grow (its tail changed, not just extended), so it rebuilds that floor's tube instantly instead of animating it in — which reads as a clean swap ("this path is gone, this one replaces it") rather than a grow, matching what "clears the previously drawn path" asks for more directly than an animated grow-in would.

**Why**: The alternative — explicitly disposing and rebuilding the current floor's segment in `App`/`Viewer` whenever a confirmation happens — would need `Viewer` to know about legs and stops at all, which it currently doesn't (it only ever sees a flat point list); filtering in `App` before the points ever reach `Viewer` keeps that boundary intact and reuses `Viewer.showRoute`'s existing "is this a simple continuation or not" logic to decide, correctly, that this one isn't.

### One "step forward"/"step back" pair, not four separate controls

**Decision**: Collapse what were four separate controls (`onNextFloor`/`onPreviousFloor`/`onArrive`/`onRetreat`) into two: `App.nextStep()`/`previousStep()`, wired from `Navigation.onNextStep`/`onPreviousStep`. Each just moves `revealedSegments` by one (skipping a trivial segment as described above) and sets the view to that segment's floor.

**Why**: The arrival point a leg ends at is, by construction (see "Chaining main-floor legs"/"Chaining gym legs" above), always exactly the point the next leg starts from — there is no real difference, from the user's seat, between "there's another floor to see" and "there's another leg to see"; both are just "there's more of this route to look at". Surfacing that as one pair of controls instead of two kinds matches what's actually happening and removes two buttons from the fixed on-screen control area.

**Alternative considered**: Keep four controls but hide/show them contextually so at most two are ever visible at once (this change's first pass). Rejected: still four named concepts and four strings for a translator or a future contributor to track, for a distinction ("floor" vs "leg") the user never needed to know about in the first place — and, per the bugs above, a distinction the implementation itself struggled to track consistently.

## Risks / Trade-offs

- **Risk**: A leg's start-door projection (new code path, only exercised by multi-stop routes) silently regresses to the old shortcut bug for some corridor shape not covered by existing tests. → Mitigation: reuse `shortestPathToDoor`'s exact projection code for both ends (see Decision 1) rather than writing a second implementation, and add a leg-2 regression test for at least one case near the known U85/U86 geometry.
- **Risk**: A long itinerary (many stops, each on a different floor) makes the printed sheet very long. → Mitigation: already handled by the existing print redesign (model3d-room-navigation) — a floor contributing nothing but a pass-through still gets no picture, so a long itinerary's print length scales with actual floors walked, not stop count.
- **Trade-off**: Rejecting a mixed gym/non-gym itinerary outright (rather than, say, silently dropping the gym stop) is less forgiving, but matches the existing "fail closed with a message" pattern for an unknown room rather than inventing a new, quieter failure mode.
- **Risk**: `routeSegments()` is only unit-tested directly (its shape, and that no two consecutive segments share both floor and leg); `App.nextStep`/`previousStep`, which consume it, have no automated test (no `app.test.ts` exists for any of `App`'s UI-driving methods, consistent with the rest of this codebase — see tasks.md). → Mitigation: the two bugs this redesign fixes were both found by tracing `routeTo`'s actual output by hand, not by inspection; the segment tests lock that exact shape in, so a future change can't silently reintroduce either bug without a test going red first — but a genuinely new interaction mode still needs the same manual trace-first approach, not a false sense of coverage from the unit tests alone.
