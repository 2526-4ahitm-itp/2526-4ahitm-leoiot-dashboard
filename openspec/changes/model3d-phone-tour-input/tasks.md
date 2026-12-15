## 1. Markup and behaviour

- [x] 1.1 `navigation.ts`: "Add stop" carries a long and a short label ("+ Stop"), `aria-label` "Add stop"
- [x] 1.2 Each pending stop gets its position number and a remove button with `aria-label` "Remove <room>"
- [x] 1.3 Input gets `enterkeyhint="go"`
- [x] 1.4 In the phone layout, with 5 pending stops, "Add stop" and the input are disabled, the placeholder says the limit, and both are enabled again when a stop is removed; no limit on larger screens
- [x] 1.5 `ResizeObserver` writes the navigation element's height plus 8 px into `--below-search`
- [x] 1.6 Strings in `strings.ts`
- [x] 1.7 Correcting a stop: chip (phone) and "Edit" (larger screens) fill the field, "Save"/"✓ Save" writes it back in place, Enter saves, Escape cancels, "Go" saves first; "Save" is disabled unless the field holds a room of the building; the remove control reads "X"
- [x] 1.8 "Add stop" and "Go" are greyed out unless the field holds a room of the building ("Go" also with an empty field and added stops); Enter says why

## 2. Phone styles

- [x] 2.1 The phone block: `.nav-panel` wraps, the chip list gets `order: 2` and a full-width line, and the input gets `min-width: 110px` and a single line's height
- [x] 2.2 Chip styles: pill, number, room id, 44 × 44 × button; long labels hidden and short ones shown on phones only
- [x] 2.3 Larger screens unchanged (check the desktop panel at 1366 × 768)

## 3. Tests and checks

- [x] 3.1 Unit tests: the phone limit of 5 disables and re-enables "Add stop" and the field; no limit outside the phone layout; remove renumbers; the accessible names stay
- [x] 3.2 `npm ci && npm test && npm run build` in `leoiot-3d/explorer`
- [x] 3.3 Headless phone checks at 360 × 740, 320 × 640 and 740 × 360:
  - 0, 3 and 5 stops;
  - field width ≥ 110 px;
  - no overlap of the box with the panel or route list (`dev/phone-check.js`);
  - tap targets ≥ 44 px.
- [ ] 3.4 On a real phone: plan a tour of three rooms, remove one, start it with the keyboard's "Go"
