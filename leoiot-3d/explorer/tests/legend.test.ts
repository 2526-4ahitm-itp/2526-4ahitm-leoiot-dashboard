import { describe, expect, it } from 'vitest';
import { legendMarkers } from '../src/nav/legend';
import { markerColour } from '../src/nav/markers';
import type { RoutePoint } from '../src/nav/route';

function p(x: number, z: number, floor: RoutePoint['floor']): RoutePoint {
  return { x, y: 0, z, floor };
}

// Ground floor → Floor 1 → Floor 2, one turn on each floor and stairs between them:
// turn (E), stairs E→1, turn (1), stairs 1→2, turn (2).
const route = [p(-1, 0, 'E'), p(0, 0, 'E'), p(0, 1, 'E'), p(0, 1, '1'), p(0, 2, '1'), p(1, 2, '1'), p(1, 2, '2'), p(2, 2, '2'), p(2, 3, '2')];

const summary = (view: Parameters<typeof legendMarkers>[1], whole: boolean) =>
  legendMarkers(route, view, whole).map(({ marker, colour }) => [marker.kind, marker.point.floor, colour]);

describe('legendMarkers', () => {
  it('on a phone lists every marker of the whole route, whichever floor is shown', () => {
    const all = [
      ['turn', 'E', markerColour(0)],
      ['stairs', 'E', markerColour(1)],
      ['turn', '1', markerColour(2)],
      ['stairs', '1', markerColour(3)],
      ['turn', '2', markerColour(4)],
    ];
    expect(summary('E', true)).toEqual(all);
    expect(summary('1', true)).toEqual(all);
    expect(summary('2', true)).toEqual(all);
  });

  it('on a larger screen lists only the floors revealed so far, colours unchanged', () => {
    expect(summary('E', false)).toEqual([
      ['turn', 'E', markerColour(0)],
      ['stairs', 'E', markerColour(1)],
    ]);
    expect(summary('1', false)).toEqual([
      ['turn', 'E', markerColour(0)],
      ['stairs', 'E', markerColour(1)],
      ['turn', '1', markerColour(2)],
      ['stairs', '1', markerColour(3)],
    ]);
    expect(summary('2', false)).toHaveLength(5);
  });
});
