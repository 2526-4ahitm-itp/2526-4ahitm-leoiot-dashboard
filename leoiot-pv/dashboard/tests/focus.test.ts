import { describe, it, expect } from 'vitest';
import { focusMark, keepFocus, sameShape, updateChildren } from '../src/ui/focus';

// Kleiner Nachbau der benötigten DOM-Teile (die Tests laufen ohne Browser-Umgebung).
let focused: FakeEl | null = null;

class FakeText {
  nodeType = 3;
  childNodes: unknown[] = [];
  constructor(public textContent: string) {}
}

class FakeEl {
  nodeType = 1;
  childNodes: (FakeEl | FakeText)[] = [];
  private attrs = new Map<string, string>();
  constructor(
    public tagName: string,
    attrs: Record<string, string> = {},
    ...children: (FakeEl | string)[]
  ) {
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);
    this.childNodes = children.map((c) => (typeof c === 'string' ? new FakeText(c) : c));
  }
  get attributes(): { name: string; value: string }[] {
    return [...this.attrs].map(([name, value]) => ({ name, value }));
  }
  getAttribute(n: string): string | null {
    return this.attrs.get(n) ?? null;
  }
  hasAttribute(n: string): boolean {
    return this.attrs.has(n);
  }
  setAttribute(n: string, v: string): void {
    this.attrs.set(n, v);
  }
  removeAttribute(n: string): void {
    this.attrs.delete(n);
  }
  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(t: string) {
    this.childNodes = [new FakeText(t)];
  }
  private all(): FakeEl[] {
    return this.childNodes.flatMap((c) => (c instanceof FakeEl ? [c, ...c.all()] : []));
  }
  contains(n: unknown): boolean {
    return n === this || this.all().includes(n as FakeEl);
  }
  querySelectorAll(sel: string): FakeEl[] {
    const m = /^\[([\w-]+)="(.*)"\]$/.exec(sel)!;
    return this.all().filter((e) => e.getAttribute(m[1]) === m[2]);
  }
  replaceChildren(...nodes: (FakeEl | FakeText)[]): void {
    this.childNodes = nodes;
  }
  focus(): void {
    focused = this;
  }
}

const asEl = (e: FakeEl): Element => e as unknown as Element;
const chip = (q: string, value: string): FakeEl => new FakeEl('BUTTON', { 'data-q': q, 'aria-label': `${value}, ${q}` }, value);
const liveLine = (prod: string, cons: string): (FakeEl | FakeText)[] => [chip('prod', prod), new FakeText(' · '), chip('cons', cons)];

describe('keepFocus', () => {
  it('nach dem Neuaufbau hat der neue Knopf derselben Größe den Fokus', () => {
    const box = new FakeEl('P', {}, ...(liveLine('12 kW', '30 kW') as FakeEl[]));
    const old = box.childNodes[2] as FakeEl;
    focused = old;
    keepFocus(asEl(box), () => box.replaceChildren(...liveLine('13 kW', '31 kW')), asEl(old));
    expect(focused).toBe(box.childNodes[2]);
    expect(focused).not.toBe(old);
  });

  it('gleicher Schlüssel mehrfach (Chip und Legende): die Stelle zählt', () => {
    const build = (): FakeEl[] => [new FakeEl('P', {}, chip('prod', '1')), new FakeEl('UL', {}, chip('prod', 'PV'))];
    const box = new FakeEl('MAIN', {}, ...build());
    const legend = (box.childNodes[1] as FakeEl).childNodes[0] as FakeEl;
    keepFocus(asEl(box), () => box.replaceChildren(...build()), asEl(legend));
    expect(focused).toBe((box.childNodes[1] as FakeEl).childNodes[0]);
  });

  it('Erklär-Knöpfe über data-info', () => {
    const info = (): FakeEl => new FakeEl('BUTTON', { 'data-info': 'baseLoad' });
    const box = new FakeEl('DL', {}, info());
    const old = box.childNodes[0] as FakeEl;
    keepFocus(asEl(box), () => box.replaceChildren(info()), asEl(old));
    expect(focused).toBe(box.childNodes[0]);
  });

  it('ohne Fokus im Behälter oder auf anderem Element: kein Fokuswechsel', () => {
    const box = new FakeEl('P', {}, chip('prod', '1'));
    const outside = chip('prod', '2');
    focused = null;
    keepFocus(asEl(box), () => box.replaceChildren(chip('prod', '3')), asEl(outside));
    expect(focused).toBeNull();
    expect(focusMark(asEl(box), null)).toBeNull();
    expect(focusMark(asEl(box), asEl(new FakeEl('SPAN')))).toBeNull();
  });
});

describe('updateChildren', () => {
  it('gleiche Chips: Knöpfe bleiben dieselben, nur Text und Attribute ändern sich', () => {
    const box = new FakeEl('P', {}, ...(liveLine('12 kW', '30 kW') as FakeEl[]));
    const prod = box.childNodes[0] as FakeEl;
    updateChildren(asEl(box), liveLine('13 kW', '31 kW') as unknown as Node[], null);
    expect(box.childNodes[0]).toBe(prod);
    expect(prod.textContent).toBe('13 kW');
    expect(prod.getAttribute('aria-label')).toBe('13 kW, prod');
    expect(box.textContent).toBe('13 kW · 31 kW');
  });

  it('andere Chips: Neuaufbau', () => {
    const box = new FakeEl('P', {}, ...(liveLine('12 kW', '30 kW') as FakeEl[]));
    const next = [chip('prod', '1'), new FakeText(' · '), chip('imp', '2')];
    expect(sameShape(box.childNodes as unknown as Node[], next as unknown as Node[])).toBe(false);
    updateChildren(asEl(box), next as unknown as Node[], null);
    expect(box.childNodes[2]).toBe(next[2]);
  });
});
