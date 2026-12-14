## Context

The explorer's room logic is plain TypeScript without three.js or DOM: `src/core` (`co2Status`, `freshness`/`STALE_AFTER_MS`, `parseMessage`, `RoomStore`, `filterRooms`, `floorOf`) and `src/nav` (`routeTo`, `knownRooms`, `routeFloors`, `routeMarkers`, `room-positions.generated.ts`). Checked 2026-12-14: none of these imports three.js or the browser.

The explorer container runs with `network_mode: bridge` (`leoiot-3d/compose.yaml`; Compose's own network once took 172.18.0.0/16, the IoT Wi-Fi, on 2026-11-02). The host nginx forwards everything under `/3d/` to it (`127.0.0.1:8091`); the broker is open anonymously and read-only at `/mqtt` (listener 9001 behind the proxy, `limit_conn 20` per address).

Decided by Jonas Leitner on 2026-12-14 for #206: all four use cases; Claude, ChatGPT and Gemini, not tied to one vendor; read and answer only, view control only through a link; live data over the public `/mqtt`; no history.

## Goals / Non-Goals

**Goals:** one vendor-neutral, read-only MCP endpoint at `/3d/mcp`; answers identical to what the explorer shows; no change to the platform's proxy, broker or database.

**Non-Goals:** history, write tools, live control of an open tab (WebMCP), login, a per-vendor plugin.

## Decisions

### D1. MCP over Streamable HTTP, stateless

MCP is the protocol the major assistants support for custom tools; Streamable HTTP is its current remote transport. The server is stateless (a new transport per request, no session id): every tool answer depends only on the live store, so nothing has to be remembered between calls and the server can restart at any time. It answers with plain JSON, not an event stream (`enableJsonResponse`), since no tool streams; only `POST` is accepted (405 for `GET`/`DELETE`). Built with the official MCP TypeScript SDK (`@modelcontextprotocol/sdk`), Node 22, as `leoiot-3d/mcp`.

Alternatives: a REST API plus a separate plugin per vendor (three integrations instead of one); WebMCP in the page (only works with the tab open and with few browsers so far).

### D2. Reuse the explorer's code as a local dependency

`leoiot-3d/mcp/package.json` depends on `"leoiot-3d-explorer": "file:../explorer"` and imports `src/core`, `src/nav` and the floor and status names of `src/ui/strings.ts` directly. `tsc --noEmit` type-checks them with the server; esbuild bundles server, explorer modules and dependencies into one `dist/server.js` (the explorer's extensionless imports do not run under plain Node), so the image holds Node and that file only. The explorer's `filterRooms` got an optional limit (the search box keeps 8, `search_rooms` uses 20). The Dockerfile is built from `leoiot-3d/` (`mcp/build-context` = `..`), so CI checks the MCP server whenever the explorer changes (`affected.sh` follows `file:` dependencies). One rule set, so an answer can never contradict the view.

Alternative: copying the logic — would drift.

### D3. Live data: one subscription over the public `/mqtt`

On start the server connects with mqtt.js to `MCP_MQTT_URL` (default `wss://vm23.htl-leonding.ac.at/mqtt` in production, `ws://localhost:9001` in development), subscribes to `leoiot/room-climate/#` and keeps every room in a `RoomStore`, exactly as the explorer does; reconnects on its own. Allowed by `platform-services-read-room-climate`, which must be merged first.

### D4. Reached through the explorer's nginx, sharing its network

```
browser / AI client ──HTTPS──▶ host nginx  /3d/  ─▶ 127.0.0.1:8091
                                                    explorer container nginx
                                                      ├─ /3d/…         static
                                                      └─ /3d/mcp…  ─▶ 127.0.0.1:8095 (mcp)
mcp container: network_mode "service:explorer" (same network namespace)
                └─ wss://vm23…/mqtt ─▶ host nginx ─▶ broker :9001
```

The `mcp` service uses `network_mode: "service:explorer"`, so it shares the explorer's network namespace: the explorer's nginx reaches it at `127.0.0.1:8095`, no Compose network is created (the 172.18 problem stays away) and the host proxy needs no new route. The explorer's nginx adds `location /3d/mcp` with `proxy_pass http://127.0.0.1:8095`, `proxy_buffering off` and `limit_req` (D6). The server listens on `127.0.0.1` only. `explorer` and `mcp` must be (re)created together (`docker compose up -d`, as the deployment does): recreating `explorer` alone leaves `mcp` in the old namespace (502 until `mcp` is recreated, seen in the dev stack).

Alternative: a new host-proxy route to its own port — a platform change for no gain.

### D5. Tool shapes

All tools have `annotations.readOnlyHint: true` and return a short text summary (for assistants that only read text) plus `structuredContent` with an output schema.

| Tool | Input | Output (per room) |
|---|---|---|
| `search_rooms` | `query` | `room`, `floor`, `link` (max 20) |
| `room_climate` | `room` | `co2` {ppm, status, measuredAt}, `temperature` {celsius, measuredAt}, `outdated`, `link`; or "no data" |
| `rooms_climate` | optional `measure` (`co2`/`temperature`), `above`, `below`, `order` (`highest`/`lowest`), `includeOutdated` | list as `room_climate` |
| `route_to` | `room` | `steps[]` (text, floor), `floors[]` in walking order, `link` (`?navigate=`) |

Links use `MCP_PUBLIC_BASE` (default `https://vm23.htl-leonding.ac.at`). Step texts come from the same marker logic as the legend and the printed route (start, turns, stairs naming the floor, arrival), in English like the explorer.

### D6. Limits and health

nginx `limit_req` 600 requests per minute **in total** with a burst of 100, 429 above; request bodies capped at 64 KiB in nginx and in the server (413). `GET /3d/mcp/healthz` is not limited; it answers `ok` when the server runs and says whether the broker connection is up, used by the Compose healthcheck and `.github/ci/smoke-routes`.

In total, not per client address (found during implementation, decided by Jonas Leitner on 2026-12-14): the host nginx's `location /3d/` sets neither `X-Real-IP` nor `X-Forwarded-For`, so the explorer's nginx sees the Docker gateway as the address of every request, and a per-address limit would be one shared limit of 60. Later, in a separate `platform-…` pull request applied by hand on vm23, the host passes the address on (`proxy_set_header X-Real-IP $remote_addr` in `/3d/`) and the explorer's nginx limits per address (`set_real_ip_from` the Docker bridge, `real_ip_header X-Real-IP`).

### D7. `?navigate=` in the explorer

On load, after the models are there, `main.ts` reads `navigate` from the address (same decoding as `room`, `core/roomAddress.ts`) and calls the same `go(room)` as the search box; `navigate` wins over `room`. An unknown room shows the navigation's "Room not found." message.

## Risks / Trade-offs

- [The MCP container reaches its own host's public name for `/mqtt` (hairpin)] → it did **not** work on vm23 (first deployment, 2026-12-14: `connack timeout`, the name resolves to 192.88.24.123 and the connection hangs). Fixed without a platform change: `extra_hosts: vm23.htl-leonding.ac.at:host-gateway` on `explorer` (shared by `mcp` through its network namespace) points the name at the host's side of the Docker bridge, where the host nginx answers; the certificate still matches the name. Checked on vm23 with a throw-away container on the default bridge.
- [Support for custom MCP servers differs between assistants and their plans] → the server follows the standard; task 7 tries Claude, ChatGPT and Gemini and notes in the README which product and plan can add it and how. Not promised beyond that.
- [Public endpoint] → read-only tools, rate limit, small bodies, no secrets in the container.
- [The limit is shared by all clients until the host passes the client address on] → one client flooding `/3d/mcp` makes the AI connector answer 429 for everyone for a short time; the page and the health check are not limited. Per-address limit later (D6, issue #232).
- [A failing `mcp` image build fails `docker compose up` of the whole unit] → CI builds the image on every change to `leoiot-3d/mcp` or the explorer; the running explorer stays up when a rollout fails.
- [Explorer code used in Node] → it has no browser imports today; a test in `leoiot-3d/mcp` imports it under Node, so a future browser-only import fails CI.

## Effect on the website

The 3D page, `/mqtt` and the host proxy are unchanged. New: the optional `?navigate=` address (without it nothing changes) and one `location` in the explorer's nginx. If the `mcp` container is down, only `/3d/mcp` fails; the risks above only affect the AI connector, never the page.

## Migration Plan

New service only; ships with the next promotion. Rollback: revert the merge. The explorer's static site is unaffected if the `mcp` service is down (nginx answers 502 for `/3d/mcp` only).

## Open Questions

- Which assistants (and plans) can add a custom MCP server today: verified in task 7.
