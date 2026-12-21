// Fokus und Lesestelle bei Neuaufbau erhalten (Aktualisierung jede Minute, Live-Werte alle paar Sekunden).

/** Fokussierter Knopf mit data-q oder data-info im Behälter: Selektor und Stelle unter den gleichen; sonst null. */
export function focusMark(box: Element, active: Element | null): { sel: string; index: number } | null {
  if (active === null || !box.contains(active)) return null;
  const q = active.getAttribute('data-q');
  const info = active.getAttribute('data-info');
  const sel = q !== null ? `[data-q="${q}"]` : info !== null ? `[data-info="${info}"]` : null;
  if (sel === null) return null;
  return { sel, index: Array.from(box.querySelectorAll(sel)).indexOf(active) };
}

/** Baut neu auf und setzt den Fokus danach auf den entsprechenden neuen Knopf, falls der alte verschwunden ist. */
export function keepFocus(box: Element, rebuild: () => void, active: Element | null = document.activeElement): void {
  const mark = focusMark(box, active);
  rebuild();
  if (mark === null || box.contains(active)) return;
  const again = box.querySelectorAll<HTMLElement>(mark.sel);
  (again[mark.index] ?? again[0])?.focus();
}

const keyOf = (n: Node): string =>
  n.nodeType === 1 ? `${(n as Element).tagName}|${(n as Element).getAttribute('data-q') ?? ''}` : `#${n.nodeType}`;

/** Gleiche Art der Kinder: dieselben Knoten der Reihe nach, Elemente nur mit Text darin. */
export function sameShape(old: ArrayLike<Node>, next: Node[]): boolean {
  if (old.length !== next.length) return false;
  for (let i = 0; i < next.length; i++) {
    if (keyOf(old[i]) !== keyOf(next[i])) return false;
    for (const n of [old[i], next[i]]) {
      if (n.nodeType === 1 && Array.from(n.childNodes).some((c) => c.nodeType !== 3)) return false;
    }
  }
  return true;
}

/**
 * Setzt die Kinder des Behälters auf nodes. Bei gleicher Art werden nur Texte und Attribute
 * übernommen (die Knöpfe bleiben, der Fokus auch); sonst Neuaufbau mit keepFocus.
 */
export function updateChildren(box: Element, nodes: Node[], active: Element | null = document.activeElement): void {
  if (!sameShape(box.childNodes, nodes)) {
    keepFocus(box, () => box.replaceChildren(...nodes), active);
    return;
  }
  nodes.forEach((next, i) => {
    const old = box.childNodes[i];
    if (old.nodeType === 1) {
      const o = old as Element;
      const n = next as Element;
      for (const a of Array.from(o.attributes)) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
      for (const a of Array.from(n.attributes)) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    }
    if (old.textContent !== next.textContent) old.textContent = next.textContent;
  });
}
