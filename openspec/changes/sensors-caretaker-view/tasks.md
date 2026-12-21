# Tasks

Paths are in `leoiot-sensors/dashboard/` unless noted.

## 1. Check the window rule against a real window

- [ ] 1.1 (Elias, on site) In the empty room 105, with the box sending: window tilted for 30 minutes, closed for 60, wide open for 30, closed. Note the times and the weather. Best before the Christmas holidays; any cold day works. Done when the times are written into `design.md`.
- [ ] 1.2 Compare the readings of the test with the rule and adjust the constants in `design.md` and the spec if needed. Done when `design.md` says for both openings whether and after how many minutes the rule reacts.

## 2. Rules

- [x] 2.1 Add `src/core/caretaker.ts` with the rules of D2 and named constants. Verify with Vitest: one test per scenario of the spec for window, cold, warm, stayed warm and silent rooms, including gaps and a missing CO₂ value.
- [x] 2.2 Add recorded readings of room 105 as test data (10-minute means, 21 November to 21 December 2026). Verify that the window rule finds the 13 events of `design.md`, none on a weekend or overnight, and not the restart of 22 November.
- [x] 2.3 Add the queries of D3 to `src/core/flux.ts` and the loader with the five-minute refresh. Verify with tests for the query text, merging, a failed load that keeps the last result, and that `source = sensor` is always set.

## 3. Page

- [x] 3.1 Add `caretaker/index.html` as a second Vite input and `src/caretakerApp.ts` with its renderer: groups, counts, freshness, empty state, failed load, season note, simulated rooms, DE/EN. Verify with app tests using fake time, and that `npm run build` produces both pages.
- [x] 3.2 Style the page after `leoiot-sensors/DESIGN.md`. Verify in the browser at 360, 768 and 1440 px, light and dark, with ten entries, one entry and none: no horizontal scrolling, entries at least 44 px high.

## 4. Login

- [x] 4.1 Protect `/sensors/caretaker/` in `nginx/dashboard.conf.template` and write the login file in the start script (D5). Verify with the built image: without a login set up every name and password is refused (403); with one, 401 without or with a wrong password and 200 with the right one; `/sensors/`, `/sensors/?room=105`, `/sensors/?kiosk` open without login in all cases.
- [x] 4.2 In a pull request of its own, add the optional `env_file` to the dashboard service in `leoiot-sensors/compose.yaml` and the variable name to `.env.example`. Verify with `docker compose config -q` with and without the file.

## 5. Docs and release

- [x] 5.1 Update `leoiot-sensors/PRODUCT.md` (login exception, the page's purpose), `DESIGN.md` and `README.md` (address, rules, how to set and change the password). Verify that no credential is in the diff.
- [x] 5.2 `npm test`, `npm run build`, `.github/ci/image-build.sh leoiot-sensors/dashboard` and `openspec validate sensors-caretaker-view --strict` pass.
- [ ] 5.3 After the release: Elias creates the login file on vm23. Verify that `https://vm23.htl-leonding.ac.at/sensors/caretaker/` refuses without login and opens with it on a phone.
- [ ] 5.4 Show the page to the facility manager, ask the open questions of `design.md` and note the answers there.
