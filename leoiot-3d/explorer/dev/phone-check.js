// Checks the phone layout's rules (spec model3d/phone-layout) on the page as it is
// shown right now. Paste into the browser console with devtools' device mode at
// 360 × 740 or 740 × 360, after putting the explorer into the state to check.
// Not part of the build.
(() => {
  const MIN_TAP = 44;
  const W = innerWidth;
  const H = innerHeight;
  const shown = (e) => {
    if (e.closest('[hidden]')) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
  };
  const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.className).trim().replace(/\s+/g, ' ').slice(0, 30);

  // Overlays the user sees as one control each, and the tappable controls inside them
  const panels = [...document.querySelectorAll('.bar, .nav-toggle, .nav-panel, .panel, .floor-step, .route-legend, .heatmap-legend')].filter(shown);
  const taps = [...document.querySelectorAll('button, input, .nav-suggestion')].filter(shown);

  const overlaps = [];
  for (let i = 0; i < panels.length; i++) {
    for (let j = i + 1; j < panels.length; j++) {
      const a = panels[i].getBoundingClientRect();
      const b = panels[j].getBoundingClientRect();
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 0.5 && y > 0.5) overlaps.push(`${name(panels[i])} × ${name(panels[j])}`);
    }
  }

  const small = taps
    .map((e) => [e, e.getBoundingClientRect()])
    .filter(([, r]) => r.width < MIN_TAP - 0.5 || r.height < MIN_TAP - 0.5)
    .map(([e, r]) => `${name(e)} ${Math.round(r.width)}×${Math.round(r.height)}`);

  const outside = taps
    .map((e) => [e, e.getBoundingClientRect()])
    .filter(([, r]) => r.left < 0 || r.top < 0 || r.right > W + 0.5 || r.bottom > H + 0.5)
    .map(([e]) => name(e));

  // Covered share: union of the panels' rectangles, counted on a 4 px grid
  const STEP = 4;
  const rects = panels.map((e) => e.getBoundingClientRect());
  let covered = 0;
  let total = 0;
  for (let y = STEP / 2; y < H; y += STEP) {
    for (let x = STEP / 2; x < W; x += STEP) {
      total++;
      if (rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) covered++;
    }
  }
  const share = covered / total;
  const scroll = document.documentElement.scrollWidth;

  const ok = (b) => (b ? '✓' : '✗');
  console.log(`viewport ${W} × ${H}, ${panels.length} controls`);
  console.log(`${ok(overlaps.length === 0)} overlaps: ${overlaps.join('; ') || 'none'}`);
  console.log(`${ok(small.length === 0)} tap targets < ${MIN_TAP} px: ${small.join('; ') || 'none'}`);
  console.log(`${ok(outside.length === 0)} controls outside the viewport: ${outside.join('; ') || 'none'}`);
  console.log(`${ok(share <= 0.5)} covered by controls: ${(share * 100).toFixed(1)} %`);
  console.log(`${ok(scroll <= W)} page width ${scroll} px (viewport ${W} px)`);
  return { overlaps, small, outside, share, scroll };
})();
