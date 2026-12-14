// The printed form of the active route: one section per floor, each with a
// picture of that floor's route and its numbered, colour-matched turns and
// stairs (spec model3d/room-navigation, "The active route can be printed").
// It reads from the bottom up, like the building: the entrance at the very
// bottom, the arrival at the top, step 1 lowest. Only visible on paper, see styles.css.

import { el } from './dom';
import type { LegendEntry } from './routeLegend';

export interface PrintFloor {
  readonly title: string;
  /** A picture of the floor with its part of the route, as a data URL. */
  readonly image: string;
  readonly steps: readonly LegendEntry[];
}

export interface PrintSheet {
  readonly title: string;
  readonly start: string;
  readonly floors: readonly PrintFloor[];
  readonly arrival: string;
}

export class RoutePrint {
  readonly element = el('section', 'route-print');

  constructor() {
    this.element.hidden = true;
  }

  /** Replaces the printed route; null leaves nothing to print beyond the normal page. */
  update(sheet: PrintSheet | null): void {
    this.element.hidden = sheet === null;
    if (!sheet) {
      this.element.replaceChildren();
      return;
    }
    // Numbered in walking order, then laid out from the bottom up
    let step = 0;
    const floors = sheet.floors.map(({ title, image, steps }) => {
      const floor = el('div', 'route-print-floor');
      const picture = el('img', 'route-print-image');
      picture.src = image;
      picture.alt = title;
      const items = steps.map(({ colour, text }) => {
        step++;
        const item = el('li', 'route-print-step');
        const swatch = el('span', 'route-legend-swatch');
        swatch.style.backgroundColor = colour;
        item.append(swatch, el('span', undefined, text));
        return item;
      });
      // Counting down from this floor's last step, so the lowest line is its first
      const list = el('ol', 'route-print-steps');
      list.reversed = true;
      list.start = step;
      list.append(...items.reverse());
      floor.append(el('h2', 'route-print-floor-title', title), picture, list);
      return floor;
    });
    this.element.replaceChildren(
      el('h1', 'route-print-title', sheet.title),
      el('p', 'route-print-arrival', sheet.arrival),
      ...floors.reverse(),
      el('p', 'route-print-start', sheet.start),
    );
  }
}
