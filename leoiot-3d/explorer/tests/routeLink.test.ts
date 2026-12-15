import { describe, expect, it } from 'vitest';
import { renderSVG } from 'uqr';
import { routeAddress, startAddress } from '../src/core/roomAddress';
import { followRoute, showQr, type AddressBar } from '../src/ui/routeLink';

// The address bar of a page, recording what replaced its address
function bar(href: string): AddressBar & { replaced: string[] } {
  const replaced: string[] = [];
  return {
    replaced,
    get href() {
      return replaced.length > 0 ? replaced[replaced.length - 1] : href;
    },
    replace(url) {
      replaced.push(url);
    },
  };
}

// The QR code, recording what it was last asked to show
function qr() {
  const shown: { url: string; route: boolean }[] = [];
  return { shown, update: (url: string, route: boolean) => void shown.push({ url, route }), last: () => shown[shown.length - 1] };
}

describe('followRoute', () => {
  it('a route started: the address names its stops, the QR code encodes the same route', () => {
    const b = bar('https://vm23.example/3d/');
    const q = qr();
    followRoute(['105', '203'], b, q);
    expect(b.replaced).toEqual(['https://vm23.example/3d/?navigate=105,203']);
    expect(q.last()).toEqual({ url: 'https://vm23.example/3d/?navigate=105,203', route: true });
  });

  it('the route ended: navigate leaves the address, the QR code leads to the start view', () => {
    const b = bar('https://vm23.example/3d/?navigate=105,203');
    const q = qr();
    followRoute(null, b, q);
    expect(b.replaced).toEqual(['https://vm23.example/3d/']);
    expect(q.last()).toEqual({ url: 'https://vm23.example/3d/', route: false });
  });

  it('a route started from the address: the address stays as it was, not written again', () => {
    const b = bar('https://vm23.example/3d/?navigate=105,203');
    followRoute(['105', '203'], b, qr());
    expect(b.replaced).toEqual([]);
  });

  it('a route replaces an opened room in the address; the QR code has nothing but the route', () => {
    const b = bar('https://vm23.example/3d/?room=E26&debug=1');
    const q = qr();
    followRoute(['203'], b, q);
    expect(b.href).toBe('https://vm23.example/3d/?debug=1&navigate=203');
    expect(q.last().url).toBe('https://vm23.example/3d/?navigate=203');
  });

  it('the QR code always encodes what routeAddress builds from the start address', () => {
    const href = 'http://localhost:5173/3d/?x=1';
    for (const stops of [null, ['105'], ['105', '203', 'U74.1']]) {
      const q = qr();
      followRoute(stops, bar(href), q);
      expect(q.last().url).toBe(routeAddress(startAddress(new URL(href)), stops).href);
    }
  });
});

describe('showQr', () => {
  it('before any route: the start address, and the address bar is left alone', () => {
    const q = qr();
    showQr(null, new URL('https://vm23.example/3d/?navigate=105'), q);
    expect(q.last()).toEqual({ url: 'https://vm23.example/3d/', route: false });
  });
});

describe('the encoder', () => {
  it('encodes a long itinerary', () => {
    const url = routeAddress(new URL('https://vm23.htl-leonding.ac.at/3d/'), Array.from({ length: 10 }, () => 'U74.1')).href;
    expect(renderSVG(url, { ecc: 'M', border: 4 })).toMatch(/^<svg /);
  });
});
