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

/** Whether `value`, trimmed, is one of `rooms`: only such a room can be added, saved or gone to. */
export function isKnownRoom(value: string, rooms: ReadonlySet<string>): boolean {
  return rooms.has(value.trim());
}

export interface SearchState {
  /** What the field holds. */
  readonly value: string;
  readonly pendingStops: number;
  readonly editing: boolean;
  readonly phone: boolean;
}

/**
 * Which of "Add stop" (or "Save") and "Go" are greyed out: neither accepts a field that does not hold
 * a room of the building. "Add stop" also needs a room in the field and room for another stop (phone
 * limit); "Go" with an empty field needs added stops to start over.
 */
export function searchButtonsDisabled(state: SearchState, rooms: ReadonlySet<string>): { addStop: boolean; go: boolean } {
  const value = state.value.trim();
  const known = isKnownRoom(value, rooms);
  if (state.editing) return { addStop: !known, go: !known };
  return {
    addStop: !known || stopLimitReached(state.pendingStops, state.phone),
    go: value === '' ? state.pendingStops === 0 : !known,
  };
}

/** Gives `button` the visible text `long` on larger screens and `short` in the phone layout (styles.css), named `name` for screen readers. */
function setLabels(button: HTMLButtonElement, long: string, short: string, name = long): void {
  button.replaceChildren(el('span', 'label-long', long), el('span', 'label-short', short));
  button.setAttribute('aria-label', name);
}

/** A button labelled as in {@link setLabels}. */
function shortLabelButton(className: string, long: string, short: string, name = long): HTMLButtonElement {
  const button = el('button', className);
  setLabels(button, long, short, name);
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
  private roomSet: ReadonlySet<string> = new Set();
  // Stops already committed with "add stop", waiting for "go"; the box's own current room, if any, is the implicit final stop.
  private pendingStops: string[] = [];
  // The added stop being corrected in the field, if any: "Add stop" saves it back at its place
  private editing: number | null = null;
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
    this.input.addEventListener('input', () => {
      // A "not found" for the field is out of date once it changes
      this.hideError();
      this.renderSuggestions();
      this.applyButtonStates();
    });
    // Enter in the search box does the same as "Go"; while a stop is being corrected it saves it, Escape cancels
    this.input.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape' && this.editing !== null) {
        e.preventDefault();
        this.stopEditing();
        return;
      }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      this.suggestions.replaceChildren();
      if (this.editing !== null) this.addStop();
      else this.go();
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
    this.roomSet = new Set(rooms);
    this.applyButtonStates();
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
    this.editing = null;
    this.pendingStops = [];
    this.renderPendingStops();
    this.input.value = room;
    this.suggestions.replaceChildren();
    this.applyButtonStates();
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
        this.applyButtonStates();
        this.input.focus();
      });
      this.suggestions.append(item);
    }
  }

  private renderPendingStops(): void {
    this.pendingStopsList.replaceChildren(
      ...this.pendingStops.map((room, i) => {
        const item = el('li', 'nav-pending-stop');
        item.classList.toggle('nav-pending-stop-editing', i === this.editing);
        // The chip itself is the edit control in the phone layout; larger screens show an "Edit" button instead
        const chip = el('button', 'nav-pending-stop-chip');
        chip.append(el('span', 'nav-pending-stop-number', String(i + 1)), el('span', 'nav-pending-stop-room', room));
        chip.setAttribute('aria-label', strings.navigation.editStopNamed(room));
        chip.setAttribute('aria-pressed', String(i === this.editing));
        chip.addEventListener('click', () => this.toggleEditing(i));
        const editButton = el('button', 'button nav-pending-stop-edit', strings.navigation.editStop);
        editButton.setAttribute('aria-label', strings.navigation.editStopNamed(room));
        editButton.addEventListener('click', () => this.toggleEditing(i));
        const remove = el('button', 'button nav-pending-stop-remove', strings.navigation.removeStop);
        remove.setAttribute('aria-label', strings.navigation.removeStopNamed(room));
        remove.addEventListener('click', () => this.removeStop(i));
        item.append(chip, editButton, remove);
        return item;
      }),
    );
    // After the last chip once the tour is full: what to do now
    if (stopLimitReached(this.pendingStops.length, this.phone)) this.pendingStopsList.append(el('li', 'nav-stop-limit', strings.navigation.stopLimitHint));
    this.applyStopLimit();
  }

  /** Starts correcting added stop `i` in the field, or stops if it is the one being corrected. */
  private toggleEditing(i: number): void {
    if (this.editing === i) {
      this.stopEditing();
      return;
    }
    this.hideError();
    this.editing = i;
    this.renderPendingStops();
    this.input.value = this.pendingStops[i];
    this.suggestions.replaceChildren();
    this.applyButtonStates();
    this.input.focus();
    this.input.select();
  }

  /** Greys out "Add stop"/"Save" and "Go" when the field does not hold a room of the building (see {@link searchButtonsDisabled}). */
  private applyButtonStates(): void {
    const disabled = searchButtonsDisabled(
      { value: this.input.value, pendingStops: this.pendingStops.length, editing: this.editing !== null, phone: this.phone },
      this.roomSet,
    );
    this.addStopButton.disabled = disabled.addStop;
    this.goButton.disabled = disabled.go;
  }

  /** Leaves the stop being corrected as it was. */
  private stopEditing(): void {
    this.editing = null;
    this.input.value = '';
    this.suggestions.replaceChildren();
    this.renderPendingStops();
  }

  private removeStop(i: number): void {
    this.pendingStops.splice(i, 1);
    if (this.editing === i) {
      this.editing = null;
      this.input.value = '';
    } else if (this.editing !== null && this.editing > i) this.editing--;
    this.renderPendingStops();
  }

  /**
   * In the phone layout, with the most stops a tour can have, no further room can be entered or added;
   * "Go" starts the tour. Correcting one of them is still possible. While a stop is being corrected,
   * "Add stop" saves it and the keyboard's action key reads "Done".
   */
  private applyStopLimit(): void {
    const editing = this.editing !== null;
    if (editing) setLabels(this.addStopButton, strings.navigation.saveStop, strings.navigation.saveStopShort);
    else setLabels(this.addStopButton, strings.navigation.addStop, strings.navigation.addStopShort);
    this.addStopButton.classList.toggle('nav-add-stop-saving', editing);
    this.input.enterKeyHint = editing ? 'done' : 'go';
    const full = !editing && stopLimitReached(this.pendingStops.length, this.phone);
    this.input.disabled = full;
    this.input.placeholder = full ? strings.navigation.stopLimit(PHONE_MAX_STOPS) : strings.navigation.searchPlaceholder;
    if (full) {
      this.input.value = '';
      this.suggestions.replaceChildren();
    }
    this.applyButtonStates();
  }

  /**
   * Adds the box's current room as a further stop — not the itinerary's last one, which "go" supplies
   * from the box directly — or, while a stop is being corrected, puts it back at that stop's place.
   */
  private addStop(): void {
    const room = this.input.value.trim();
    if (this.editing !== null) {
      // Enter and "Go" end up here too, so they say why nothing is saved
      if (!isKnownRoom(room, this.roomSet)) {
        if (room) this.showError(strings.navigation.notFound(room));
        return;
      }
      this.hideError();
      this.pendingStops[this.editing] = room;
      this.editing = null;
      this.input.value = '';
      this.suggestions.replaceChildren();
      this.renderPendingStops();
      return;
    }
    if (!room || stopLimitReached(this.pendingStops.length, this.phone)) return;
    if (!isKnownRoom(room, this.roomSet)) {
      this.showError(strings.navigation.notFound(room));
      return;
    }
    this.hideError();
    this.pendingStops.push(room);
    this.input.value = '';
    this.suggestions.replaceChildren();
    this.renderPendingStops();
  }

  private go(): void {
    // A stop still being corrected is saved first; the field then holds no further stop
    if (this.editing !== null) this.addStop();
    if (this.editing !== null) return;
    const room = this.input.value.trim();
    // "Go" is greyed out then; Enter still lands here and says why nothing starts
    if (room && !isKnownRoom(room, this.roomSet)) {
      this.showError(strings.navigation.notFound(room));
      return;
    }
    const stops = room ? [...this.pendingStops, room] : [...this.pendingStops];
    if (stops.length === 0) return;
    this.hideError();
    this.onNavigate(stops);
  }
}
