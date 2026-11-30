# Continue: model3d-mobile-layout (issue #207, 3D explorer on phones)

You are continuing work from an earlier session. Read this whole prompt before acting.
Repository rules (AGENTS.md / CLAUDE.md) still apply.

## Goal

Issue #207 "3D Site Responsive": as a user I want the 3D explorer (`leoiot-3d/explorer`, Vite + TypeScript + three.js) to be fully usable on phones, portrait and landscape. Its acceptance criteria were written into the issue on 2026-11-30 (8 checkboxes: no overlaps at 360 × 740 and 740 × 360, no horizontal scroll, 44 px tap targets, search/Go/Clear/floor steps work, info panel readable/closable/minimises when navigation opens, ≥ 50 % of the screen shows the model, heatmap scale hidden on phones, route legend lists whole route by floor, collapsible, no Print).

## Where things are

- Main checkout: `/home/jonidoni/IdeaProjects/2526-4ahitm-leoiot-dashboard` on `main` (be72fe4). Do not work there.
- Task worktree: `/home/jonidoni/IdeaProjects/leoiot-model3d-mobile-layout`, branch `feat/model3d-mobile-layout`, pushed to origin. Commit `b1fc1bb` holds the OpenSpec change; this prompt file is committed on top. **No pull request yet — the user said so explicitly.**
- It is stacked on `docs/model3d-sync-building-explorer` (worktree `/home/jonidoni/IdeaProjects/leoiot-model3d-sync-specs`, commit `470fed5`), PR **#216** (open, `ci-ok` green, not merged). #216 copies the delta specs of the open change `model3d-building-explorer` into `openspec/specs/model3d/{building-viewer,room-climate-view,room-heatmap}/spec.md`. The user decided to keep all three files in #216.
- OpenSpec change: `openspec/changes/model3d-mobile-layout/` — `proposal.md`, `design.md`, `tasks.md` (6 groups, nothing ticked), delta specs:
  - `specs/model3d/phone-layout/spec.md` (new capability, 8 requirements),
  - `specs/model3d/building-viewer/spec.md` (MODIFIED "Start view shows the whole building", REMOVED "The layout does not break on small screens"),
  - `specs/model3d/room-heatmap/spec.md` (MODIFIED "The shown heatmap's colour scale is explained").
- Route legend and watermark requirements belong to `model3d/room-navigation`, still only in the open change `model3d-room-navigation` (not synced). Their phone behaviour is therefore specified in `model3d/phone-layout` instead.

## Done so far

- Analysed the phone layout from the code (`src/ui/styles.css`, `main.ts`, `app.ts`, `ui/*.ts`): floor steps overlap the bottom bar, nav toggle overlaps info panel, right column (heatmap scale + route legend) covers the model, landscape phones get the desktop layout.
- Spec sync (#216), change drafted and committed, issue #207 criteria updated.

## Decisions (from the user, all 2026-11-30)

- Phone layout = viewport width ≤ 600 px **or** height ≤ 500 px; covers 360 × 740 and 740 × 360, not tablets (768 × 1024). Landscape phones included.
- Criteria numbers: tap targets ≥ 44 × 44 px, model keeps ≥ 50 % of the screen.
- Heatmap colour scale: hidden on phones (value labels carry the numbers).
- Route legend on phones: a bottom sheet above the button bar listing the **whole route at once** (all floors, one section per floor, building order). Open when the route starts, Previous/Next floor hidden while open. ▾ arrow at its top collapses it; collapsed only a ▴ arrow above the bar + Previous/Next floor remain; ▴ reopens. State kept across rotation, new route starts open. No "Print route" on phones. 3D view still floor by floor. Desktop unchanged (legend revealed floor by floor, Print shown).
- Navigating on a phone: destination highlighted, info panel **not** opened. Selecting any room during a route, **the destination included**, ends the route entirely and shows that room's info panel.
- Opening the navigation panel minimises the info panel to a one-line bar (room id + expand); tapping it or selecting another room expands it. While the panel is expanded the nav toggle shows only a ➤ arrow icon (accessible name stays "Navigate to a room").
- Room-number watermark behind the model: hidden on phones only.
- Start camera and Reset View on phones: 25 % closer (`START_OFFSET × 0.75`), same direction/target; not re-framed on rotation; floor views unchanged.
- Zoom and watermark are design choices, **not** acceptance criteria in #207.

## Not wanted

- No compass icon (🧭).
- No pull request for `feat/model3d-mobile-layout` yet.
- Do not change `#216`'s scope.
- No co-author trailer for anyone other than the session's own attribution.
- No site-wide CSS hacks to force a mobile width for viewing; test with devtools device mode.

## Open questions for the user

None on the spec. Ask before implementing whether the user is ready to leave explore mode and start `/opsx:apply model3d-mobile-layout`, and whether to wait for #216 to merge first.

## Next steps (proposals, confirm with the user)

1. Have the user review the change in `openspec/changes/model3d-mobile-layout/`.
2. After #216 merges: rebase/merge `feat/model3d-mobile-layout` onto `main` (no force-push of shared branches; ask first).
3. Implement via `/opsx:apply model3d-mobile-layout` following `tasks.md`.
4. Verify per tasks group 6, user approves locally, then PR when the user says so.

## How to run and check

- Dev server: `cd /home/jonidoni/IdeaProjects/leoiot-model3d-mobile-layout/leoiot-3d/explorer && npm ci && npm run dev` → http://localhost:5173/3d/. (A dev server from the main checkout may still be running on port 5173; stop it or use another port.)
- Live test data: `docker compose -f leoiot-3d/compose.dev.yaml up -d mosquitto`, then `npm run dev:publish` in `leoiot-3d/explorer` (see `leoiot-3d/README.md`).
- Checks: `.github/ci/affected.sh origin/main HEAD`, then per AGENTS.md (`node leoiot-3d/explorer`: `npm ci && npm test --if-present && npm run build`; `image`: `.github/ci/image-build.sh leoiot-3d/explorer`).

## Gotchas

- Docker was broken: running kernel 7.3.5 while modules on disk are 7.3.6 → `failed to add the host ... pair interfaces: operation not supported`. A reboot fixes it; until then no local broker.
- `openspec validate <change> --strict` reports "No deltas found" for **every** open change in this repo (CLI 1.4.1 does not read nested `specs/<group>/<capability>/` deltas). Not specific to this change; CI does not run it. Main specs validate with `openspec validate model3d/<capability> --type spec --strict`.
- The Claude in Chrome extension was not connected in the last session, so no screenshots were possible.
- `openspec/specs/3d/` in the main checkout is an empty, untracked leftover of the `3d` → `model3d` rename.

## Working style

- Ask the user whenever something is unclear; do not assume.
- Explore/spec first; implement only when the user asks.
- Answer tersely.
