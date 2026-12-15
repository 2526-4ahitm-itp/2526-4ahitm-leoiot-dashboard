// Room search and the start/clear navigation controls, including building an
// ordered list of stops before starting (spec model3d/room-navigation,
// "Visible controls to start and clear navigation", "An itinerary can
// include more than one stop"). In the phone layout the added stops are
// numbered chips below the field, and a tour has at most PHONE_MAX_STOPS
// stops (spec model3d/phone-layout, "The search box is always shown on a phone").

import { filterRooms } from '../core/roomSearch';
import { el } from './dom';
import { watchPhone } from './phone';
import { strings } from './strings';

/** The most stops a tour planned in the phone layout can have: more chips do not fit a phone screen. */
export const PHONE_MAX_STOPS = 5;

/** Whether no further stop can be added: only in the phone layout, once it has {@link PHONE_MAX_STOPS}. */
export function stopLimitReached(pendingStops: number, phone: boolean): boolean {
  return phone && pendingStops >= PHONE_MAX_STOPS;
}

/** A button whose visible text is `long` on larger screens and `short` in the phone layout (styles.css), named `long` for screen readers. */
function shortLabelButton(className: string, long: string, short: string, name = long): HTMLButtonElement {
  const button = el('button', className);
  button.append(el('span', 'label-long', long), el('span', 'label-short', short));
  button.setAttribute('aria-label', name);
  return button;
}

export class Navigation {
  readonly element = el('div', 'nav');
  private readonly toggle = el('button', 'button nav-toggle', strings.navigation.toggle);
  private readonly panel = el('div', 'nav-panel');
  private readonly input = el('input', 'nav-input') as HTMLInputElement;
  private readonly suggestions = el('ul', 'nav-suggestions');
  private readonly pendingStopsList = el('ol', 'nav-pending-stops');
  private readonly addStopButton = shortLabelButton('button nav-add-stop', strings.navigation.addStop, strings.navigation.addStopShort);
  private readonly goButton = el('button', 'button', strings.navigation.go);
  private readonly clearButton = el('button', 'button', strings.navigation.clear);
  // Their own fixed, bottom-centre controls, not tucked into the collapsible search
  // panel: they stay usable while stepping through a route even with the panel closed.
  // One pair covers both floor-stepping and stop-confirmation — a "step" is
  // whichever of those is next, so walking a route is one linear sequence,
  // not two different kinds of control to learn.
  private readonly floorSteps = el('div', 'floor-steps');
  private readonly previousStepButton = el('button', 'button floor-step floor-step-back', strings.navigation.previousStep);
  private readonly nextStepButton = el('button', 'button floor-step', strings.navigation.nextStep);
  private readonly error = el('p', 'nav-error');
  private rooms: readonly string[] = [];
  // Stops already committed with "add stop", waiting for "go"; the box's own current room, if any, is the implicit final stop.
  private pendingStops: string[] = [];
  private phone: boolean;

  onNavigate: (stops: string[]) => void = () => undefined;
  onClear: () => void = () => undefined;
  onNextStep: () => void = () => undefined;
  onPreviousStep: () => void = () => undefined;

  constructor() {
    this.input.type = 'text';
    this.input.placeholder = strings.navigation.searchPlaceholder;
    this.input.autocomplete = 'off';
    // The phone keyboard's action key reads "Go"; it sends Enter, which starts navigation
    this.input.enterKeyHint = 'go';
    this.error.hidden = true;
    this.panel.hidden = true;
    this.nextStepButton.hidden = true;
    this.previousStepButton.hidden = true;

    this.toggle.setAttribute('aria-expanded', 'false');
    this.toggle.addEventListener('click', () => this.setOpen(this.panel.hidden));
    this.input.addEventListener('input', () => this.renderSuggestions());
    // Enter in the search box does the same as "Go"
    this.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      this.suggestions.replaceChildren();
      this.go();
    });
    this.addStopButton.addEventListener('click', () => this.addStop());
    this.goButton.addEventListener('click', () => this.go());
    this.clearButton.addEventListener('click', () => {
      this.hideError();
      this.onClear();
    });
    this.nextStepButton.addEventListener('click', () => this.onNextStep());
    this.previousStepButton.addEventListener('click', () => this.onPreviousStep());

    const actions = el('div', 'nav-actions');
    actions.append(this.addStopButton, this.goButton, this.clearButton);
    this.panel.append(this.pendingStopsList, this.input, this.suggestions, actions, this.error);
    this.floorSteps.append(this.previousStepButton, this.nextStepButton);
    this.element.append(this.toggle, this.panel, this.floorSteps);

    this.phone = watchPhone((phone) => {
      this.phone = phone;
      this.renderPendingStops();
    });
    // In the phone layout the info panel and the route list sit below the search box, which grows with its chips
    new ResizeObserver(() =>
      document.documentElement.style.setProperty('--below-search-measured', `${Math.ceil(this.panel.getBoundingClientRect().bottom) + 8}px`),
    ).observe(this.panel);
  }

  /** The room ids a search can match; set once the models are loaded. */
  setRooms(rooms: readonly string[]): void {
    this.rooms = rooms;
  }

  /** Shows a rejection message (spec "Invalid destination does not start navigation"). */
  showError(message: string): void {
    this.error.hidden = false;
    this.error.textContent = message;
  }

  /** A room from the address that the model does not have: the search opens with it and says so. */
  reportNotFound(room: string): void {
    this.input.value = room;
    this.setOpen(true);
    this.showError(strings.navigation.notFound(room));
  }

  /** Puts `room` into the search box (empty string empties it) and drops any pending stops — called once a route starts (where `room` is its destination) or is cleared (where it's `''`), never while still being built. */
  setQuery(room: string): void {
    this.input.value = room;
    this.suggestions.replaceChildren();
    this.pendingStops = [];
    this.renderPendingStops();
  }

  /** An itinerary from the address that cannot be routed for another reason: the search opens and says why. */
  reportProblem(message: string): void {
    this.setOpen(true);
    this.showError(message);
  }

  hideError(): void {
    this.error.hidden = true;
  }

  /** Shows or hides "Next step" — visible whenever there's a further floor to reveal within the leg being walked, or a further leg to confirm and reveal. */
  setNextStepAvailable(available: boolean): void {
    this.nextStepButton.hidden = !available;
  }

  /** Shows or hides "Previous step" — visible whenever there's an earlier floor within the leg being walked, or an earlier confirmed leg to undo. */
  setPreviousStepAvailable(available: boolean): void {
    this.previousStepButton.hidden = !available;
  }

  private setOpen(open: boolean): void {
    this.panel.hidden = !open;
    this.toggle.setAttribute('aria-expanded', String(open));
    if (open) this.input.focus();
  }

  private renderSuggestions(): void {
    this.suggestions.replaceChildren();
    for (const room of filterRooms(this.input.value, this.rooms)) {
      const item = el('li', 'nav-suggestion', room);
      // Fills the box only, the same as typing the room — it does not start
      // navigation by itself. Clicking a suggestion right after "add stop" used
      // to jump straight to "go", silently dropping any stops already added;
      // the user still chooses "add stop" or "go" next, same as typed input.
      item.addEventListener('click', () => {
        this.input.value = room;
        this.suggestions.replaceChildren();
        this.input.focus();
      });
      this.suggestions.append(item);
    }
  }

  private renderPendingStops(): void {
    this.pendingStopsList.replaceChildren(
      ...this.pendingStops.map((room, i) => {
        const item = el('li', 'nav-pending-stop');
        const remove = shortLabelButton('button nav-pending-stop-remove', strings.navigation.removeStop, '×', strings.navigation.removeStopNamed(room));
        remove.addEventListener('click', () => {
          this.pendingStops.splice(i, 1);
          this.renderPendingStops();
        });
        item.append(el('span', 'nav-pending-stop-number', String(i + 1)), el('span', 'nav-pending-stop-room', room), remove);
        return item;
      }),
    );
    // After the last chip once the tour is full: what to do now
    if (stopLimitReached(this.pendingStops.length, this.phone)) this.pendingStopsList.append(el('li', 'nav-stop-limit', strings.navigation.stopLimitHint));
    this.applyStopLimit();
  }

  /** In the phone layout, with the most stops a tour can have, no further room can be entered or added; "Go" starts the tour. */
  private applyStopLimit(): void {
    const full = stopLimitReached(this.pendingStops.length, this.phone);
    this.addStopButton.disabled = full;
    this.input.disabled = full;
    this.input.placeholder = full ? strings.navigation.stopLimit(PHONE_MAX_STOPS) : strings.navigation.searchPlaceholder;
    if (full) {
      this.input.value = '';
      this.suggestions.replaceChildren();
    }
  }

  /** Adds the box's current room as a further stop — not the itinerary's last one, which "go" supplies from the box directly. */
  private addStop(): void {
    const room = this.input.value.trim();
    if (!room || stopLimitReached(this.pendingStops.length, this.phone)) return;
    this.hideError();
    this.pendingStops.push(room);
    this.input.value = '';
    this.suggestions.replaceChildren();
    this.renderPendingStops();
  }

  private go(): void {
    const room = this.input.value.trim();
    const stops = room ? [...this.pendingStops, room] : [...this.pendingStops];
    if (stops.length === 0) return;
    this.hideError();
    this.onNavigate(stops);
  }
}
