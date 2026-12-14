// Which of the active route's markers the route legend lists (specs
// model3d/room-navigation and model3d/phone-layout).

import type { FloorId } from '../core/rooms';
import { markerColour, routeMarkers, type RouteMarker } from './markers';
import { isFloorVisible, type RoutePoint } from './route';

export interface ColouredMarker {
  readonly marker: RouteMarker;
  readonly colour: string;
}

/**
 * The route's markers, each paired with its colour. Colours are assigned from
 * the *full* route (before filtering by floor), so a marker keeps the same
 * colour as more of the route is revealed. With `wholeRoute` (phone layout)
 * every marker is listed; otherwise only those of the floors `view` shows.
 */
export function legendMarkers(route: readonly RoutePoint[], view: FloorId | 'full', wholeRoute: boolean): ColouredMarker[] {
  const all = routeMarkers(route, []).map((marker, i) => ({ marker, colour: markerColour(i) }));
  return wholeRoute ? all : all.filter(({ marker }) => isFloorVisible(marker.point.floor, view));
}
