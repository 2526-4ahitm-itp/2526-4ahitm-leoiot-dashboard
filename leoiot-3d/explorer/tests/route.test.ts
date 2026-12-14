import { describe, expect, it } from 'vitest';
import { FLOOR_WAYPOINTS, GYM_ENTRANCE } from '../src/nav/legacyData';
import { routeSegments, routeTo, type RoutePoint } from '../src/nav/route';
import { FLOOR_Y, ROOM_POSITIONS } from '../src/nav/room-positions.generated';

function visits(points: { x: number; z: number }[], target: { x: number; z: number }, tolerance = 0.5): boolean {
  return points.some((p) => Math.abs(p.x - target.x) < tolerance && Math.abs(p.z - target.z) < tolerance);
}

describe('routeTo: ground floor', () => {
  it('passes through the Aula start point before reaching the room', () => {
    const result = routeTo(['E07']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points[0]).toMatchObject({ x: FLOOR_WAYPOINTS.E!.start.x, z: FLOOR_WAYPOINTS.E!.start.z });
  });
});

describe('routeTo: multi-floor', () => {
  it('climbs via both floors\' stairs waypoints in order (same x/z, different height)', () => {
    const result = routeTo(['203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const groundY = FLOOR_Y.E, targetY = FLOOR_Y['2'];
    const groundIdx = result.points.findIndex((p) => Math.abs(p.y - groundY) < 1e-6 && Math.abs(p.x - FLOOR_WAYPOINTS.E!.stairs.x) < 1e-6);
    const targetIdx = result.points.findIndex((p) => Math.abs(p.y - targetY) < 1e-6 && Math.abs(p.x - FLOOR_WAYPOINTS['2']!.stairs.x) < 1e-6);
    expect(groundIdx).toBeGreaterThanOrEqual(0);
    expect(targetIdx).toBeGreaterThan(groundIdx);
  });

  it('goes via the target floor\'s own start point after climbing', () => {
    const result = routeTo(['203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const start2 = FLOOR_WAYPOINTS['2']!.start;
    expect(result.points.some((p) => Math.abs(p.x - start2.x) < 1e-6 && Math.abs(p.z - start2.z) < 1e-6)).toBe(true);
  });
});

describe('routeTo: real corridor adjacency (model3d-room-navigation design.md D7)', () => {
  // U05/U08 are near the west wing: the only way there is via Intersection_one
  // then Intersection_two, per CORRIDOR_ADJACENCY. A route that reaches Two
  // without visiting One first would mean it jumped a connection that isn't
  // real — exactly the bug this adjacency graph replaced.
  it('reaches Intersection_two only after Intersection_one', () => {
    for (const room of ['U05', 'U08']) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      const one = FLOOR_WAYPOINTS.U!.intersections[0];
      const two = FLOOR_WAYPOINTS.U!.intersections[1];
      const oneIdx = result.points.findIndex((p) => Math.abs(p.x - one.x) < 1e-6 && Math.abs(p.z - one.z) < 1e-6);
      const twoIdx = result.points.findIndex((p) => Math.abs(p.x - two.x) < 1e-6 && Math.abs(p.z - two.z) < 1e-6);
      expect(oneIdx, room).toBeGreaterThanOrEqual(0);
      expect(twoIdx, room).toBeGreaterThan(oneIdx);
    }
  });

  it('a room near the east wing reaches it via Intersection_five/four without needing one/two', () => {
    const result = routeTo(['U84']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const four = FLOOR_WAYPOINTS.U!.intersections[3];
    expect(result.points.some((p) => Math.abs(p.x - four.x) < 1e-6 && Math.abs(p.z - four.z) < 1e-6)).toBe(true);
  });

  // U85/U86 sit on the spur that meets the main corridor at Intersection_three
  // (x ≈ -50.6). The door used to connect straight to whichever real graph
  // node was raw-distance-nearest to it — for these two that was
  // Intersection_two, far across open space, skipping Intersection_three even
  // though it is the real corner. Fixed by snapping the door to the projected
  // point on the nearest edge, connected to that edge's own endpoints at
  // their real sub-segment distance, instead of to both endpoints directly.
  it('U85 and U86 reach their door via Intersection_three, not straight from Intersection_two', () => {
    const three = FLOOR_WAYPOINTS.U!.intersections[2];
    for (const room of ['U85', 'U86']) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      expect(result.points.some((p) => Math.abs(p.x - three.x) < 1e-6 && Math.abs(p.z - three.z) < 1e-6), room).toBe(true);
    }
  });
});

describe('routeTo: floor 2, reported defect (231/228 and 230/229)', () => {
  // 228-231 are two "rows" of rooms east of the ring: 227/228/229 open onto
  // the ring corridor (z ≈ -13.9), 230/231 sit directly behind 228/229 on a
  // separate corridor spur (z ≈ -22.7) the SEGMENTS list never had a line
  // for. Routing via that list's "nearest hallway centreline" projected
  // 230/231's door onto the ring instead — almost exactly on top of
  // 229/228's own door — so the path visited that door before doubling back
  // to the real room. Fixed by routing to each room's own centre and letting
  // the real corridor-adjacency graph find its door, rather than first
  // routing to a point computed from the incomplete SEGMENTS list.
  it('route to 231 does not visit 228, and route to 230 does not visit 229', () => {
    const r231 = routeTo(['231']);
    const r230 = routeTo(['230']);
    expect(r231.ok).toBe(true);
    expect(r230.ok).toBe(true);
    if (!r231.ok || !r230.ok) return;
    expect(visits(r231.points, ROOM_POSITIONS['228'])).toBe(false);
    expect(visits(r230.points, ROOM_POSITIONS['229'])).toBe(false);
  });

  it('route to 228 does not visit 231, and route to 229 does not visit 230', () => {
    const r228 = routeTo(['228']);
    const r229 = routeTo(['229']);
    expect(r228.ok).toBe(true);
    expect(r229.ok).toBe(true);
    if (!r228.ok || !r229.ok) return;
    expect(visits(r228.points, ROOM_POSITIONS['231'])).toBe(false);
    expect(visits(r229.points, ROOM_POSITIONS['230'])).toBe(false);
  });

  it('231 and 230 end at their own centre, reached from the real z ≈ -22.7 corridor spur', () => {
    for (const room of ['230', '231']) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      const last = result.points[result.points.length - 1];
      expect(last.x, room).toBeCloseTo(ROOM_POSITIONS[room].x);
      expect(last.z, room).toBeCloseTo(ROOM_POSITIONS[room].z);
      const approach = result.points[result.points.length - 2];
      expect(approach.z, room).toBeCloseTo(-22.729476928710938, 1);
    }
  });
});

describe('routeTo: south wing (E71/213-218/251-254)', () => {
  // The south wing (legacy SEGMENTS "South1", x ≈ -11.15, z 5.1 to 70) had no
  // node in CORRIDOR_ADJACENCY at all, so every room along it snapped to
  // whichever real edge was nearest — start--Intersection_one, clamped to
  // Intersection_one itself — and cut diagonally across open space from
  // there instead of walking down the actual hallway. Fixed by adding a
  // south_wing waypoint, connected to Intersection_one, standing in for that
  // real corridor.
  it('reaches Intersection_one, then walks down the corridor before turning into the room', () => {
    for (const [room, floor] of [
      ['E71', 'E'],
      ['E73', 'E'],
      ['213', '2'],
      ['251', '2'],
      ['253', '2'],
    ] as const) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      const one = FLOOR_WAYPOINTS[floor]!.intersections[0];
      const oneIdx = result.points.findIndex((p) => Math.abs(p.x - one.x) < 1e-6 && Math.abs(p.z - one.z) < 1e-6);
      expect(oneIdx, room).toBeGreaterThanOrEqual(0);
      // The point right after Intersection_one is further down the same
      // corridor (same x as Intersection_one, not a diagonal jump to the room).
      const afterOne = result.points[oneIdx + 1];
      expect(afterOne.x, room).toBeCloseTo(one.x);
      expect(afterOne.z, room).not.toBeCloseTo(one.z);
    }
  });

  it('two rooms further apart along the wing do not pass through each other', () => {
    const r71 = routeTo(['E71']);
    const r73 = routeTo(['E73']);
    expect(r71.ok).toBe(true);
    expect(r73.ok).toBe(true);
    if (!r71.ok || !r73.ok) return;
    expect(visits(r71.points, ROOM_POSITIONS['E73'])).toBe(false);
    expect(visits(r73.points, ROOM_POSITIONS['E71'])).toBe(false);
  });
});

describe('routeTo: west wing (E07-11/104-109), double-loaded corridor', () => {
  // The west wing (legacy SEGMENTS "WestW", x -70 to -11.15, z 5.1) had no
  // node in CORRIDOR_ADJACENCY either, so these rooms snapped straight to
  // Intersection_one too and cut diagonally from there. Rooms sit on both
  // sides of the real corridor (e.g. E09 at z ≈ -3.6, E10 at z ≈ 13.8, a
  // normal double-loaded hallway) — fixed the same way as the south wing,
  // with one west_wing waypoint serving both rows.
  it('reaches Intersection_one, then walks down the corridor before turning into the room, on either side', () => {
    for (const [room, floor] of [
      ['E07', 'E'],
      ['E09', 'E'],
      ['E10', 'E'],
      ['E11', 'E'],
      ['105', '1'],
      ['108', '1'],
    ] as const) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      const one = FLOOR_WAYPOINTS[floor]!.intersections[0];
      const oneIdx = result.points.findIndex((p) => Math.abs(p.x - one.x) < 1e-6 && Math.abs(p.z - one.z) < 1e-6);
      expect(oneIdx, room).toBeGreaterThanOrEqual(0);
      // The point right after Intersection_one is further along the same
      // corridor (same z as Intersection_one, not a diagonal jump to the room).
      const afterOne = result.points[oneIdx + 1];
      expect(afterOne.z, room).toBeCloseTo(one.z);
      expect(afterOne.x, room).not.toBeCloseTo(one.x);
    }
  });

  it('rooms on opposite sides of the corridor do not pass through each other', () => {
    const r09 = routeTo(['E09']);
    const r10 = routeTo(['E10']);
    expect(r09.ok).toBe(true);
    expect(r10.ok).toBe(true);
    if (!r09.ok || !r10.ok) return;
    expect(visits(r09.points, ROOM_POSITIONS['E10'])).toBe(false);
    expect(visits(r10.points, ROOM_POSITIONS['E09'])).toBe(false);
  });
});

describe('routeTo: north wing (142-148, floor 1 only; 237/239/241, floor 2), double-loaded corridor', () => {
  // A corridor the same shape as U's own north extension, but never named in
  // CORRIDOR_ADJACENCY for the upper floors: straight north from
  // Intersection_two, with rooms on both sides (142/143 at x ≈ 24.8 east,
  // 144-148 at x ≈ 5-7.6 west — almost symmetric around Intersection_two's
  // own x). Without it these rooms snapped straight onto Intersection_two and
  // cut diagonally from there, same as the south/west wing defects.
  it('reaches Intersection_two, then walks north up the corridor before turning into the room', () => {
    for (const [room, floor] of [
      ['142', '1'],
      ['144', '1'],
      ['146', '1'],
      ['237', '2'],
      ['239', '2'],
    ] as const) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      const two = FLOOR_WAYPOINTS[floor]!.intersections[1];
      const twoIdx = result.points.findIndex((p) => Math.abs(p.x - two.x) < 1e-6 && Math.abs(p.z - two.z) < 1e-6);
      expect(twoIdx, room).toBeGreaterThanOrEqual(0);
      // The point right after Intersection_two is further north along the
      // same corridor (same x as Intersection_two, not a diagonal jump).
      const afterTwo = result.points[twoIdx + 1];
      expect(afterTwo.x, room).toBeCloseTo(two.x);
      expect(afterTwo.z, room).not.toBeCloseTo(two.z);
    }
  });

  it('rooms on opposite sides of the corridor do not pass through each other', () => {
    const r142 = routeTo(['142']);
    const r145 = routeTo(['145']);
    expect(r142.ok).toBe(true);
    expect(r145.ok).toBe(true);
    if (!r142.ok || !r145.ok) return;
    expect(visits(r142.points, ROOM_POSITIONS['145'])).toBe(false);
    expect(visits(r145.points, ROOM_POSITIONS['142'])).toBe(false);
  });
});

describe('routeTo: gym', () => {
  it('starts at the gym entrance for every gym room', () => {
    for (const room of ['T1', 'T2', 'T3', 'T4', 'T6', 'T19']) {
      const result = routeTo([room]);
      expect(result.ok, room).toBe(true);
      if (!result.ok) continue;
      expect(result.points[0].x, room).toBeCloseTo(GYM_ENTRANCE.x);
      expect(result.points[0].z, room).toBeCloseTo(GYM_ENTRANCE.z);
    }
  });
});

describe('routeTo: unknown room', () => {
  it('names the unknown room in the result', () => {
    expect(routeTo(['NoSuchRoom'])).toEqual({ ok: false, reason: 'unknown-room', room: 'NoSuchRoom' });
  });

  it('an unknown stop among several is rejected before computing any leg', () => {
    expect(routeTo(['105', 'NoSuchRoom'])).toEqual({ ok: false, reason: 'unknown-room', room: 'NoSuchRoom' });
  });
});

describe('routeTo: multi-stop, main floors', () => {
  it('reaches the first stop, tagged with its stop index, before continuing to the second', () => {
    const result = routeTo(['105', '203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const firstStopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    const secondStopIdx = result.points.findIndex((p) => p.stopIndex === 1);
    expect(firstStopIdx).toBeGreaterThanOrEqual(0);
    expect(secondStopIdx).toBeGreaterThan(firstStopIdx);
    expect(result.points[firstStopIdx]).toMatchObject({ x: ROOM_POSITIONS['105'].x, z: ROOM_POSITIONS['105'].z });
    expect(result.points[secondStopIdx]).toMatchObject({ x: ROOM_POSITIONS['203'].x, z: ROOM_POSITIONS['203'].z });
  });

  it('the second leg continues from the first stop, not the building entrance again', () => {
    const result = routeTo(['105', '203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const firstStopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    const after = result.points[firstStopIdx + 1];
    const atEntrance = Math.abs(after.x - FLOOR_WAYPOINTS.E!.start.x) < 1 && Math.abs(after.z - FLOOR_WAYPOINTS.E!.start.z) < 1;
    expect(atEntrance).toBe(false);
  });

  // Both ends of a leg snap onto the graph through the same function
  // (shortestPathBetweenPoints -> snapOntoGraph), which always projects a
  // given (point, floor) onto the same corridor edge regardless of which
  // end of the search asked for it. Arriving at a stop and immediately
  // starting the next leg from it used to re-approach that exact same
  // projected point a second time — visibly backtracking over it — before
  // continuing on. The fix must remove exactly that pair, no more: a leg's
  // real waypoints beyond it (e.g. walking back out of a dead-end spur) may
  // legitimately retrace the leg before it, and those aren't an artifact.
  it('does not backtrack over the same corridor point when leaving a stop', () => {
    const result = routeTo(['105', '203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const stopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    const before = result.points[stopIdx - 1];
    const after = result.points[stopIdx + 1];
    // The point right before reaching the stop and the point right after leaving it
    // must not be the same point re-approached — that's exactly the backtrack.
    const sameSpot = before.floor === after.floor && Math.abs(before.x - after.x) < 1e-6 && Math.abs(before.z - after.z) < 1e-6;
    expect(sameSpot).toBe(false);
  });

  it('still reaches the second stop\'s own floor via the real stairs, not a cut straight from the first stop', () => {
    const result = routeTo(['105', '203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const stairs1 = FLOOR_WAYPOINTS['1']!.stairs;
    const stopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    const stairsIdx = result.points.findIndex(
      (p, i) => i > stopIdx && p.floor === '1' && Math.abs(p.x - stairs1.x) < 1e-6 && Math.abs(p.z - stairs1.z) < 1e-6,
    );
    expect(stairsIdx).toBeGreaterThan(stopIdx);
  });

  // The same U85/U86 geometry the single-destination fix above covers (door
  // snapped onto the real nearest edge, not straight to a raw-distance-nearest
  // endpoint), now exercised on the *start* side of a second leg instead of
  // the destination side of a first one.
  it('a leg starting at U85 still reaches Intersection_three before continuing, not a straight cut to Intersection_two', () => {
    const three = FLOOR_WAYPOINTS.U!.intersections[2];
    const result = routeTo(['U85', 'U05']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const firstStopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    expect(firstStopIdx).toBeGreaterThanOrEqual(0);
    const threeIdx = result.points.findIndex((p, i) => i > firstStopIdx && Math.abs(p.x - three.x) < 1e-6 && Math.abs(p.z - three.z) < 1e-6);
    expect(threeIdx).toBeGreaterThan(firstStopIdx);
  });
});

describe('routeTo: multi-stop, gym', () => {
  it('starts the first leg at the gym entrance and continues the second from the first stop, not the entrance again', () => {
    const result = routeTo(['T19', 'T4']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points[0].x).toBeCloseTo(GYM_ENTRANCE.x);
    expect(result.points[0].z).toBeCloseTo(GYM_ENTRANCE.z);
    const firstStopIdx = result.points.findIndex((p) => p.stopIndex === 0);
    expect(firstStopIdx).toBeGreaterThanOrEqual(0);
    expect(result.points[firstStopIdx]).toMatchObject({ x: ROOM_POSITIONS['T19'].x, z: ROOM_POSITIONS['T19'].z });
    const after = result.points[firstStopIdx + 1];
    const atEntrance = Math.abs(after.x - GYM_ENTRANCE.x) < 1 && Math.abs(after.z - GYM_ENTRANCE.z) < 1;
    expect(atEntrance).toBe(false);
    const last = result.points[result.points.length - 1];
    expect(last).toMatchObject({ x: ROOM_POSITIONS['T4'].x, z: ROOM_POSITIONS['T4'].z, stopIndex: 1 });
  });
});

describe('routeTo: an itinerary cannot mix the gym with the rest of the building', () => {
  it('rejects mixing a gym room with a main-building room, in either order', () => {
    expect(routeTo(['105', 'T19'])).toEqual({ ok: false, reason: 'mixed-gym' });
    expect(routeTo(['T19', '105'])).toEqual({ ok: false, reason: 'mixed-gym' });
  });

  it('several stops entirely within the gym are fine', () => {
    expect(routeTo(['T19', 'T4']).ok).toBe(true);
  });
});

describe('routeSegments', () => {
  function p(floor: RoutePoint['floor'], stopIndex?: number): RoutePoint {
    return { x: 0, y: 0, z: 0, floor, stopIndex };
  }

  it('one segment per floor crossing, within a single leg', () => {
    const points = [p('E'), p('E'), p('1'), p('1'), p('1', 0)];
    expect(routeSegments(points)).toEqual([
      { floor: 'E', leg: 0, count: 2 },
      { floor: '1', leg: 0, count: 3 },
    ]);
  });

  // The exact shape a two-stop route leaves behind when both legs touch the
  // same floor: leg 0 arrives at the stop on floor 1 (via E), leg 1 departs
  // from that same floor 1 point towards floor 2. Two different legs on the
  // same floor must never collapse into one segment — that's what let
  // "step back" show the wrong leg's path on a shared floor.
  it('a floor visited by two different legs is two segments, not one', () => {
    const points = [
      p('E'),
      p('1'), // leg 0 climbs to floor 1
      p('1', 0), // leg 0 reaches the first stop, still floor 1
      p('1'), // leg 1 continues on floor 1
      p('2', 1), // leg 1 climbs to floor 2 and reaches the second stop
    ];
    expect(routeSegments(points)).toEqual([
      { floor: 'E', leg: 0, count: 1 },
      { floor: '1', leg: 0, count: 2 },
      { floor: '1', leg: 1, count: 1 },
      { floor: '2', leg: 1, count: 1 },
    ]);
  });

  it('a route with no stop at all (one leg) never splits on leg, only on floor', () => {
    const points = [p('E'), p('E'), p('1', 0)];
    expect(routeSegments(points)).toEqual([
      { floor: 'E', leg: 0, count: 2 },
      { floor: '1', leg: 0, count: 1 },
    ]);
  });

  it('matches the real route shape for a two-stop itinerary across floors (105 then 203)', () => {
    const result = routeTo(['105', '203']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const segments = routeSegments(result.points);
    // Every segment but the last switches floor or leg from the one before it — no two
    // consecutive segments share both, which is exactly what makes each one a real step.
    for (let i = 1; i < segments.length; i++) {
      const same = segments[i].floor === segments[i - 1].floor && segments[i].leg === segments[i - 1].leg;
      expect(same, `segments[${i - 1}] and [${i}]`).toBe(false);
    }
    // The last segment is leg 1 (the second, and only other, leg) and ends the route.
    expect(segments[segments.length - 1].leg).toBe(1);
    // floor 1 appears for both legs (105's own floor), each its own segment.
    const floor1Legs = segments.filter((s) => s.floor === '1').map((s) => s.leg);
    expect(floor1Legs).toEqual([0, 1]);
  });
});
