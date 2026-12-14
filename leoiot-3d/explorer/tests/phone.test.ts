import { describe, expect, it } from 'vitest';
import { isPhone, PHONE_QUERY, watchPhone } from '../src/ui/phone';

/**
 * A matchMedia for a viewport of the given size that understands the media
 * query list PHONE_QUERY is written in: comma-separated `(max-width: Npx)` and
 * `(max-height: Npx)` features, any of which matching makes the list match.
 */
function viewport(width: number, height: number) {
  const listeners: ((e: { matches: boolean }) => void)[] = [];
  let size = { width, height };
  const evaluate = (query: string) =>
    query.split(',').some((part) => {
      const m = /^\s*\(max-(width|height):\s*(\d+)px\)\s*$/.exec(part);
      if (!m) throw new Error(`unsupported media query part: ${part}`);
      return size[m[1] as 'width' | 'height'] <= Number(m[2]);
    });
  let lastQuery = '';
  const matchMedia = (query: string) => {
    lastQuery = query;
    return {
      get matches() {
        return evaluate(query);
      },
      addEventListener: (_type: string, listener: (e: { matches: boolean }) => void) => listeners.push(listener),
    } as unknown as MediaQueryList;
  };
  const resize = (w: number, h: number) => {
    size = { width: w, height: h };
    for (const l of listeners) l({ matches: evaluate(lastQuery) });
  };
  return { matchMedia, resize };
}

describe('PHONE_QUERY', () => {
  it('a portrait phone (360 × 740) uses the phone layout', () => {
    expect(isPhone(viewport(360, 740).matchMedia)).toBe(true);
  });

  it('a landscape phone (740 × 360) uses the phone layout', () => {
    expect(isPhone(viewport(740, 360).matchMedia)).toBe(true);
  });

  it('a tablet (768 × 1024) uses the larger layout', () => {
    expect(isPhone(viewport(768, 1024).matchMedia)).toBe(false);
  });

  it('a desktop (1920 × 1080) uses the larger layout', () => {
    expect(isPhone(viewport(1920, 1080).matchMedia)).toBe(false);
  });

  it('is the query the stylesheet repeats', () => {
    expect(PHONE_QUERY).toBe('(max-width: 600px), (max-height: 500px)');
  });
});

describe('watchPhone', () => {
  it('reports the state and calls back when the viewport crosses the breakpoint', () => {
    const vp = viewport(360, 740);
    const seen: boolean[] = [];
    expect(watchPhone((phone) => seen.push(phone), vp.matchMedia)).toBe(true);
    vp.resize(740, 360);
    vp.resize(1024, 768);
    expect(seen).toEqual([true, false]);
  });
});
