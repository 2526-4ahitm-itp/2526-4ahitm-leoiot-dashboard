# leoiot-3d

New 3D building model and navigation.

| | |
|---|---|
| **Owning team** | 3D-Modell — Paul Kreinecker, Jonas Leitner |
| **Status** | In development: `model3d-building-explorer` |
| **Spec group** | `openspec/specs/model3d/` (changes are named `model3d-…`) |
| **Address** | `/3d/` (container on `127.0.0.1:8091`); MCP server for AI assistants at `/3d/mcp` |

## Dependency rule

This sub-project may depend only on the interfaces specified in the `platform` spec group (`openspec/specs/platform/`). It must not import, copy or mount anything from `legacy/` or from a sibling sub-project. Legacy logic is re-specified and re-implemented, never referenced.

One exception, decided by the team: the glTF models in `explorer/models/` were copied from `legacy/frontend/` (data assets only, design D1 of `model3d-building-explorer`, which also records the edit to `Model1F.gltf` and `Model2F.gltf`).

## Replaces from `legacy/`

- `legacy/frontend/`

## Layout

```
leoiot-3d/
├── compose.yaml          deploy unit: the explorer on 127.0.0.1:8091, the MCP server beside it
├── compose.dev.yaml      local test stack, never deployed
├── dev/                  configuration of the local test stack
├── temporary-simulator/  TEMPORARY stopgap for room-climate data, delete it later
├── mcp/                  MCP server for AI assistants (Node, TypeScript), uses explorer/src/core and src/nav
└── explorer/             the 3D building explorer (Vite, TypeScript, three.js, mqtt.js)
    ├── models/           the building models (glTF)
    ├── scripts/          dev tools, e.g. generate-room-positions.mjs (see Navigation below)
    ├── dev/publish.mjs   development publisher of simulated room-climate readings
    ├── src/core/         pure logic, unit-tested
    ├── src/live/         broker connection
    ├── src/nav/          corridor waypoints/segments and pathfinding (model3d/room-navigation)
    ├── src/scene/        three.js scene
    ├── src/ui/           buttons, panel, navigation search, texts (ui/strings.ts)
    └── tests/
```

## Live data

The explorer reads the room-climate live data of `platform/data-contract` from `/mqtt` of the host that served the page, without credentials. It has no token and no configuration. On vm23 every room shows "No data for room" until the sensors collector or simulator publishes.

**Temporary:** `temporary-simulator/` generates made-up room-climate values so that the explorer has something to display until the sensors team publishes. It is off unless the host switches it on, and it gets deleted then; see its README.

## Navigation

The navigation control (top-left toggle, spec `model3d/room-navigation`) searches for a room and draws a route to it, starting from the Aula (ground floor) or the gym entrance and crossing floors via the stairs waypoint where needed. Since the structure is opaque, the view starts on the floor the route itself begins on and reveals the rest one floor at a time — via the floor buttons, the up/down arrow keys, or the bottom-centre "Next floor ↑" control, with "Previous floor ↓" to step back — with a small, fully coloured dot at every real turn and every stairs crossing, explained in a same-coloured legend on the right (`src/ui/routeLegend.ts`, sectioned by floor so an earlier floor's markers stay listed as later ones are revealed); the route itself draws in rather than popping into view when a new floor is revealed. The marker data itself is computed in `src/nav/markers.ts`. The legend's "Print route" button (or the browser's own print command) prints the whole route, one floor per section with a picture rendered by `Viewer.snapshot` and its markers as numbered steps (`src/ui/routePrint.ts`); Enter in the search box works like "Go", and the destination's number sits large and faint behind the model (`src/ui/roomWatermark.ts`). While a heatmap is on, its colour scale (same stops as the room colours, `scaleStops` in `src/core/colours.ts`) shows on the right above the route legend (`src/ui/heatmapLegend.ts`). On floors `U`/`E`/`1`/`2` it's a real shortest-path search over an explicit waypoint adjacency graph the project owner described directly from `legacy/frontend/waypoints.gltf` (`CORRIDOR_ADJACENCY`/`STAIR_ADJACENCY` in `src/nav/legacyData.ts`) — two earlier attempts to *infer* that adjacency (by raw proximity, then by proximity to a hallway segment) each got a real connection wrong. The gym (`T`) still matches legacy's own greedy walk (always move to the reachable waypoint that most reduces the remaining distance), out of scope for the real-adjacency rework so far. `src/nav/route.ts` is a fresh implementation either way, not copied code; `src/nav/legacyData.ts` re-types legacy's hand-placed waypoints and hallway segments as plain data. `scripts/generate-room-positions.mjs` reads every room's real-world centre and each floor's walking height from the models and writes `src/nav/room-positions.generated.ts`. Re-run it whenever a file under `models/*.gltf` changes:

```bash
cd explorer
node scripts/generate-room-positions.mjs
```

`/3d/?navigate=<stops>` starts navigation once the models have loaded, as adding the stops and "Go" would: one room id (`?navigate=203`) or several separated by commas, at most 10 (`?navigate=105,203,E26`). It wins over `?room=`; an unknown room or a mix of gym and building opens the search with the same message as typing it (`addressAction` in `src/core/roomAddress.ts`). The MCP server's route answers link there. While a route is active the address names its stops (written with `history.replaceState`, no new history entry), so reloading or copying it reproduces the route.

On larger screens "◂ QR" at the bottom right opens a QR code of that address, or of `/3d/` without a route, to open it on a phone (`src/ui/qrCode.ts`, `src/ui/routeLink.ts`; encoded with `uqr`). It is hidden in the phone layout and on paper.

Known gap, inherited from legacy: `T12` in the gym never reaches its own door — it's the one gym room legacy's own logic never names in any of its per-intersection rules, so the walk runs out of places to go. `tests/nav-graph.test.ts` and `tests/route.test.ts` cover the data and the pathfinder.

## AI assistants (MCP)

`mcp/` is a read-only [Model Context Protocol](https://modelcontextprotocol.io) server (spec `model3d/ai-connector`, change `model3d-ai-connector`). Added to an assistant as a custom MCP server (connector) with the address `https://vm23.htl-leonding.ac.at/3d/mcp` and no authentication, it answers questions about the rooms with four tools:

| Tool | Answers |
|---|---|
| `search_rooms` | room ids containing a text, with floor and link |
| `room_climate` | one room's CO₂ (with status), temperature, measuring time, whether outdated, link |
| `rooms_climate` | rooms by CO₂ or temperature, optionally above/below a value, highest or lowest first |
| `route_to` | the route from the entrance as steps floor by floor, and a link that starts it in the explorer (`/3d/?navigate=<room>`) |

It imports the explorer's own rules (`explorer/src/core`, `src/nav`, `src/ui/strings.ts`) through the `file:../explorer` dependency, so an answer never contradicts the view; `tests/rooms.test.ts` also fails if one of those modules starts needing a browser. It reads live data like the explorer, from the public `/mqtt` without credentials (`MCP_MQTT_URL`), and builds its links from `MCP_PUBLIC_BASE`. It is stateless (Streamable HTTP, JSON answers, no session).

On vm23 the container shares the explorer's network namespace (`network_mode: "service:explorer"`); the explorer's nginx forwards `/3d/mcp` to `127.0.0.1:8095` with a rate limit in total, 600 requests a minute (429 above it; per client address once the host proxy passes the address on, issue #232) and a 64 KiB body limit. The container reaches `/mqtt` through the host's own public name, which `extra_hosts` on `explorer` points at the Docker host gateway, because vm23 does not route a container's traffic to its own public address (hairpin). If the `mcp` container is down, only `/3d/mcp` answers 502. Start or rebuild the two together (`docker compose up -d`, as the deployment does): recreating `explorer` alone leaves `mcp` in the old container's network namespace, and `/3d/mcp` answers 502 until `mcp` is recreated too. `GET /3d/mcp/healthz` answers `ok` and whether the broker connection is up.

### Adding it to an assistant

Every assistant connects from its vendor's cloud, so it reaches only the public address, never a local one. Add it with the URL `https://vm23.htl-leonding.ac.at/3d/mcp`, a name such as "LeoIoT 3D", and no authentication (no OAuth, no API key).

| Assistant | Where | Plan / account tried | All four questions work | Checked |
|---|---|---|---|---|
| Claude (claude.ai, desktop app) | Settings → Plugins → add a custom connector | Pro | yes | 2026-12-14 |
| ChatGPT (web) | Plugins → Add → Add custom MCP server | Free | yes | 2026-12-14 |
| Gemini (web app) | switch on developer mode, then create a new custom app (MCP server) | Free (Austria) | yes | 2026-12-14 |

Questions to try, one per tool:

- "Which room numbers contain 20?" (`search_rooms`)
- "How is the air in room 105?" (`room_climate`)
- "Which rooms have CO₂ above 600 ppm?" (`rooms_climate`)
- "How do I get to room 203?" (`route_to`; the answer's link starts the route in the explorer)

Each answer should contain a link to `https://vm23.htl-leonding.ac.at/3d/…`. The step-by-step guide for users is the "AI assistants" page of the documentation site (`src/content/docs/en/docs/ai-assistants.md`). Vendors change menus and plans often: the table records what was tried on the date given, not a promise.

## Develop and test

Node 22 and Docker with Compose. All commands below run from `leoiot-3d/`.

**Unit tests and build** (what CI runs):

```bash
cd explorer
npm ci
npm test
npm run build
```

**Fast iteration** with the Vite dev server at <http://localhost:5173/3d/>. It forwards `/mqtt` to the development broker:

```bash
docker compose -f compose.dev.yaml up -d mosquitto
cd explorer
npm run dev
```

To watch the real broker on vm23 instead (read-only), start the dev server with `EXPLORER_MQTT_TARGET=wss://vm23.htl-leonding.ac.at npm run dev`.

The MCP server the same way (in `mcp/`): `npm ci && npm test && npm run build`. `npm run dev` bundles and starts it on <http://127.0.0.1:8095/3d/mcp>, reading the development broker (`MCP_MQTT_URL`, default `ws://localhost:9001`).

**Production-like test**: the real explorer and MCP images behind a proxy that behaves like vm23 (`/3d/`, `/3d/mcp` and `/mqtt` on one host), at <http://localhost:8000/3d/>:

```bash
docker compose -f compose.dev.yaml up -d --build
```

**Test data**: publish simulated readings to the development broker (both ways above use it):

```bash
cd explorer
npm run dev:publish              # fixed set, live updates every 5 s, fixed set again every minute; Ctrl+C stops
npm run dev:publish -- --once    # fixed set only
npm run dev:publish -- --clear   # remove what it published
```

The fixed set covers every floor and the gym: CO₂ at the FR-07 limits (599/600, 1200/1201 ppm), rooms with CO₂ or temperature only, two stale rooms (`154`, `E581`) and rooms without any message (for example `106`, `U08`).

**Try the MCP server** with the MCP Inspector against the running stack (or `npm run dev` in `mcp/`, then use port 8095):

```bash
npx @modelcontextprotocol/inspector                       # web UI; transport "Streamable HTTP", URL http://localhost:8000/3d/mcp
npx @modelcontextprotocol/inspector --cli http://localhost:8000/3d/mcp --transport http --method tools/list
npx @modelcontextprotocol/inspector --cli http://localhost:8000/3d/mcp --transport http \
  --method tools/call --tool-name route_to --tool-arg room=203
```

**Stop the stack**: `docker compose -f compose.dev.yaml down`.

Ports (all on `127.0.0.1`, changeable with the variables): proxy 8000 (`DEV_PROXY_PORT`), broker 1883 (`DEV_MQTT_PORT`) and 9001 WebSocket (`DEV_MQTT_WS_PORT`), dev server 5173. The publisher uses `DEV_MQTT_URL` (default `mqtt://localhost:1883`).
