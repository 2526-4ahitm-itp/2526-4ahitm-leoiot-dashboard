// Visual cues along a route: a left/right marker where the corridor bends
// enough to matter, an up/down marker where the route crosses to another
// floor via the stairs, and an arrival marker at every intermediate stop —
// plus, on screen (not in print, which words the destination's own arrival
// separately), the route's last stop too (spec model3d/room-navigation).
// Each marker is shown as a small, fully coloured dot on the route itself,
// with the same-coloured explanation in a side legend — `pointIndex` orders
// them along the route so the legend lists them, and colours them, in the
// order you'd walk past them.

import { FLOOR_ORDER, type FloorId } from '../core/rooms';
import type { RoutePoint } from './route';

export type TurnDirection = 'left' | 'right';
export type StairDirection = 'up' | 'down';

export interface TurnMarker {
  readonly kind: 'turn';
  readonly direction: TurnDirection;
  readonly point: RoutePoint;
  /** Index of `point` in the route's own point list, for ordering/colouring markers along the route. */
  readonly pointIndex: number;
}

export interface StairMarker {
  readonly kind: 'stairs';
  readonly direction: StairDirection;
  readonly point: RoutePoint;
  /** The floor the stairs lead to. */
  readonly toFloor: FloorId;
  readonly pointIndex: number;
}

export interface StopMarker {
  readonly kind: 'stop';
  /** The room reached — one of the route's stops, never its last (the destination, shown by selection, not a marker). */
  readonly room: string;
  readonly point: RoutePoint;
  readonly pointIndex: number;
  /**
   * Whether this is the leg arriving at the room, rather than the leg
   * leaving it retracing the same point as its own starting stub (App's
   * `onScreenRoute` reinserts it there once arrival is confirmed) — false
   * exactly when the stop is the very first point given, which an arrival
   * never is (there's always at least the leg's own approach before it).
   */
  readonly arriving: boolean;
}

export type RouteMarker = TurnMarker | StairMarker | StopMarker;

// Below this angle (degrees) between the incoming and outgoing direction, a bend is too gentle to call out.
const TURN_THRESHOLD_DEG = 25;

function angleBetweenDeg(ax: number, az: number, bx: number, bz: number): number {
  const magA = Math.hypot(ax, az), magB = Math.hypot(bx, bz);
  if (magA === 0 || magB === 0) return 0;
  const cos = (ax * bx + az * bz) / (magA * magB);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/**
 * A left/right marker at every interior point where the corridor bends by
 * more than a small threshold, within a single floor — a floor change is a
 * stairs marker instead (see {@link stairMarkers}), never a turn.
 *
 * Direction is relative to the walker, not the screen: with "in" the
 * incoming and "out" the outgoing direction and "up" = +Y, the walker's own
 * right-hand direction is `in × up`, so `out` has turned right exactly when
 * `dot(out, in × up) > 0` — which works out to `inX·outZ − inZ·outX > 0`.
 */
export function turnMarkers(points: readonly RoutePoint[]): TurnMarker[] {
  const out: TurnMarker[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1], cur = points[i], next = points[i + 1];
    if (prev.floor !== cur.floor || cur.floor !== next.floor) continue;
    const inX = cur.x - prev.x, inZ = cur.z - prev.z;
    const outX = next.x - cur.x, outZ = next.z - cur.z;
    if (angleBetweenDeg(inX, inZ, outX, outZ) < TURN_THRESHOLD_DEG) continue;
    const cross = inX * outZ - inZ * outX;
    out.push({ kind: 'turn', direction: cross > 0 ? 'right' : 'left', point: cur, pointIndex: i });
  }
  return out;
}

/**
 * The floor a crossing starting right after `from` actually lands the
 * walker on — skipping any floor that's crossed straight through without
 * stopping (its own single point, immediately followed by yet another
 * crossing: the same "stairwell pass-through" a floor's print section can
 * be, see routePrint.ts), so the instruction names the floor the walker
 * will actually find themselves on, not one they pass through unnoticed.
 */
function landingFloor(points: readonly RoutePoint[], from: number): FloorId {
  let i = from;
  while (i + 1 < points.length && points[i + 1].floor !== points[i].floor) i++;
  return points[i].floor;
}

/** An up/down marker at every point where the route crosses from one floor to the next, naming the floor actually landed on (see {@link landingFloor}). */
export function stairMarkers(points: readonly RoutePoint[]): StairMarker[] {
  const out: StairMarker[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const cur = points[i], next = points[i + 1];
    if (cur.floor === next.floor) continue;
    const toFloor = landingFloor(points, i + 1);
    const fromIdx = FLOOR_ORDER.indexOf(cur.floor as (typeof FLOOR_ORDER)[number]);
    const toIdx = FLOOR_ORDER.indexOf(toFloor as (typeof FLOOR_ORDER)[number]);
    if (fromIdx === -1 || toIdx === -1) continue; // the gym has no floor crossing
    out.push({ kind: 'stairs', direction: toIdx < fromIdx ? 'up' : 'down', point: cur, toFloor, pointIndex: i });
  }
  return out;
}

/**
 * An arrival marker at the point each of `stops` was reached — `points`' own
 * `stopIndex` tags, set by {@link routeTo}. Excludes the last stop (the
 * destination) unless `includeLast`: the destination is otherwise marked by
 * selection (its own highlight and info panel), not a dot here — the print
 * sheet relies on that exclusion to show its own, separately-worded arrival
 * line exactly once, never passing `includeLast`; the on-screen legend/3D
 * markers do, so a multi-stop tour's last room gets the same "arrived"
 * marker every earlier stop already does, for a consistent reveal.
 */
export function stopMarkers(points: readonly RoutePoint[], stops: readonly string[], includeLast = false): StopMarker[] {
  const out: StopMarker[] = [];
  const lastIndex = stops.length - 1;
  points.forEach((point, pointIndex) => {
    if (point.stopIndex === undefined) return;
    if (point.stopIndex === lastIndex && !includeLast) return;
    out.push({ kind: 'stop', room: stops[point.stopIndex], point, pointIndex, arriving: pointIndex !== 0 });
  });
  return out;
}

/** All markers of a route, in the order you'd walk past them. */
export function routeMarkers(points: readonly RoutePoint[], stops: readonly string[], includeLastStop = false): RouteMarker[] {
  return [...turnMarkers(points), ...stairMarkers(points), ...stopMarkers(points, stops, includeLastStop)].sort((a, b) => a.pointIndex - b.pointIndex);
}

// A categorical palette distinct from the route's own colour (`#2ecc71` in
// `scene/viewer.ts`) and from the start's red, cycled by position along the route.
const MARKER_COLOURS = ['#3498db', '#e67e22', '#9b59b6', '#a29bfe', '#1abc9c', '#f1c40f', '#e84393', '#74b9ff'];

/** The route's start, a bigger dot in a red no marker uses (spec model3d/room-navigation). */
export const START_COLOUR = '#e74c3c';

/** The colour a marker is drawn in, stable for a given position along the route. */
export function markerColour(index: number): string {
  return MARKER_COLOURS[index % MARKER_COLOURS.length];
}

// The route tube's own colour, cycled per leg (one stretch per consecutive
// pair of stops) so a multi-stop tour reads as a sequence of visibly
// different legs instead of one continuous line with no sense of progress.
// The first leg keeps the plain green a single-destination route has always
// used, so that still-common case looks exactly as it did before. Avoids the
// start's red and, so a newly-highlighted visited room (HIGHLIGHT_COLOUR,
// `scene/materials.ts`) is never mistaken for the line leading to it, yellow.
const ROUTE_LEG_COLOURS = ['#2ecc71', '#3498db', '#e67e22', '#9b59b6', '#1abc9c', '#e84393', '#0984e3', '#d35400'];

/** The route tube's colour for `leg` (0 = building entrance → first stop), stable for a given leg. */
export function legColour(leg: number): string {
  return ROUTE_LEG_COLOURS[leg % ROUTE_LEG_COLOURS.length];
}
