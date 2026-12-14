// Corridor navigation (spec model3d/room-navigation). The gym (T) still
// matches legacy's own greedy-walk behaviour (src/nav/legacyData.ts —
// read-only reference re-typed as data, never imported). The main floors
// (U/E/1/2) instead do a real shortest-path search over an explicit
// waypoint adjacency graph described directly by the project owner from
// `waypoints.gltf` — two earlier attempts to *infer* which waypoints
// connect (nearest-unconstrained-waypoint, then proximity-to-hallway-segment)
// each produced at least one real connection wrong, including routes that
// skipped a real intermediate waypoint entirely.

import { floorOf, FLOOR_ORDER, type FloorId } from '../core/rooms';
import {
  CORRIDOR_ADJACENCY,
  FLOOR_WAYPOINTS,
  GYM_ENTRANCE,
  GYM_INTERSECTIONS,
  SEGMENTS,
  STAIR_ADJACENCY,
  type Segment,
  type Waypoint,
} from './legacyData';
import { FLOOR_Y, ROOM_POSITIONS } from './room-positions.generated';

export interface WorldPoint {
  x: number;
  y: number;
  z: number;
}

/** A point of a drawn route, tagged with the floor it's on and, if it's exactly where a stop was reached, that stop's index into the routed list (every stop, including the last/destination). */
export interface RoutePoint extends WorldPoint {
  floor: FloorId;
  stopIndex?: number;
}

export type RouteResult =
  | { ok: true; points: RoutePoint[] }
  | { ok: false; reason: 'unknown-room'; room: string }
  | { ok: false; reason: 'mixed-gym' };

/** One run of `points` per maximal stretch on the same floor, in walked order — a floor visited more than once on a multi-stop tour (crossed, left, then crossed again later) gets its own separate run back each time, never merged with an earlier visit. */
export interface RouteFloorRun {
  readonly floor: FloorId;
  readonly points: RoutePoint[];
}

export function routeFloorRuns(points: readonly RoutePoint[]): RouteFloorRun[] {
  const runs: RouteFloorRun[] = [];
  for (const p of points) {
    const last = runs[runs.length - 1];
    if (last && last.floor === p.floor) last.points.push(p);
    else runs.push({ floor: p.floor, points: [p] });
  }
  return runs;
}

/** The floors a route crosses, in the order it crosses them (e.g. `['E', '1', '2']`) — a floor visited more than once appears again each time, see {@link routeFloorRuns}. */
export function routeFloors(points: readonly RoutePoint[]): FloorId[] {
  return routeFloorRuns(points).map((run) => run.floor);
}

/** One run of `points` that shares both a floor and a leg (the stop before it reached, via `stopIndex`), with how many points fall in it. */
export interface RouteSegment {
  readonly floor: FloorId;
  readonly leg: number;
  readonly count: number;
}

/**
 * `points` split into one segment per floor *or* leg change, whichever
 * comes first — so a floor visited by two different legs (arriving via one,
 * departing via the next, at the same stop) is always two segments, never
 * one continuous run. This is the one sequence a route's "step
 * forward"/"step back" controls move through: each segment is exactly one
 * step, whether it represents a new floor, a confirmed arrival, or both at
 * once.
 */
export function routeSegments(points: readonly RoutePoint[]): RouteSegment[] {
  const segments: RouteSegment[] = [];
  let leg = 0;
  for (const p of points) {
    const last = segments[segments.length - 1];
    if (last && last.floor === p.floor && last.leg === leg) segments[segments.length - 1] = { ...last, count: last.count + 1 };
    else segments.push({ floor: p.floor, leg, count: 1 });
    if (p.stopIndex !== undefined) leg++;
  }
  return segments;
}

/**
 * Whether `floor` is part of what's on screen when a floor view shows `view`
 * — following the same "that floor and everything beneath it" stacking rule
 * the floor views themselves use (spec model3d/building-viewer), so a
 * route's upper floors reveal themselves one at a time as the user moves up
 * through the building, instead of a multi-floor route's whole length being
 * drawn at once regardless of which single floor is actually on screen.
 */
export function isFloorVisible(floor: FloorId, view: FloorId | 'full'): boolean {
  if (view === 'T') return floor === 'T';
  if (floor === 'T') return false;
  if (view === 'full') return true;
  const from = FLOOR_ORDER.indexOf(view);
  return from !== -1 && FLOOR_ORDER.indexOf(floor) >= from;
}

/** The portion of a route visible when a floor view shows `view` — see {@link isFloorVisible}. */
export function visibleRoutePoints(points: readonly RoutePoint[], view: FloorId | 'full'): RoutePoint[] {
  return points.filter((p) => isFloorVisible(p.floor, view));
}

interface RouteWaypoint extends Waypoint {
  y: number;
  isDoor?: boolean;
  isHallway?: boolean;
}

function dist(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function segmentScopeMatches(seg: Segment, floor: FloorId): boolean {
  if (seg.floors === 'all') return true;
  if (seg.floors === 'upper') return floor !== 'U' && floor !== 'T';
  if (seg.floors === 'U') return floor === 'U';
  if (seg.floors === 'T') return floor === 'T';
  return false;
}

/** Snaps a room's centre to the nearest point on the hallway centreline it actually opens onto. */
function doorPointFor(floor: FloorId, endCenter: { x: number; z: number }): { x: number; z: number } {
  const activeSegs = SEGMENTS.filter((s) => segmentScopeMatches(s, floor));
  let minDist = Infinity;
  let point = { x: 0, z: 0 };
  for (const seg of activeSegs) {
    let px: number, pz: number;
    if (seg.type === 'H') {
      const xMin = Math.min(seg.x1, seg.x2), xMax = Math.max(seg.x1, seg.x2);
      px = Math.max(xMin, Math.min(xMax, endCenter.x));
      pz = seg.z1;
    } else {
      const zMin = Math.min(seg.z1, seg.z2), zMax = Math.max(seg.z1, seg.z2);
      px = seg.x1;
      pz = Math.max(zMin, Math.min(zMax, endCenter.z));
    }
    const d = dist(endCenter, { x: px, z: pz });
    if (d < minDist) {
      minDist = d;
      point = { x: px, z: pz };
    }
  }
  return point;
}

/** One greedy step: among the unvisited waypoints that get closer to `dest`, the nearest one. */
function pickNext(
  waypoints: RouteWaypoint[],
  visited: Set<string>,
  current: { x: number; z: number },
  dest: { x: number; z: number },
  filter?: (wp: RouteWaypoint) => boolean,
): RouteWaypoint | null {
  let best: RouteWaypoint | null = null;
  let bestScore = Infinity;
  const currentToDest = dist(current, dest);
  for (const wp of waypoints) {
    if (visited.has(wp.name)) continue;
    if (filter && !filter(wp)) continue;
    const remaining = dist(wp, dest);
    if (remaining >= currentToDest) continue;
    const distToWP = dist(wp, current);
    if (distToWP < bestScore) {
      bestScore = distToWP;
      best = wp;
    }
  }
  return best;
}

function buildFloorWaypoints(
  start: Waypoint | undefined,
  stairs: Waypoint | undefined,
  intersections: Waypoint[],
  y: number,
  doorPoint: { x: number; z: number },
  doorName: string,
  includeStart: boolean,
): RouteWaypoint[] {
  const out: RouteWaypoint[] = [];
  if (start && includeStart) out.push({ ...start, y });
  for (const i of intersections) out.push({ ...i, y, isHallway: true });
  if (stairs) out.push({ ...stairs, y, isHallway: true });
  out.push({ name: doorName, x: doorPoint.x, y, z: doorPoint.z, isDoor: true });
  return out;
}

// --- Main floors (U/E/1/2): real shortest-path search over the explicit ---
// --- waypoint adjacency graph (CORRIDOR_ADJACENCY/STAIR_ADJACENCY). -------

const CLIMB_COST = 8;

interface GraphNode {
  floor: FloorId;
  name: string;
  x: number;
  z: number;
}

const MAIN_FLOORS: FloorId[] = ['U', 'E', '1', '2'];

function buildGraph(): { nodes: Map<string, GraphNode>; edges: Map<string, Map<string, number>> } {
  const nodes = new Map<string, GraphNode>();
  for (const floor of MAIN_FLOORS) {
    const fw = FLOOR_WAYPOINTS[floor]!;
    for (const wp of [fw.start, fw.stairs, ...fw.intersections]) nodes.set(wp.name, { floor, name: wp.name, x: wp.x, z: wp.z });
  }
  const edges = new Map<string, Map<string, number>>();
  function addEdge(a: string, b: string, cost: number): void {
    if (!nodes.has(a) || !nodes.has(b)) return;
    if (!edges.has(a)) edges.set(a, new Map());
    if (!edges.has(b)) edges.set(b, new Map());
    edges.get(a)!.set(b, cost);
    edges.get(b)!.set(a, cost);
  }
  for (const [a, b] of CORRIDOR_ADJACENCY) addEdge(a, b, dist(nodes.get(a)!, nodes.get(b)!));
  for (const [lo, hi] of STAIR_ADJACENCY) {
    const a = FLOOR_WAYPOINTS[lo]!.stairs, b = FLOOR_WAYPOINTS[hi]!.stairs;
    addEdge(a.name, b.name, dist(a, b) + CLIMB_COST);
  }
  return { nodes, edges };
}

const GRAPH = buildGraph();

/** Nearest point on the segment a-b to p, clamped to the segment, with that point and its distance. */
function projectOntoLine(
  p: { x: number; z: number },
  a: { x: number; z: number },
  b: { x: number; z: number },
): { point: { x: number; z: number }; distance: number } {
  const dx = b.x - a.x, dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const point = { x: a.x + t * dx, z: a.z + t * dz };
  return { point, distance: dist(p, point) };
}

/** A named graph node (start/end there exactly), or an arbitrary point on one of its floors to snap onto the graph. */
type PathEnd = { name: string } | { point: { x: number; z: number }; floor: FloorId };

function pathEndWorld(end: PathEnd): { x: number; z: number; floor: FloorId } {
  if ('name' in end) {
    const n = GRAPH.nodes.get(end.name)!;
    return { x: n.x, z: n.z, floor: n.floor };
  }
  return { x: end.point.x, z: end.point.z, floor: end.floor };
}

/**
 * Adds `end` to `nodes`/`edges` and returns its graph name — the node's own
 * name unchanged if it's already a named waypoint, or `label`, a synthetic
 * node snapped onto the nearest real corridor edge on its floor, at the
 * point it actually meets that edge — not connected straight to the edge's
 * two endpoints at their raw straight-line distance. That would leave a
 * shortcut: going straight from an endpoint is always at least as short as
 * going the long way around via the other endpoint first (triangle
 * inequality), so Dijkstra could skip a real intermediate waypoint entirely
 * and cut across open space to reach it (the U85/U86 defect — a door
 * connected straight to Intersection_two, skipping Intersection_three, even
 * though Intersection_three was "the nearer edge endpoint").
 */
function snapOntoGraph(
  end: PathEnd,
  label: string,
  nodes: Map<string, GraphNode>,
  connect: (a: string, b: string, cost: number) => void,
): string {
  if ('name' in end) return end.name;
  const { point, floor } = end;
  nodes.set(label, { floor, name: label, x: point.x, z: point.z });

  let nearestEdge: [GraphNode, GraphNode] | null = null;
  let nearestEdgeDist = Infinity;
  let nearestProjection: { x: number; z: number } | null = null;
  const seen = new Set<string>();
  for (const [a, neighbours] of GRAPH.edges) {
    const nodeA = nodes.get(a);
    if (!nodeA || nodeA.floor !== floor) continue;
    for (const b of neighbours.keys()) {
      const pairKey = [a, b].sort().join('|');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);
      const nodeB = nodes.get(b);
      if (!nodeB || nodeB.floor !== floor) continue;
      const projected = projectOntoLine(point, nodeA, nodeB);
      if (projected.distance < nearestEdgeDist) {
        nearestEdgeDist = projected.distance;
        nearestEdge = [nodeA, nodeB];
        nearestProjection = projected.point;
      }
    }
  }

  if (nearestEdge && nearestProjection) {
    const [a, b] = nearestEdge;
    const approach = `${label}_approach`;
    nodes.set(approach, { floor, name: approach, x: nearestProjection.x, z: nearestProjection.z });
    connect(approach, a.name, dist(nearestProjection, a));
    connect(approach, b.name, dist(nearestProjection, b));
    connect(approach, label, nearestEdgeDist);
  } else {
    const endpoints = [...nodes.values()].filter((n) => n.floor === floor && n.name !== label).sort((x, y) => dist(point, x) - dist(point, y)).slice(0, 2);
    for (const n of endpoints) connect(label, n.name, dist(point, n));
  }
  return label;
}

/** Dijkstra between two graph ends, each either a named waypoint or a point snapped onto the graph (see {@link snapOntoGraph}). */
function shortestPathBetweenPoints(start: PathEnd, end: PathEnd): GraphNode[] | null {
  const nodes = new Map(GRAPH.nodes);
  const edges = new Map<string, Map<string, number>>();
  for (const [k, m] of GRAPH.edges) edges.set(k, new Map(m));
  function connect(a: string, b: string, cost: number): void {
    if (!edges.has(a)) edges.set(a, new Map());
    if (!edges.has(b)) edges.set(b, new Map());
    edges.get(a)!.set(b, cost);
    edges.get(b)!.set(a, cost);
  }

  const startName = snapOntoGraph(start, '__start__', nodes, connect);
  const endName = snapOntoGraph(end, '__end__', nodes, connect);
  if (!edges.has(startName)) edges.set(startName, new Map());
  if (!edges.has(endName)) edges.set(endName, new Map());

  const distTo = new Map<string, number>([[startName, 0]]);
  const prev = new Map<string, string>();
  const visited = new Set<string>();
  for (;;) {
    let u: string | null = null, best = Infinity;
    for (const [name, d] of distTo) {
      if (!visited.has(name) && d < best) { best = d; u = name; }
    }
    if (u === null || u === endName) break;
    visited.add(u);
    for (const [v, cost] of edges.get(u) ?? []) {
      const alt = best + cost;
      if (alt < (distTo.get(v) ?? Infinity)) {
        distTo.set(v, alt);
        prev.set(v, u);
      }
    }
  }
  if (!distTo.has(endName)) return null;
  const names: string[] = [endName];
  let cur = endName;
  while (cur !== startName) {
    const p = prev.get(cur);
    if (!p) return null;
    names.push(p);
    cur = p;
  }
  names.reverse();
  return names.map((n) => nodes.get(n)!);
}

function routeOnMainFloors(start: PathEnd, floor: FloorId, endCenter: { x: number; z: number }): RoutePoint[] {
  // Snap directly onto the room's own centre, not `doorPointFor`'s point on
  // legacy's hand-picked SEGMENTS list — that list has no line near the
  // corridor spur serving rooms like 228-231 (z ≈ -22.7), so it projected
  // them onto the ring corridor instead, right next to a *different* room's
  // own door (the reported defect: route to 231 visited 228's door first,
  // and 230 visited 229's). snapOntoGraph's own edge-projection against the
  // real CORRIDOR_ADJACENCY graph already finds the correct nearby corridor
  // point; routing to the room's centre directly lets it do that instead of
  // first visiting a wrong, pre-computed point.
  const path = shortestPathBetweenPoints(start, { point: endCenter, floor });
  if (!path) {
    // Shouldn't happen — the graph is fully connected — but never draw nothing.
    const s = pathEndWorld(start);
    return [
      { x: s.x, y: FLOOR_Y[s.floor], z: s.z, floor: s.floor },
      { x: endCenter.x, y: FLOOR_Y[floor], z: endCenter.z, floor },
    ];
  }
  return path.map((n): RoutePoint => ({ x: n.x, y: FLOOR_Y[n.floor], z: n.z, floor: n.floor }));
}

// Legacy's hand-tuned gym routing: which intersections are even considered
// depends on the destination room and, for a couple of rooms, on which
// intersection was visited immediately before — kept exactly as it was.
function gymIntersectionAllowed(wp: RouteWaypoint, room: string, lastName: string | null): boolean {
  if (/intersection_one/i.test(lastName ?? '')) {
    if (room !== 'T19' && !/intersection_(two|three|thirteen)/i.test(wp.name)) return false;
  }
  if (/intersection_(eleven|twelve)/i.test(wp.name) && room !== 'T4') return false;
  if (/intersection_(nine|ten)/i.test(wp.name) && room !== 'T1') return false;
  if (/intersection_thirteen/i.test(wp.name) && room !== 'T6' && room !== 'T3' && room !== 'T4') return false;
  if (/intersection_seven/i.test(wp.name) && room !== 'T11' && room !== 'T10' && room !== 'T13') return false;
  if (/intersection_eight/i.test(wp.name) && room !== 'T10' && room !== 'T13') return false;
  if (/intersection_six/i.test(wp.name) && room !== 'T6') return false;
  return true;
}

/** `start` seeds the walk's own starting position and `visited` set — defaulting to the real gym entrance for a route's first leg; a later leg starts fresh from the previous stop instead, carrying over none of that leg's visited waypoints. */
function routeInGym(room: string, endCenter: { x: number; z: number }, doorPoint: { x: number; z: number }, y: number, start: Waypoint = GYM_ENTRANCE): WorldPoint[] {
  const waypoints = buildFloorWaypoints(start, undefined, GYM_INTERSECTIONS, y, doorPoint, 'door_gym', true);
  const points: WorldPoint[] = [{ x: start.x, y, z: start.z }];
  const visited = new Set<string>([start.name]);
  let current: { x: number; z: number } = start;
  let lastName: string | null = start.name;

  if (room !== 'T2') {
    const intOne = GYM_INTERSECTIONS.find((i) => i.name.toLowerCase().includes('intersection_one'));
    if (intOne) points.push({ x: intOne.x, y, z: intOne.z });
  }
  if (room === 'T6') {
    const intThirteen = GYM_INTERSECTIONS.find((i) => /intersection_thirteen/i.test(i.name));
    if (intThirteen) {
      points.push({ x: intThirteen.x, y, z: intThirteen.z });
      visited.add(intThirteen.name);
      current = intThirteen;
      lastName = intThirteen.name;
    }
  }

  for (;;) {
    if (lastName && /intersection_(nine|ten|eleven|twelve)/i.test(lastName)) {
      points.push({ x: doorPoint.x, y, z: doorPoint.z });
      points.push({ x: endCenter.x, y, z: endCenter.z });
      break;
    }
    const next = pickNext(waypoints, visited, current, doorPoint, (wp) => gymIntersectionAllowed(wp, room, lastName));
    if (!next) break;
    visited.add(next.name);
    current = next;
    lastName = next.name;
    points.push({ x: next.x, y, z: next.z });
    if (next.isDoor) {
      points.push({ x: endCenter.x, y, z: endCenter.z });
      break;
    }
  }

  if (points.length <= 1) {
    points.push({ x: doorPoint.x, y, z: doorPoint.z });
    points.push({ x: endCenter.x, y, z: endCenter.z });
  }
  return points;
}

/** Every room id a navigation route can be drawn to. */
export function knownRooms(): string[] {
  return Object.keys(ROOM_POSITIONS);
}

function stopFloor(room: string): FloorId {
  return floorOf(room) ?? ROOM_POSITIONS[room]!.floor;
}

function stopCentre(room: string): { x: number; z: number } {
  const pos = ROOM_POSITIONS[room]!;
  return { x: pos.x, z: pos.z };
}

/** The start of a gym leg after the first: the previous stop's own position, named uniquely so it doesn't collide with a real waypoint. */
function gymLegStart(prevRoom: string): Waypoint {
  return { name: `${prevRoom}_stop`, ...stopCentre(prevRoom) };
}

/**
 * The corridor route visiting every one of `stops`, in order, starting at
 * the building's main entrance — or, if every stop is a gym room, the gym's
 * entrance instead (a route may not mix the gym with the rest of the
 * building: the gym's waypoints have no modelled connection to
 * `CORRIDOR_ADJACENCY`/`STAIR_ADJACENCY`). Each leg between consecutive
 * stops runs the exact same per-floor algorithm a single-destination route
 * already did, starting from the stop just reached instead of the entrance.
 */
export function routeTo(stops: readonly string[]): RouteResult {
  for (const room of stops) {
    if (!ROOM_POSITIONS[room]) return { ok: false, reason: 'unknown-room', room };
  }
  const gym = stops.map((room) => stopFloor(room) === 'T');
  if (gym.includes(true) && gym.includes(false)) return { ok: false, reason: 'mixed-gym' };

  const points: RoutePoint[] = [];
  for (let i = 0; i < stops.length; i++) {
    const room = stops[i];
    const floor = stopFloor(room);
    const endCenter = stopCentre(room);
    // The gym still uses legacy's own hand-tuned, SEGMENTS-based door point and
    // greedy walk (intentionally out of scope for this fix — see route.ts top
    // comment); the main floors route straight to the room's centre instead.
    const legPoints: RoutePoint[] = gym[i]
      ? routeInGym(room, endCenter, doorPointFor('T', endCenter), FLOOR_Y.T, i === 0 ? GYM_ENTRANCE : gymLegStart(stops[i - 1])).map(
          (p): RoutePoint => ({ ...p, floor: 'T' }),
        )
      : routeOnMainFloors(i === 0 ? { name: FLOOR_WAYPOINTS.E!.start.name } : { point: stopCentre(stops[i - 1]), floor: stopFloor(stops[i - 1]) }, floor, endCenter);
    // Leg i's own first (up to) two points can duplicate leg i-1's last (up
    // to) two, in reverse: both ends snap the same (point, floor) via
    // `snapOntoGraph`, which always produces the same synthetic node for the
    // stop's own exact point and, when an edge was found to project onto,
    // the same "approach" node on it — regardless of which end of the
    // search asked for it. Skip up to that known amount, never more: a
    // leg's real waypoints beyond it may legitimately retrace the one
    // before it (a dead-end room reachable only one way genuinely is walked
    // both in and back out through the same real corridor), and those
    // aren't an artifact to remove — unlike the synthetic pair, they're
    // real waypoints a stairs/turn marker may need to anchor on. Floors are
    // compared too, not just (x, z): every floor's stairs sit at the same
    // (x, z) by design (only the height differs), so two different floors'
    // stairs points would otherwise look identical to this check.
    let overlap = 0;
    while (
      overlap < 2 &&
      overlap < legPoints.length - 1 &&
      overlap < points.length &&
      legPoints[overlap].floor === points[points.length - 1 - overlap].floor &&
      dist(legPoints[overlap], points[points.length - 1 - overlap]) < 1e-6
    ) {
      overlap++;
    }
    const leg = legPoints.slice(overlap);
    for (let j = 0; j < leg.length - 1; j++) points.push(leg[j]);
    points.push({ ...leg[leg.length - 1], stopIndex: i });
  }
  return { ok: true, points };
}
