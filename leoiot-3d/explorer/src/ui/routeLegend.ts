// A fixed legend on the right listing the active route's markers, each
// colour-matched to its dot on the route itself, grouped into one section
// per floor so markers already seen on an earlier floor stay visible and
// clearly separated as more of the route is revealed (spec model3d/room-navigation).
// Its "Print route" button prints the whole route (ui/routePrint.ts).
// In the phone layout it is a list on the right above the floor steps instead,
// listing the whole route, slid in with ◂ and closed again with ▸ (spec model3d/phone-layout);
// the arrows are hidden by CSS outside the phone layout.

import { el } from './dom';
import { strings } from './strings';

export interface LegendEntry {
  readonly colour: string;
  readonly text: string;
}

export interface LegendSection {
  readonly title: string;
  readonly entries: readonly LegendEntry[];
}

export class RouteLegend {
  readonly element = el('div', 'route-legend');
  private readonly sections = el('div', 'route-legend-sections');
  private readonly printButton = el('button', 'button route-legend-print', strings.navigation.print);
  private readonly collapseButton = el('button', 'button route-legend-arrow route-legend-collapse', '▸');
  private readonly expandButton = el('button', 'button route-legend-arrow route-legend-expand', '◂');

  onPrint: () => void = () => undefined;
  /** The user tapped ◂ or ▸. */
  onToggle: () => void = () => undefined;

  constructor() {
    this.element.hidden = true;
    this.printButton.addEventListener('click', () => this.onPrint());
    this.collapseButton.setAttribute('aria-label', strings.navigation.collapseSheet);
    this.expandButton.setAttribute('aria-label', strings.navigation.expandSheet);
    this.collapseButton.addEventListener('click', () => this.onToggle());
    this.expandButton.addEventListener('click', () => this.onToggle());
    this.element.append(this.collapseButton, this.sections, this.printButton, this.expandButton);
  }

  /** Replaces the shown sections; hides the legend entirely when no route is active. `collapsed` leaves only ◂ (phone layout). */
  update(sections: readonly LegendSection[], routeActive: boolean, collapsed = false): void {
    this.element.hidden = !routeActive;
    this.element.classList.toggle('route-legend-collapsed', collapsed);
    this.sections.hidden = sections.length === 0;
    this.sections.replaceChildren(
      ...sections.map(({ title, entries }) => {
        const section = el('div', 'route-legend-section');
        section.append(el('div', 'route-legend-title', title));
        section.append(
          ...entries.map(({ colour, text }) => {
            const row = el('div', 'route-legend-row');
            const swatch = el('span', 'route-legend-swatch');
            swatch.style.backgroundColor = colour;
            row.append(swatch, el('span', undefined, text));
            return row;
          }),
        );
        return section;
      }),
    );
  }
}
