// Always visible buttons: views, reset and heatmaps (FSD FR-11).

import { FLOOR_ORDER } from '../core/rooms';
import type { HeatmapKind } from '../core/heatmap';
import type { ViewId } from '../scene/models';
import { el } from './dom';
import { strings } from './strings';

const FLOOR_BUTTONS = FLOOR_ORDER;
// The floor popup of the phone layout lists the gym at the top, then the floors top to bottom as in the building (spec model3d/phone-layout)
const PICKER_VIEWS = ['T', '2', '1', 'E', 'U'] as const;

export class Controls {
  readonly element = el('nav', 'bar');
  private readonly views = new Map<ViewId, HTMLButtonElement>();
  private readonly heatmaps = new Map<HeatmapKind, HTMLButtonElement>();
  private readonly reset = el('button', 'button bar-reset', strings.views.reset);
  // Phone layout: one field naming the shown floor instead of the view buttons; it opens a popup to choose one
  private readonly floorField = el('button', 'button floor-field');
  private readonly picker = el('dialog', 'floor-picker');
  private readonly pickerViews = new Map<ViewId, HTMLButtonElement>();

  onView: (view: ViewId) => void = () => undefined;
  onReset: () => void = () => undefined;
  onHeatmap: (kind: HeatmapKind) => void = () => undefined;

  constructor() {
    const actions = el('div', 'bar-group');
    for (const k of ['temperature', 'co2'] as const) {
      const b = el('button', 'button', strings.heatmap[k]);
      b.addEventListener('click', () => this.onHeatmap(k));
      this.heatmaps.set(k, b);
      actions.append(b);
    }
    this.reset.addEventListener('click', () => this.onReset());
    actions.append(this.reset);

    const gym = el('div', 'bar-group bar-views');
    gym.append(this.viewButton('T'));

    const floors = el('div', 'bar-group bar-views');
    for (const v of FLOOR_BUTTONS) floors.append(this.viewButton(v));

    const field = el('div', 'bar-group bar-floor-field');
    this.floorField.setAttribute('aria-haspopup', 'dialog');
    this.floorField.addEventListener('click', () => this.picker.showModal());
    field.append(this.floorField, this.buildPicker());
    this.element.append(actions, gym, floors, field);
    // In the phone layout the bar sits at the bottom; the info panel, route list and floor steps are placed above it with this value
    new ResizeObserver(() =>
      document.documentElement.style.setProperty('--bar-height', `${this.element.offsetHeight}px`),
    ).observe(this.element);
  }

  private buildPicker(): HTMLDialogElement {
    const body = el('div', 'floor-picker-body');
    body.append(el('h2', 'floor-picker-title', strings.views.chooseFloor));
    for (const v of PICKER_VIEWS) {
      const b = el('button', 'button', strings.views[v]);
      b.addEventListener('click', () => {
        this.picker.close();
        this.onView(v);
      });
      this.pickerViews.set(v, b);
      body.append(b);
    }
    this.picker.setAttribute('aria-label', strings.views.chooseFloor);
    // A tap beside the popup (on its backdrop) closes it without a change; Escape does so by itself
    this.picker.addEventListener('click', (e) => {
      if (e.target === this.picker) this.picker.close();
    });
    this.picker.append(body);
    return this.picker;
  }

  private viewButton(view: (typeof FLOOR_BUTTONS)[number] | 'T'): HTMLButtonElement {
    const b = el('button', 'button', strings.views[view]);
    b.addEventListener('click', () => this.onView(view));
    this.views.set(view, b);
    return b;
  }

  update(view: ViewId, heatmap: HeatmapKind | null, heatmapAllowed: boolean): void {
    for (const [v, b] of this.views) b.setAttribute('aria-pressed', String(v === view));
    for (const [v, b] of this.pickerViews) b.setAttribute('aria-pressed', String(v === view));
    this.floorField.textContent = `${view === 'full' ? strings.views.floors : strings.views[view]} ▾`;
    // Stands out only when another view is shown; in the whole building it still resets the camera
    this.reset.classList.toggle('button-reset', view !== 'full');
    for (const [k, b] of this.heatmaps) {
      b.setAttribute('aria-pressed', String(k === heatmap));
      b.disabled = !heatmapAllowed;
    }
  }
}
