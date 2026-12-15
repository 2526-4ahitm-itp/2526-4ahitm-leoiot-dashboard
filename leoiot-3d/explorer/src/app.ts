// What the explorer shows: view, heatmap and selected room, and how user
// actions and live data change them (specs model3d/*; design D6, D11).

import { REJUDGE_EVERY_MS } from './core/age';
import { cell, HEATMAP_FLOORS, heatmapRooms, type HeatmapKind } from './core/heatmap';
import { resolveRoom } from './core/roomAddress';
import { FLOOR_ORDER, floorOf, type FloorId } from './core/rooms';
import type { RoomStore } from './core/store';
import { legColour, markerColour, routeMarkers, START_COLOUR, type RouteMarker } from './nav/markers';
import { isFloorVisible, knownRooms, routeFloorRuns, routeFloors, routeSegments, routeTo, type RoutePoint } from './nav/route';
import { HIGHLIGHT_COLOUR, ROOM_BASE_COLOUR } from './scene/materials';
import type { Model, ViewId } from './scene/models';
import type { Label, RoomLabel, RouteMarkerDot, Viewer } from './scene/viewer';
import type { Controls } from './ui/controls';
import { el } from './ui/dom';
import { watchPhone } from './ui/phone';
import type { Navigation } from './ui/navigation';
import { InfoPanel, statusBadge } from './ui/panel';
import type { HeatmapLegend } from './ui/heatmapLegend';
import type { LegendSection, RouteLegend } from './ui/routeLegend';
import type { PrintSheet, RoutePrint } from './ui/routePrint';
import type { RoomWatermark } from './ui/roomWatermark';
import { strings } from './ui/strings';
import { type MeshStandardMaterial, Vector3 } from 'three';

// Lifts a route marker's dot clear of the drawn route tube (radius 0.25), so it sits just above it.
const MARKER_Y_OFFSET = 0.4;
// The start's dot, three times a marker's size, so where the route begins is clear at a glance
const START_RADIUS = 0.9;

function heatmapAllowed(view: ViewId): view is FloorId {
  return (HEATMAP_FLOORS as readonly string[]).includes(view);
}

/** One stretch of the route, as {@link App.visibleRuns} hands it to {@link Viewer.showRoute}: every point in one leg, consecutive and currently visible, drawn as its own tube in its own colour. */
interface ColouredRun {
  readonly points: RoutePoint[];
  readonly colour: string;
}

// The views from the bottom up, for the floor change animation; the gym is
// not part of it (spec model3d/building-viewer)
const VIEW_LEVEL: Record<ViewId, number | null> = { U: 0, E: 1, '1': 2, '2': 3, full: 4, T: null };

export class App {
  private view: ViewId = 'full';
  private heatmap: HeatmapKind | null = null;
  private selected: string | null = null;
  // Whether `selected` was set by an explicit click (spec: clicking a stop always shows its
  // panel) rather than the automatic tracking in navigate()/nextStep()/previousStep(), which
  // only shows a panel once the tracked stop is actually arrived at (see `justArrivedStop`).
  private selectedManually = false;
  private scheduled = false;
  // The route currently shown, if any, and the floors the *whole* route
  // crosses in order (e.g. ['E', '1', '2']) — used to start on the right
  // floor and, independent of how much is revealed, by the printed sheet
  // (spec "The active route can be printed": it covers the whole route).
  private activeRoute: RoutePoint[] | null = null;
  private routeFloorSequence: FloorId[] = [];
  // Every room the active route visits, in order; empty when no route is active. The last one is "the destination".
  private stops: readonly string[] = [];
  // How many of activeRoute's segments (see routeSegments — each one floor
  // *or* leg change) are revealed, 1-based. The single sequence "step
  // forward"/"step back" move through: a floor crossing and a stop
  // confirmation are each just the next segment, not two different kinds of
  // move (spec "A multi-floor route reveals one floor at a time",
  // "Confirming arrival reveals the route's next leg").
  private revealedSegments = 0;
  // Which room the watermark shows when both exist: the one the user acted on last
  private watermarkPrefers: 'selected' | 'destination' = 'selected';
  // Phone layout (spec model3d/phone-layout). Everything below lives here, not in the DOM, so rotating keeps it.
  private phone: boolean;
  // The route list: collapsed on every new route, so the route is seen first; toggled by its arrows
  private routeSheetOpen = false;

  /** Called whenever a route starts (its stops, in order) or ends (null): the address and the QR code follow it (specs model3d/room-navigation, model3d/route-qr-code). */
  onRouteChange: (stops: readonly string[] | null) => void = () => undefined;

  /** The route's last stop — what every single-destination-era requirement means by "the destination" — or null without an active route. */
  private get destination(): string | null {
    return this.stops.length > 0 ? this.stops[this.stops.length - 1] : null;
  }

  /**
   * The stop the route is currently walking towards (or has just reached,
   * while "step forward" waits to be confirmed) — `this.selected` tracks
   * this automatically as the route is stepped through, so an earlier stop
   * stops being selected the moment it's departed, replaced by the one
   * that's next, instead of staying pinned to the final destination for the
   * whole walk. Null without an active route.
   */
  private get currentTarget(): string | null {
    if (!this.activeRoute || this.stops.length === 0) return null;
    const leg = routeSegments(this.activeRoute)[this.revealedSegments - 1].leg;
    return this.stops[Math.min(leg, this.stops.length - 1)];
  }

  /**
   * The stop whose own arrival point is exactly the last point revealed so
   * far — true only right after confirming arrival there, before any
   * further step moves on. A stop's own arrival point is always the last
   * point of the segment it ends (the leg it closes off only increments
   * right after it, forcing the next point into a new segment), so this is
   * never true while still walking towards a stop ("on the way") or once a
   * further step has moved past it ("departing") — only in between. Null
   * without an active route.
   */
  private get justArrivedStop(): string | null {
    if (!this.activeRoute) return null;
    const segments = routeSegments(this.activeRoute);
    const count = segments.slice(0, this.revealedSegments).reduce((sum, s) => sum + s.count, 0);
    const last = this.activeRoute[count - 1];
    return last?.stopIndex !== undefined ? this.stops[last.stopIndex] : null;
  }

  constructor(
    private readonly viewer: Viewer,
    private readonly models: Map<ViewId, Model>,
    private readonly store: RoomStore,
    private readonly controls: Controls,
    private readonly panel: InfoPanel,
    private readonly navigation: Navigation,
    private readonly routeLegend: RouteLegend,
    private readonly heatmapLegend: HeatmapLegend,
    private readonly routePrint: RoutePrint,
    private readonly watermark: RoomWatermark,
  ) {
    viewer.onPick = (room) => (room === null ? this.deselect() : this.select(room));
    panel.onClose = () => this.deselect();
    panel.onNavigate = (room) => this.navigate([room]);
    controls.onView = (v) => this.setView(v);
    controls.onReset = () => this.reset();
    controls.onHeatmap = (k) => this.toggleHeatmap(k);
    navigation.setRooms(knownRooms());
    navigation.onNavigate = (stops) => this.navigate(stops);
    navigation.onClear = () => this.clearRoute();
    navigation.onNextStep = () => this.nextStep();
    navigation.onPreviousStep = () => this.previousStep();
    routeLegend.onPrint = () => window.print();
    routeLegend.onToggle = () => {
      this.routeSheetOpen = !this.routeSheetOpen;
      this.render();
    };
    this.phone = watchPhone((phone) => {
      this.phone = phone;
      this.render();
    });
    // Also covers the browser's own print command, not only the button
    window.addEventListener('beforeprint', () => this.routePrint.update(this.printSheet()));
    window.addEventListener('keydown', (e) => this.handleKey(e));
    store.subscribe(() => this.schedule());
    // Values turn stale without a new message
    setInterval(() => this.schedule(), REJUDGE_EVERY_MS);
    viewer.setStart(this.model('full').root);
    this.render();
  }

  private model(view: ViewId): Model {
    const m = this.models.get(view);
    if (!m) throw new Error(`model ${view} not loaded`);
    return m;
  }

  setView(view: ViewId): void {
    this.view = view;
    // A heatmap follows the floor; whole building and gym have none
    if (!heatmapAllowed(view)) this.heatmap = null;
    // Any of the active route's own stops stays selected on floors the route passes before
    // reaching it — not only the destination: `this.selected` now tracks whichever stop is
    // currently being walked towards (see `currentTarget`), advanced by navigate()/nextStep()/
    // previousStep() right before they call setView() themselves, so second-guessing it here
    // by the *new* floor's own room list cleared it right back out on every intermediate floor
    // crossing before an earlier (non-destination) stop was actually reached.
    if (this.selected !== null && !this.stops.includes(this.selected) && !this.model(view).rooms.has(this.selected)) this.selected = null;
    this.render();
  }

  /**
   * ↑/↓ move one floor up/down (top to bottom as in the building). The whole
   * building sits conceptually one step above the top floor, so ArrowDown
   * from it enters Floor 2; ArrowUp there is a no-op, same as at Floor 2
   * itself. No-op off the floor stack entirely (the gym) or past the bottom.
   */
  private handleKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    let index: number;
    if (this.view === 'full') index = -1;
    else {
      index = (FLOOR_ORDER as readonly string[]).indexOf(this.view);
      if (index === -1) return;
    }
    const next = index + (e.key === 'ArrowUp' ? -1 : 1);
    if (next < 0 || next >= FLOOR_ORDER.length) return;
    e.preventDefault();
    this.setView(FLOOR_ORDER[next]);
  }

  reset(): void {
    this.heatmap = null;
    this.dropRoute();
    this.setView('full');
    this.viewer.resetCamera();
  }

  toggleHeatmap(kind: HeatmapKind): void {
    if (!heatmapAllowed(this.view)) return;
    this.heatmap = this.heatmap === kind ? null : kind;
    // Heatmap colours and the selection highlight would mix: one or the other
    if (this.heatmap) this.selected = null;
    this.render();
  }

  select(room: string): void {
    this.heatmap = null;
    // Picking a room that isn't one of the active route's stops ends the navigation (spec model3d/room-navigation);
    // on a phone any of the stops too, so its panel never shares its place with the route list (spec model3d/phone-layout)
    if (this.stops.length > 0 && (!this.stops.includes(room) || this.phone)) this.dropRoute();
    this.selected = room;
    // An explicit click always shows its panel, arrived or not — unlike the automatic tracking below
    this.selectedManually = true;
    this.watermarkPrefers = 'selected';
    this.render();
  }

  /**
   * Opens the room the address names (spec platform/room-links): its floor is shown and the room
   * selected with its info panel, as if clicked. A room the model does not have is reported.
   */
  openRoom(room: string): void {
    const target = resolveRoom(room, (floor, id) => this.models.get(floor)?.rooms.has(id) ?? false);
    if (!target.found) {
      this.navigation.reportNotFound(room);
      return;
    }
    this.setView(target.floor);
    this.select(room);
  }

  /**
   * Starts navigation over the stops the address names, as adding them and "Go" would (spec
   * model3d/room-navigation). An itinerary without a route leaves the start view; the search opens
   * and says why, with the room that cannot be found in it.
   */
  navigateFromAddress(stops: readonly string[]): void {
    const result = routeTo(stops);
    if (!result.ok) {
      if (result.reason === 'unknown-room') this.navigation.reportNotFound(result.room);
      else this.navigation.reportProblem(strings.navigation.mixedGym);
      return;
    }
    this.navigate(stops);
  }

  deselect(): void {
    if (this.selected === null) return;
    this.selected = null;
    this.render();
  }

  /** Starts a navigation route visiting every one of `stops` in order, from the floor the route itself starts on (spec model3d/room-navigation). */
  navigate(stops: readonly string[]): void {
    const result = routeTo(stops);
    if (!result.ok) {
      this.navigation.showError(result.reason === 'unknown-room' ? strings.navigation.notFound(result.room) : strings.navigation.mixedGym);
      return;
    }
    this.activeRoute = result.points;
    this.routeFloorSequence = routeFloors(result.points);
    this.routeSheetOpen = false;
    this.stops = stops.map((room) => room.trim());
    this.revealedSegments = 1;
    this.watermarkPrefers = 'destination';
    // The route's first target becomes the selected room, replacing any other; like any selection it replaces a heatmap
    this.selected = this.currentTarget;
    this.selectedManually = false;
    this.heatmap = null;
    // The search box names the destination however navigation started (search or "Navigate here")
    this.navigation.setQuery(this.destination!);
    this.setView(this.routeFloorSequence[0]);
    this.onRouteChange(this.stops);
  }

  /** The Clear control: ends the route and deselects whichever of its stops is currently selected (spec model3d/room-navigation). */
  clearRoute(): void {
    if (this.selected !== null && this.stops.includes(this.selected)) this.selected = null;
    this.dropRoute();
    this.render();
  }

  private dropRoute(): void {
    const hadRoute = this.destination !== null;
    if (hadRoute) this.navigation.setQuery('');
    this.activeRoute = null;
    this.routeFloorSequence = [];
    this.stops = [];
    this.revealedSegments = 0;
    if (hadRoute) this.onRouteChange(null);
  }

  /**
   * Advances one segment (spec "A multi-floor route reveals one floor at a
   * time", "Confirming arrival reveals the route's next leg") — a floor
   * crossing, a confirmed arrival, or both at once, whichever the next
   * segment actually is; there's no way to tell, or need to, from here. A
   * segment with only one point on its own floor draws nothing there by
   * itself (a tube needs two ends), so one that trivial is skipped straight
   * through rather than stopping on a step that would show no change.
   */
  nextStep(): void {
    if (!this.activeRoute) return;
    const segments = routeSegments(this.activeRoute);
    if (this.revealedSegments >= segments.length) return;
    do this.revealedSegments++;
    while (segments[this.revealedSegments - 1].count < 2 && this.revealedSegments < segments.length);
    this.selected = this.currentTarget;
    this.selectedManually = false;
    this.setView(segments[this.revealedSegments - 1].floor);
  }

  /** Steps back one segment — the exact mirror of {@link nextStep}, including skipping a segment that would show no change on its own. */
  previousStep(): void {
    if (!this.activeRoute) return;
    if (this.revealedSegments <= 1) return;
    const segments = routeSegments(this.activeRoute);
    do this.revealedSegments--;
    while (segments[this.revealedSegments - 1].count < 2 && this.revealedSegments > 1);
    this.selected = this.currentTarget;
    this.selectedManually = false;
    this.setView(segments[this.revealedSegments - 1].floor);
  }

  /**
   * The portion of the active route up to and including the segment the
   * user has most recently stepped to — plus one further point where there
   * is one, so a stairs marker exactly at that boundary can still be found.
   * `stairMarkers` (like `turnMarkers`) detects a marker by comparing a
   * point to the *next* one; without this lookahead, the segment ending
   * right where the floor changes would have no next point yet, and the
   * stairs marker for a floor not revealed until the next step would be
   * missing from the legend until then. The lookahead point itself is
   * always filtered back out before it ever reaches the viewer — either by
   * {@link onScreenRoute} (a different leg on the floor shown) or by the
   * floor-stacking filter in `render()` (a floor not yet shown at all) — so
   * it never draws anything or shows up as its own marker.
   *
   * Any segment right after the current one that's crossed at a single
   * point without stopping (see `markers.ts`'s `landingFloor`) is included
   * in full, plus the one-point lookahead beyond *that* — otherwise that
   * single point would be the last thing visible, with nothing beyond it to
   * tell `stairMarkers` which floor it's actually heading to.
   */
  private revealedRoute(): RoutePoint[] {
    if (!this.activeRoute) return [];
    const segments = routeSegments(this.activeRoute);
    let count = segments.slice(0, this.revealedSegments).reduce((sum, s) => sum + s.count, 0);
    let i = this.revealedSegments;
    while (i < segments.length && segments[i].count < 2) count += segments[i++].count;
    return this.activeRoute.slice(0, Math.min(count + 1, this.activeRoute.length));
  }

  /**
   * `revealed`, with every already-confirmed segment (see {@link
   * routeSegments}) whose floor a *later*, also-already-confirmed segment
   * revisits, permanently replaced by that later one — independent of
   * whichever floor is currently shown: confirming progress past it is what
   * supersedes it, not looking at its floor, so it SHALL NOT come back once
   * a later floor's stacking rule (see {@link isFloorVisible}) later shows
   * that floor again. This covers a stop's own arrival stretch once its leg
   * is confirmed (spec "Confirming arrival clears the stop's floor of the
   * leg leading into it") as one case, but also a floor a leg only passes
   * through without stopping, if a later leg passes through that same floor
   * again (a tour that doubles back) — in both cases the point of showing
   * history is to see how you got to where you are now, not every pass a
   * revisited floor ever saw. Split into runs wherever that leaves a gap;
   * see {@link Viewer.showRoute}, which draws one tube per run for exactly
   * this reason, rather than a straight line across it. Markers are found
   * from this directly ({@link visibleRouteMarkers}); what's actually drawn
   * also needs {@link visibleRuns}, since this alone doesn't yet account for
   * a floor that isn't currently shown at all (above the one that is).
   */
  private onScreenRoute(revealed: readonly RoutePoint[]): RoutePoint[][] {
    if (!this.activeRoute) return [];
    const segments = routeSegments(this.activeRoute);
    const revealedCount = this.revealedSegments;
    const superseded = new Set<number>();
    for (let i = 0; i < revealedCount; i++) {
      for (let j = i + 1; j < revealedCount; j++) {
        if (segments[j].floor === segments[i].floor) {
          superseded.add(i);
          break;
        }
      }
    }
    // Where each stop's own point sits in `revealed` — to retrace its stub
    // (the room's point, then its door) the moment the leg leaving it
    // resumes, whenever hiding a superseded segment is specifically hiding
    // that stop's own arrival: routeTo() dropped the departing leg's own
    // copy of that stub as a duplicate of the arriving leg's own approach to
    // the same room. A segment superseded for any other reason (a floor
    // merely passed through, now revisited later) needs no such stub — its
    // neighbours were never trimmed that way.
    const stopPointAt = new Map<number, number>();
    revealed.forEach((p, i) => {
      if (p.stopIndex !== undefined) stopPointAt.set(p.stopIndex, i);
    });

    let leg = 0;
    let segmentIndex = -1;
    let lastFloor: FloorId | null = null;
    let lastLeg = -1;
    const runs: RoutePoint[][] = [];
    let current: RoutePoint[] = [];
    // Deliberately a single, floor-agnostic value, not one tracked per floor:
    // a stub only ever needs to patch the leg *immediately* following the one
    // it belongs to (the only leg routeTo()'s overlap-trim actually trimmed
    // against it) — if that immediate next leg is itself superseded too, the
    // stub is simply superseded along with it (overwritten here, by this same
    // branch, whenever that next superseded leg has its own stopIndex; dropped
    // outright if it doesn't), never carried forward to some unrelated later
    // floor that happens to share the original stop's floor but was never
    // trimmed against it at all.
    let pendingStub: number | null = null;
    for (const p of revealed) {
      const pointLeg = leg;
      if (p.stopIndex !== undefined) leg++;
      if (p.floor !== lastFloor || pointLeg !== lastLeg) {
        segmentIndex++;
        lastFloor = p.floor;
        lastLeg = pointLeg;
      }

      if (superseded.has(segmentIndex)) {
        if (p.stopIndex !== undefined) pendingStub = p.stopIndex;
        if (current.length > 0) runs.push(current);
        current = [];
        continue;
      }
      if (pendingStub !== null) {
        const stopPoint = stopPointAt.get(pendingStub)!;
        current.push(revealed[stopPoint], revealed[stopPoint - 1]);
        pendingStub = null;
      }
      current.push(p);
    }
    if (current.length > 0) runs.push(current);
    return runs;
  }

  /**
   * Every point of the *whole* route, mapped to its own true leg (the leg it
   * belongs to before any increment its own `stopIndex` causes) — by object
   * identity, so a point `onScreenRoute` has relocated or duplicated (its
   * stub-retracing, see {@link onScreenRoute}'s `pendingStub`) still reports
   * the same leg it always had. A leg can't be recomputed by counting
   * `stopIndex`-tagged points while scanning `runs` itself: `onScreenRoute`
   * deliberately drops a fully-superseded stop's own point from `runs`
   * entirely (cascading, once two or more consecutive legs share a floor —
   * each confirmation erases the one before it, not just the very first), so
   * a running counter over `runs` alone undercounts every point after the
   * gap, shifting every leg (and so every colour) from there on.
   */
  private pointLegs(): Map<RoutePoint, number> {
    const legs = new Map<RoutePoint, number>();
    if (!this.activeRoute) return legs;
    let leg = 0;
    for (const p of this.activeRoute) {
      legs.set(p, leg);
      if (p.stopIndex !== undefined) leg++;
    }
    return legs;
  }

  /**
   * The leg `run[i]` counts as belonging to for colouring and leg-scoping —
   * `legs`' own identity, except a run's first (up to) two points when the
   * run starts with a retraced stub (`run[0].stopIndex !== undefined`),
   * which belong to the leg *leaving* that stop instead (see
   * {@link visibleRuns}'s own doc for why): those two points exist purely to
   * patch that leg's own trimmed start, not to mark the arrival that's just
   * been cleared from this floor.
   */
  private effectiveLeg(run: readonly RoutePoint[], i: number, legs: Map<RoutePoint, number>): number {
    const isStub = run.length > 0 && run[0].stopIndex !== undefined;
    return isStub && i <= 1 ? run[0].stopIndex! + 1 : legs.get(run[i])!;
  }

  /**
   * `runs`, further split wherever a point isn't part of what's currently
   * shown: on a floor that isn't currently stacked in at all (the stacking
   * rule, {@link isFloorVisible}), or belonging to a leg one past the one
   * being walked — `revealedRoute`'s one-point lookahead past the reveal
   * boundary, there only so a stairs marker at that boundary can be found
   * one step before its own floor is itself revealed. Also split at every
   * leg boundary within an otherwise-unbroken run — `onScreenRoute` keeps a
   * floor's passage from two different legs joined into one array whenever
   * neither is superseded, but each leg still gets its own tube here, in its
   * own colour ({@link legColour}).
   *
   * A run's own first (up to) two points are coloured by the leg *leaving*
   * the stop there, not {@link pointLegs}' own identity — whenever
   * `onScreenRoute` starts a run with its retraced stub (the room point then
   * its door, there so the departing leg's tube has somewhere to connect to:
   * see its own `pendingStub`), those two points exist purely to patch
   * *that* leg's trimmed start, and belong to it colour-wise, not to the
   * arriving leg that's just been cleared from this floor — showing them in
   * the old colour would leave a visible fragment of a leg that's no longer
   * there to have walked. A run that doesn't start with a stub has no such
   * exception: its first point's own leg, from `pointLegs`, is used as-is,
   * the shared carry-over anchor from the leg-boundary split below.
   *
   * Used only for what's actually drawn; {@link visibleRouteMarkers} uses
   * `runs` unsplit by any of this, so the lookahead point still does its job
   * there, and its own final per-marker visibility check excludes a marker
   * anchored on a floor not currently stacked in, the equivalent of the
   * first rule here.
   */
  private visibleRuns(runs: readonly (readonly RoutePoint[])[], currentLeg: number): ColouredRun[] {
    const legs = this.pointLegs();
    const out: ColouredRun[] = [];
    let current: RoutePoint[] = [];
    let currentRunLeg = 0;
    const flush = () => {
      if (current.length > 0) out.push({ points: current, colour: legColour(currentRunLeg) });
      current = [];
    };
    for (const run of runs) {
      for (let i = 0; i < run.length; i++) {
        const p = run[i];
        const pointLeg = this.effectiveLeg(run, i, legs);
        if (pointLeg > currentLeg || !isFloorVisible(p.floor, this.view)) {
          flush();
          continue;
        }
        if (current.length > 0 && pointLeg !== currentRunLeg) {
          const boundary = current[current.length - 1];
          flush();
          current = [boundary];
        }
        currentRunLeg = pointLeg;
        current.push(p);
      }
      flush();
    }
    return out;
  }

  /** Renders at most once per frame, however many messages arrive. */
  private schedule(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    requestAnimationFrame(() => {
      this.scheduled = false;
      this.render();
    });
  }

  private render(): void {
    const now = Date.now();
    const model = this.model(this.view);
    this.viewer.show(model.root, VIEW_LEVEL[this.view]);
    this.controls.update(this.view, this.heatmap, heatmapAllowed(this.view));
    this.heatmapLegend.show(this.heatmap);

    const coloured = new Map<string, string>();
    const labels: Label[] = [];
    if (this.heatmap && heatmapAllowed(this.view)) {
      for (const room of heatmapRooms(this.view, model.rooms.keys())) {
        const c = cell(this.heatmap, this.store.get(room), now);
        if (c.kind !== 'none') coloured.set(room, c.colour);
        labels.push({ position: model.centres.get(room)!, element: this.label(c) });
      }
    }
    for (const [room, parts] of model.rooms) {
      const colour = room === this.selected ? HIGHLIGHT_COLOUR : coloured.get(room) ?? ROOM_BASE_COLOUR;
      for (const p of parts) (p.material as MeshStandardMaterial).color.set(colour);
    }

    if (this.activeRoute) {
      const segments = routeSegments(this.activeRoute);
      const currentLeg = segments[this.revealedSegments - 1].leg;
      const runs = this.onScreenRoute(this.revealedRoute());
      this.viewer.showRoute(this.visibleRuns(runs, currentLeg));
      // The 3D view always reveals the route floor by floor; on a phone the legend lists all of it.
      // The start only ever marks leg 0 (entrance to the first stop) — once the route has moved
      // past it onto a later leg, the walker no longer passes through the entrance at all, so it
      // stops showing even on its own floor, regardless of whether the stacking rule still shows
      // that floor beneath whichever one is current.
      const start = this.activeRoute[0];
      const startShown = currentLeg === 0 && isFloorVisible(start.floor, this.view);
      const visible = this.visibleRouteMarkers(runs, currentLeg);
      this.viewer.setRouteMarkers([...(startShown ? [this.startDot(start)] : []), ...this.routeMarkerDots(visible)]);
      // The legend lists the start like the markers: always on a phone, otherwise once its floor is shown
      this.routeLegend.update(
        this.routeLegendSections(this.phone ? this.visibleRouteMarkers(runs, currentLeg, true) : visible, this.phone || startShown ? start : null),
        true,
        this.phone && !this.routeSheetOpen,
      );
      this.navigation.setNextStepAvailable(this.revealedSegments < segments.length);
      this.navigation.setPreviousStepAvailable(this.revealedSegments > 1);
    } else {
      this.viewer.clearRoute();
      this.routeLegend.update([], false);
      this.navigation.setNextStepAvailable(false);
      this.navigation.setPreviousStepAvailable(false);
    }
    this.viewer.setLabels(labels);
    this.watermark.show(this.watermarkPrefers === 'selected' ? (this.selected ?? this.destination) : (this.destination ?? this.selected));

    // On a phone navigating highlights the current stop without its panel (spec model3d/phone-layout):
    // `select()` already drops the route before selecting any room on phone, so a selected room during
    // an active route there is always one of its stops (the auto-tracked current target), never a manual pick.
    const stopOnPhone = this.phone && this.activeRoute !== null && this.selected !== null && this.stops.includes(this.selected);
    // The auto-tracked current target's panel waits for actual arrival — not while still walking
    // towards it, and not once a further step has moved past it — same as the highlighted-stop
    // colour does already by tracking `selected` itself; a room picked by an explicit click always
    // shows its panel regardless (spec "Selecting another room ends navigation").
    const arrivedAtSelected = this.selectedManually || this.selected === this.justArrivedStop;
    if (this.selected === null || stopOnPhone || !arrivedAtSelected) this.panel.hide();
    else this.panel.show(this.selected, this.store.get(this.selected), now);
  }

  /**
   * `runs`' markers currently on screen, each paired with its colour. Markers
   * are found per run, not over the runs joined together, so a turn or
   * stairs marker is never invented at the join between two runs that
   * `onScreenRoute` split apart — they aren't really adjacent on the route.
   * Colours are assigned from the *whole* route (before filtering by floor
   * or by what's revealed), so a marker keeps the same colour as more of the
   * route is revealed, instead of every marker reshuffling colours each
   * time; keyed by the route point object itself, not its position in `runs`
   * — `onScreenRoute` can repeat a point (the room/door stub, shown both
   * arriving and departing) or shift everything after it, so a position-based
   * key would drift out of sync with the one `this.activeRoute` was keyed by.
   *
   * Filtered to the leg currently being walked (see {@link effectiveLeg}),
   * not every leg not yet superseded by a *later* leg sharing its floor: a
   * floor the *current* leg itself still crosses stays fully visible (the
   * "multi-floor route reveals one floor at a time" history), but an earlier,
   * already-confirmed leg's own markers — a stop's "depart from" among them —
   * stop counting as current the moment the route moves past them, even on a
   * floor the stacking rule would otherwise keep stacked in. `wholeRoute`
   * (the phone layout's route list) skips both this and the current-floor
   * filter, listing every not-yet-superseded marker of the whole walk so far.
   */
  private visibleRouteMarkers(
    runs: readonly (readonly RoutePoint[])[],
    currentLeg: number,
    wholeRoute = false,
  ): { marker: RouteMarker; colour: string }[] {
    if (!this.activeRoute) return [];
    const legs = this.pointLegs();
    // On screen, unlike in print (`printSheet`, which words the destination's own arrival
    // separately and would otherwise double it up), the last stop of a multi-stop tour gets
    // the same arrival marker every earlier stop already does — a single-destination route
    // (one stop) still gets none, matching its own existing, marker-free "selected" treatment.
    const includeLastStop = this.stops.length > 1;
    const colours = new Map(
      routeMarkers(this.activeRoute, this.stops, includeLastStop).map((marker, i) => [marker.point, markerColour(i)] as const),
    );
    return runs
      .flatMap((run) =>
        routeMarkers(run, this.stops, includeLastStop).map((marker) => ({ marker, leg: this.effectiveLeg(run, marker.pointIndex, legs) })),
      )
      .filter(({ leg }) => wholeRoute || leg === currentLeg)
      .map(({ marker }) => ({ marker, colour: colours.get(marker.point)! }))
      .filter(({ marker }) => wholeRoute || isFloorVisible(marker.point.floor, this.view));
  }

  /** Each visible marker's sphere position (lifted clear of the route tube) and colour, for {@link Viewer.setRouteMarkers}. */
  private routeMarkerDots(visible: { marker: RouteMarker; colour: string }[]): RouteMarkerDot[] {
    return visible.map(({ marker, colour }) => ({
      position: new Vector3(marker.point.x, marker.point.y + MARKER_Y_OFFSET, marker.point.z),
      colour,
    }));
  }

  /** The route's start as a bigger red dot (spec model3d/room-navigation). */
  private startDot(start: RoutePoint): RouteMarkerDot {
    return { position: new Vector3(start.x, start.y + MARKER_Y_OFFSET, start.z), colour: START_COLOUR, radius: START_RADIUS };
  }

  /**
   * Groups the given markers into one legend section per floor, in the order
   * the route itself reveals them — a `Map`'s insertion order, keyed by each
   * floor's own first marker (or `start`, inserted first when given, since
   * it's always the route's own first point) — so a later-revealed floor's
   * section always appears below the one before it, never above, whichever
   * way the building's floors happen to stack. `visible` must already be in
   * walked order (as `visibleRouteMarkers`/`routeMarkers` produce it) for
   * that first-marker-per-floor order to match when each floor was actually
   * first walked onto.
   */
  private routeLegendSections(visible: { marker: RouteMarker; colour: string }[], start: RoutePoint | null = null): LegendSection[] {
    const byFloor = new Map<FloorId, { colour: string; text: string }[]>();
    if (start) byFloor.set(start.floor, [{ colour: START_COLOUR, text: strings.routeMarker.start }]);
    for (const { marker, colour } of visible) {
      const entries = byFloor.get(marker.point.floor) ?? [];
      entries.push({ colour, text: this.markerText(marker) });
      byFloor.set(marker.point.floor, entries);
    }
    return [...byFloor].map(([floor, entries]) => ({ title: strings.views[floor], entries }));
  }

  /**
   * The whole active route for paper: every floor it crosses, in the order
   * it walks them, each with its markers as numbered steps and, unless the
   * route only passes straight through that floor between two stairs (same
   * stairwell, nothing else happens there, so a picture would show nothing
   * worth seeing), pictured with its part of the route (and the floors
   * beneath, as on screen), that floor's rooms labelled by id, and each
   * marker's step number printed over it.
   */
  private printSheet(): PrintSheet | null {
    const route = this.activeRoute;
    if (!route || this.destination === null) return null;
    const markers = routeMarkers(route, this.stops).map((marker, i) => ({ marker, colour: markerColour(i), step: i + 1 }));
    return {
      title: strings.routePrint.title(this.destination),
      start: strings.routePrint.start,
      floors: routeFloorRuns(route).map((run) => {
        const model = this.model(run.floor);
        const rooms = [...model.centres].filter(([id]) => floorOf(id) === run.floor).map(([id, position]) => ({ id, position }));
        const ownPoint = new Set(run.points);
        // This run's own markers/points, plus whatever's on a floor
        // genuinely beneath it (unaffected by a revisit, since a floor
        // below this one doesn't move) — never another run of this *same*
        // floor, which a multi-stop tour's later leg can otherwise create
        // (it would print its own section's steps all over again).
        const below = (p: { floor: FloorId }): boolean => p.floor !== run.floor && isFloorVisible(p.floor, run.floor);
        const floorMarkers = markers.filter(({ marker }) => ownPoint.has(marker.point) || below(marker.point));
        const markerLabels: RoomLabel[] = floorMarkers.map(({ marker, step }) => ({
          id: String(step),
          position: new Vector3(marker.point.x, marker.point.y + MARKER_Y_OFFSET, marker.point.z),
        }));
        const pictureRoute = route.filter((p) => ownPoint.has(p) || below(p));
        return {
          title: strings.views[run.floor],
          image: run.points.length > 1
            ? this.viewer.snapshot(model.root, run.floor, pictureRoute, this.routeMarkerDots(floorMarkers), rooms, markerLabels)
            : null,
          steps: markers.filter(({ marker }) => ownPoint.has(marker.point)).map(({ marker }) => this.markerText(marker)),
        };
      }),
      arrival: strings.routePrint.arrival(this.destination),
    };
  }

  private markerText(marker: RouteMarker): string {
    if (marker.kind === 'turn') return marker.direction === 'left' ? strings.routeMarker.turnLeft : strings.routeMarker.turnRight;
    if (marker.kind === 'stop') return marker.arriving ? strings.routeMarker.stopArrival(marker.room) : strings.routeMarker.stopDeparture(marker.room);
    const floorName = strings.views[marker.toFloor];
    return marker.direction === 'up' ? strings.routeMarker.stairsUp(floorName) : strings.routeMarker.stairsDown(floorName);
  }

  private label(c: ReturnType<typeof cell>): HTMLElement {
    if (c.kind === 'none') return el('div', 'label label-nodata', strings.heatmap.noData);
    const label = el('div', c.kind === 'stale' ? 'label label-stale' : 'label');
    if (c.kind === 'stale') label.append(el('span', 'label-warning', '⚠'));
    label.append(el('span', undefined, c.text));
    if (c.status && c.kind === 'current') label.append(statusBadge(c.value, false));
    return label;
  }
}
