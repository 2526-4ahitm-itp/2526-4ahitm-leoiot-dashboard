## Context

`Navigation` (`src/ui/navigation.ts`) builds the search panel as:
- the list of pending stops (`ol.nav-pending-stops`, each item a room id and a "Remove" button);
- the input and the suggestions;
- the actions "Add stop", "Go" and "Clear";
- the error.

On larger screens the panel is a column, which works. The phone `@media` block turns `.nav-panel` into a single flex row, so the pending-stop list becomes a row item beside the input. Measured at 360 × 740 with three stops, in headless Chrome on 2026-12-15:

```
nav-pending-stops 118 × 180   input 22 × 188   Add stop 74 × 188   Go 44 × 188   Clear 52 × 188
```

The info panel and the route list are placed with `--below-search`, a fixed 74 px.

## Goals / Non-Goals

**Goals:**
- Readable stops and a usable field at 320–430 px wide, portrait and landscape phone.
- No overlap between a taller search box and the panel or route list below it.
- Larger screens unchanged.

**Non-Goals:**
- Reordering stops (drag and drop). Removing and re-adding is enough for a few stops.
- Showing the tour's stops in the search box while it is being walked. The route list (◂) lists the stop arrivals, and the box names the destination as before.
- Changing how a tour is routed or validated.

## Decisions

### D1 Two rows, fields first
```
┌────────────────────────────────────────────┐
│ [ 1A…              ] [+ Stop] [Go] [Clear] │  row 1: always the same
│ (1 105 ×) (2 203 ×) (3 E26 ×) (4 1Aula ×)  │  row 2: chips, wrap
│ (5 T19 ×)                                  │
└────────────────────────────────────────────┘
```
The panel becomes `flex-wrap: wrap`, and the chip list gets `order: 2; flex-basis: 100%`, so it always starts a line of its own below the controls. The DOM order stays as it is, so larger screens keep their column. The field stays at the top, where the phone spec puts the search, and the box only grows downwards.

Alternative considered: chips above the field. That reads in route order, but it moves the field down with every stop, so the thumb has to chase it.

### D2 Chips
A chip is the existing `li.nav-pending-stop`, restyled on phones only:
- a pill holding a small position number, the room id, and a × button;
- the × keeps the accessible name "Remove" plus the room, e.g. `aria-label="Remove 203"`, and gets a 44 × 44 tap area, so the chip is 44 px high;
- the label text "Remove" is hidden on phones; larger screens keep it.

### D2a Correcting a stop
`Navigation` keeps `editing`, the index of the stop being corrected:
- Starting a correction fills and focuses the field, and selects its text so typing replaces it.
- "Add stop" then reads "Save" ("✓ Save" on a phone) and writes the field back at that index.
- Enter saves; Escape, or the same stop's control again, cancels.
- "Go" saves first, so the field is not added as one more stop.
- While a stop is being corrected, the phone limit does not disable the field, so a full tour can still be corrected.
- Removing the stop being corrected cancels the correction; removing one before it shifts the index.

On a phone the chip (number and room) is a `<button>` and is the edit control. On larger screens the same button is clickable too, and a visible "Edit" button sits beside it, as asked for desktop. Both have the name "Edit <room>". The remove control reads "X" in both layouts and keeps the name "Remove <room>".

### D3 Short label, same control
On phones, CSS swaps the visible text of "Add stop" for "+ Stop": the button carries both spans and the phone block hides the long one. `aria-label` stays "Add stop" for screen readers. That takes about 64 px. With Go (44 px) and Clear (about 56 px) and the gaps, the field keeps about 150 px at 360 wide and about 110 px at 320 wide, so it needs `min-width: 110px`.

### D4 `--below-search` is measured
A `ResizeObserver` on the navigation element writes its `offsetHeight` plus 8 px into `--below-search` on `<html>`, the same way `controls.ts` writes `--bar-height`. The CSS default (74 px) stays as the first-paint value. Only the phone layout uses the variable, so larger screens are unaffected.

### D5 Keyboard and limit
- The input gets `enterkeyhint="go"`, so the phone keyboard's action key reads "Go". Enter already starts navigation (`model3d/room-navigation`, "Enter starts navigation from the search box").
- Phone limit `PHONE_MAX_STOPS = 5`, in `navigation.ts`. With 5 pending stops, "Add stop" and the input are disabled, and the input's placeholder becomes "Max. 5 stops" and a note "Tap Go to start." follows the last chip (the placeholder alone would be cut off in a 110–160 px field). Its typed text is cleared, so "Go" starts exactly the 5 stops. Removing a stop enables both again.
- `Navigation` learns whether the phone layout applies through `watchPhone` (`src/ui/phone.ts`). Rotating to a larger layout lifts the limit; rotating back with more than 5 pending stops keeps them, but adding is disabled until they are 5 or fewer.
- Larger screens have no limit, as now. The address keeps its own cap of 10 (`MAX_STOPS`).

## Risks / Trade-offs

- [Five chips take up to two lines at 320 px] → this happens only while planning; the box goes back to one row when the route starts (pending stops are cleared, as now).
- [Two visible labels for one button] → the accessible name is fixed by `aria-label`, and tests check it.
- [ResizeObserver loops] → it only writes a CSS variable that does not change the observed element's size.
