# Continue: model3d-ai-connector (issue #206, AI connector for the 3D explorer)

You are continuing work from an earlier session. Read this whole prompt before acting.
Repository rules (AGENTS.md / CLAUDE.md) still apply.

## Goal

Issue #206 "AI Connector": as a user I want to use my AI of choice (Claude, ChatGPT, Gemini) with the website. Acceptance criteria are in the issue (written 2026-12-14): an MCP server at `https://vm23.htl-leonding.ac.at/3d/mcp` without login; room climate (CO₂, temperature, status, outdated), rooms filtered by high/low values, room search, route as floor-by-floor steps, a 3D link in every room answer (route answers start the route), read-only.

## Where things are

- Main checkout: `/home/jonidoni/IdeaProjects/2526-4ahitm-leoiot-dashboard` on `main`. Do not work there.
- Task worktree: `/home/jonidoni/IdeaProjects/leoiot-model3d-ai-connector`, branch `feat/model3d-ai-connector`, pushed. Commit `c10e5d3` holds the OpenSpec change `openspec/changes/model3d-ai-connector/` (proposal, design D1–D7, tasks groups 1–7, delta specs `specs/model3d/ai-connector/spec.md` (new, 7 requirements) and `specs/model3d/room-navigation/spec.md` (ADDED "Navigation can be started from the address", `/3d/?navigate=<room>`)). **No pull request yet** (user's choice). No code written.
- Prerequisite `platform-services-read-room-climate` is **merged** (PR #222, merge commit `10b3fe6` on main): `platform/data-contract` now lets services read `leoiot/room-climate/#` over `/mqtt` like browsers. Its change folder is still in `openspec/changes/` on main: not yet synced into `openspec/specs/platform/data-contract/spec.md` nor archived. Its worktree `/home/jonidoni/IdeaProjects/leoiot-platform-services-mqtt` (branch `docs/platform-services-read-room-climate`, merged) can be removed.
- Branch `feat/model3d-ai-connector` was cut from `d21c1a6`, before #222; merge `origin/main` into it before the PR.

## Done so far

- Explored #206, wrote its acceptance criteria into the issue.
- Drafted and merged the platform change (#222); drafted and pushed the model3d change.
- Earlier the same day: #207 (phone layout, floor animation) shipped to vm23 via #219/#221; `model3d-mobile-layout` archived (#220).

## Decisions (from the user, 2026-12-14)

- All four use cases: room climate, rooms by condition, room search, route; plus links.
- Must work with Claude, ChatGPT and Gemini, not tied to one vendor → MCP (Streamable HTTP, stateless).
- Read and answer only; controlling the 3D view only via a link (`?navigate=`), not required beyond that.
- Live data over the public, anonymous, read-only `/mqtt` (no own broker account). Live only, no history.
- Architecture chosen by the assistant and accepted ("you do you"): server at `/3d/mcp` via the explorer container's nginx, `mcp` container with `network_mode: "service:explorer"` (no host-proxy change; explorer uses `network_mode: bridge` because of the 172.18 Wi-Fi clash of 2026-11-02); reuse the explorer's `src/core` and `src/nav` as a `file:../explorer` dependency.
- Elias Pointinger (platform) is ill; the user decided not to wait and to inform him afterwards. A GitHub mention in PR #222 already notified him once (removed right after).

## Not wanted

- The website must not be affected: the static `/3d/` site, `/mqtt` and the host proxy stay unchanged; an `mcp` failure may only break `/3d/mcp`.
- No PR for `feat/model3d-ai-connector` until the user says so.
- No co-author trailer other than the session's own attribution.

## Open questions for the user

- Start implementing now (`/opsx:apply model3d-ai-connector`)? Not yet confirmed.
- Tell Elias about #222 (task 1.1 of the platform change) — the user does that.

## Next steps (proposals, confirm with the user)

1. Merge `origin/main` into `feat/model3d-ai-connector`; tick task 1.1 of `model3d-ai-connector` (prerequisite merged).
2. Implement per `tasks.md` groups 2–5 (explorer `?navigate=`, `leoiot-3d/mcp` component, compose/nginx/smoke route, checks).
3. Separately: sync and archive `platform-services-read-room-climate` (RENAMED + MODIFIED requirement in `platform/data-contract`), remove its worktree and branch.
4. After deploy: tasks 6 (hairpin `/mqtt` from vm23) and 7 (try Claude/ChatGPT/Gemini, document which plans can add a custom MCP server).

## How to run and check

- Local broker + data: `docker compose -f leoiot-3d/compose.dev.yaml up -d mosquitto`, then `npm run dev:publish` in `leoiot-3d/explorer`; explorer dev server `npm run dev` → http://localhost:5173/3d/.
- Checks: `.github/ci/affected.sh origin/main HEAD`, then per AGENTS.md (`node`: `npm ci && npm test && npm run build`; `image`: `.github/ci/image-build.sh <dir>`; `compose`: `docker compose -f leoiot-3d/compose.yaml config -q`).
- MCP testing: the MCP Inspector (`npx @modelcontextprotocol/inspector`) against the local server.

## Gotchas

- `openspec validate <change> --strict` reports "No deltas found" for every change in this repo (CLI 1.4.1 does not read nested `specs/<group>/<capability>/` deltas); validate main specs with `openspec validate model3d/<capability> --type spec --strict`.
- Shared explorer materials: wall/glass/metal materials are shared across all models (`scene/materials.ts`) — clone before changing per model.
- `.github/ci/smoke-routes` is a shared file (its own PR or agreed).
- No browser automation was available (Claude in Chrome not connected); the user checks the UI themselves.

## Working style

- Ask when something is unclear; do not assume. Explain options briefly with a recommendation.
- Commit, push, open or merge PRs only when the user asks; merge with `--merge` once `ci-ok` is green.
- Keep specs, proposal, design and tasks in step with every code change.
- Answer tersely.
