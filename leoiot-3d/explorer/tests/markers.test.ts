import { describe, expect, it } from 'vitest';
import { legColour, markerColour, routeMarkers, stairMarkers, START_COLOUR, stopMarkers, turnMarkers } from '../src/nav/markers';
import type { RoutePoint } from '../src/nav/route';

function p(x: number, z: number, floor: RoutePoint['floor'] = 'E'): RoutePoint {
  return { x, y: 0, z, floor };
}

describe('turnMarkers', () => {
  it('walking +X then turning to walk +Z is a right turn', () => {
    const points = [p(-1, 0), p(0, 0), p(0, 1)];
    expect(turnMarkers(points)).toEqual([{ kind: 'turn', direction: 'right', point: points[1], pointIndex: 1 }]);
  });

  it('walking +X then turning to walk -Z is a left turn', () => {
    const points = [p(-1, 0), p(0, 0), p(0, -1)];
    expect(turnMarkers(points)).toEqual([{ kind: 'turn', direction: 'left', point: points[1], pointIndex: 1 }]);
  });

  it('a gentle bend below the threshold is not a turn', () => {
    const points = [p(-10, 0), p(0, 0), p(10, 0.5)];
    expect(turnMarkers(points)).toEqual([]);
  });

  it('continuing straight is not a turn', () => {
    const points = [p(-1, 0), p(0, 0), p(1, 0)];
    expect(turnMarkers(points)).toEqual([]);
  });

  it('a floor change at the bend is a stairs marker, not a turn', () => {
    const points = [p(-1, 0, 'E'), p(0, 0, 'E'), p(0, 1, '1')];
    expect(turnMarkers(points)).toEqual([]);
  });
});

describe('stairMarkers', () => {
  it('marks climbing from the ground floor to floor 1 as up', () => {
    const points = [p(0, 0, 'E'), p(0, 0, '1'), p(5, 0, '1')];
    expect(stairMarkers(points)).toEqual([{ kind: 'stairs', direction: 'up', point: points[0], toFloor: '1', pointIndex: 0 }]);
  });

  it('marks descending from floor 2 to floor 1 as down', () => {
    const points = [p(0, 0, '2'), p(0, 0, '1'), p(5, 0, '1')];
    expect(stairMarkers(points)).toEqual([{ kind: 'stairs', direction: 'down', point: points[0], toFloor: '1', pointIndex: 0 }]);
  });

  it('a route that stays on one floor has no stairs markers', () => {
    const points = [p(0, 0, 'E'), p(5, 0, 'E'), p(10, 0, 'E')];
    expect(stairMarkers(points)).toEqual([]);
  });

  it('the gym has no stairs markers even though it is a FloorId', () => {
    const points = [p(0, 0, 'T'), p(5, 0, 'T')];
    expect(stairMarkers(points)).toEqual([]);
  });

  it('names the floor actually landed on, skipping a floor crossed straight through at a single point', () => {
    // Floor 1 -> ground floor (just the one shared stairs point, immediately
    // crossed again) -> basement: the instruction leaving floor 1 should
    // name the basement, not the ground floor the walker never stops on.
    const points = [p(0, 0, '1'), p(5, 0, '1'), p(10, 0, 'E'), p(10, 0, 'U'), p(15, 0, 'U')];
    expect(stairMarkers(points)).toEqual([
      { kind: 'stairs', direction: 'down', point: points[1], toFloor: 'U', pointIndex: 1 },
      { kind: 'stairs', direction: 'down', point: points[2], toFloor: 'U', pointIndex: 2 },
    ]);
  });
});

describe('stopMarkers', () => {
  const points = [
    p(-5, 0),
    { ...p(0, 0), stopIndex: 0 },
    p(5, 0),
    { ...p(10, 0), stopIndex: 1 },
    p(15, 0),
    { ...p(20, 0), stopIndex: 2 },
  ];

  it('marks every intermediate stop, naming the room each one reached, as an arrival when reached after a leading point — the last stop excluded by default', () => {
    const markers = stopMarkers(points, ['105', '203', '301']);
    expect(markers).toEqual([
      { kind: 'stop', room: '105', point: points[1], pointIndex: 1, arriving: true },
      { kind: 'stop', room: '203', point: points[3], pointIndex: 3, arriving: true },
    ]);
  });

  it('includes the last stop too when includeLast is set, the same way as any other arrival', () => {
    const markers = stopMarkers(points, ['105', '203', '301'], true);
    expect(markers).toEqual([
      { kind: 'stop', room: '105', point: points[1], pointIndex: 1, arriving: true },
      { kind: 'stop', room: '203', point: points[3], pointIndex: 3, arriving: true },
      { kind: 'stop', room: '301', point: points[5], pointIndex: 5, arriving: true },
    ]);
  });

  it('a stop as the very first point is a departure, not an arrival — App reinserts a confirmed stop there as the leg leaving it', () => {
    const points = [{ ...p(0, 0), stopIndex: 0 }, p(5, 0)];
    expect(stopMarkers(points, ['105', '203'])).toEqual([{ kind: 'stop', room: '105', point: points[0], pointIndex: 0, arriving: false }]);
  });

  it('a single-stop route has no stop markers by default — App never passes includeLast for one, leaving its destination marker-free as before', () => {
    const points = [{ ...p(0, 0), stopIndex: 0 }, p(5, 0)];
    expect(stopMarkers(points, ['105'])).toEqual([]);
  });
});

describe('routeMarkers', () => {
  it('orders turn and stairs markers together by where they fall along the route', () => {
    // A right turn at index 1, then a stairs-up crossing at index 2 (the point on the departing floor).
    const points = [p(-1, 0, 'E'), p(0, 0, 'E'), p(0, 1, 'E'), p(0, 1, '1'), p(5, 1, '1')];
    const markers = routeMarkers(points, []);
    expect(markers.map((m) => m.kind)).toEqual(['turn', 'stairs']);
    expect(markers.map((m) => m.pointIndex)).toEqual([1, 2]);
  });

  it('interleaves a stop marker among turn/stairs markers by position', () => {
    // A right turn at index 1, then the first stop reached at index 2 (continuing straight on, so no turn there).
    const points = [p(-1, 0, 'E'), p(0, 0, 'E'), { ...p(0, 1, 'E'), stopIndex: 0 }, p(0, 6, 'E')];
    const markers = routeMarkers(points, ['105', '203']);
    expect(markers.map((m) => m.kind)).toEqual(['turn', 'stop']);
  });
});

describe('markerColour', () => {
  it('gives the same index the same colour every time', () => {
    expect(markerColour(0)).toBe(markerColour(0));
  });

  it('gives different indices (within the palette) different colours', () => {
    expect(markerColour(0)).not.toBe(markerColour(1));
  });

  it('cycles once past the end of the palette', () => {
    const paletteSize = new Set(Array.from({ length: 32 }, (_, i) => markerColour(i))).size;
    expect(markerColour(0)).toBe(markerColour(paletteSize));
  });

  it("never uses the start's red", () => {
    for (let i = 0; i < 32; i++) expect(markerColour(i)).not.toBe(START_COLOUR);
  });
});

describe('legColour', () => {
  it("keeps the single-destination route's plain green as leg 0", () => {
    expect(legColour(0)).toBe('#2ecc71');
  });

  it('gives consecutive legs different colours, so a tour visibly changes colour at each stop', () => {
    expect(legColour(0)).not.toBe(legColour(1));
    expect(legColour(1)).not.toBe(legColour(2));
  });

  it('gives the same leg the same colour every time', () => {
    expect(legColour(3)).toBe(legColour(3));
  });

  it("never uses the start's red", () => {
    for (let i = 0; i < 32; i++) expect(legColour(i)).not.toBe(START_COLOUR);
  });

  it('cycles once past the end of the palette', () => {
    const paletteSize = new Set(Array.from({ length: 32 }, (_, i) => legColour(i))).size;
    expect(legColour(0)).toBe(legColour(paletteSize));
  });
});
