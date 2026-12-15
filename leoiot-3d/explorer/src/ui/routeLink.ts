// Keeps the address bar and the QR code in step with the active route (specs
// model3d/room-navigation, "The address follows the active route", and
// model3d/route-qr-code). Both come from routeAddress(), so they cannot differ.

import { routeAddress, startAddress } from '../core/roomAddress';

/** The browser's address, as far as the route needs it: `location.href` and `history.replaceState`. */
export interface AddressBar {
  readonly href: string;
  /** Shows `url` as the address without a new history entry and without loading it. */
  replace(url: string): void;
}

/** What shows the QR code (ui/qrCode.ts). */
export interface QrTarget {
  update(url: string, route: boolean): void;
}

/** The browser's own address bar. */
export const browserAddressBar: AddressBar = {
  get href() {
    return location.href;
  },
  replace(url) {
    history.replaceState(history.state, '', url);
  },
};

/**
 * A route started (`stops`, in order) or ended (null): the address names its stops or no longer
 * names any, and the QR code encodes the address that starts it, or the explorer's start address.
 */
export function followRoute(stops: readonly string[] | null, bar: AddressBar, qr: QrTarget): void {
  const current = new URL(bar.href);
  const address = routeAddress(current, stops);
  if (address.href !== current.href) bar.replace(address.href);
  showQr(stops, current, qr);
}

/** Only the QR code, for the start: the address is read before it is ever written. */
export function showQr(stops: readonly string[] | null, current: URL, qr: QrTarget): void {
  const route = stops !== null && stops.length > 0;
  qr.update(routeAddress(startAddress(current), stops).href, route);
}
