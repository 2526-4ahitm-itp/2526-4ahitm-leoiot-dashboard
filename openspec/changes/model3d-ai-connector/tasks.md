## 1. Prerequisite

- [x] 1.1 `platform-services-read-room-climate` merged (platform maintainers agree).

## 2. Explorer: `?navigate=`

- [x] 2.1 Read `navigate` from the address after loading (`core/roomAddress.ts`), start navigation like "Go"; `navigate` wins over `room`; unknown room → "Room not found.". Unit-test the address parsing.

## 3. MCP server component

- [x] 3.1 `leoiot-3d/mcp/`: `package.json` (Node 22, `@modelcontextprotocol/sdk`, `mqtt`, `"leoiot-3d-explorer": "file:../explorer"`), `tsconfig.json`, `build-context` (`..`), Dockerfile (with `Dockerfile.dockerignore`), esbuild bundle.
- [x] 3.2 Live store: mqtt.js subscription to `leoiot/room-climate/#` at `MCP_MQTT_URL`, `parseMessage` into a `RoomStore`, reconnect.
- [x] 3.3 Streamable HTTP endpoint, stateless, on port 8095 under `/3d/mcp`; `GET /3d/mcp/healthz`.
- [x] 3.4 Tools `search_rooms`, `room_climate`, `rooms_climate`, `route_to` with input/output schemas, `readOnlyHint`, text summary and structured content; links from `MCP_PUBLIC_BASE`.
- [x] 3.5 Tests (Vitest): each tool against a filled store (status at 599/600/1200/1201, outdated at 5 min, filters and order, unknown room, room without data); route steps for a route across three floors; the explorer modules import under Node.

## 4. Deployment

- [x] 4.1 `leoiot-3d/compose.yaml`: service `mcp`, `network_mode: "service:explorer"`, `MCP_MQTT_URL`/`MCP_PUBLIC_BASE`, healthcheck.
- [x] 4.2 `explorer/nginx/explorer.conf`: `location /3d/mcp` → `127.0.0.1:8095`, `proxy_buffering off`, `limit_req` 600/min in total (D6), `client_max_body_size 64k`. Check it with `nginx -t` in the built image; the static site must still answer while `mcp` is stopped (502 only for `/3d/mcp`).
- [x] 4.3 `.github/ci/smoke-routes`: `/3d/mcp/healthz` (shared file).
- [x] 4.4 Dev setup: `compose.dev.yaml` and README section (local broker, MCP Inspector).

- [ ] 4.5 Later, separate `platform-…` change: the host nginx passes the client address on for `/3d/` (applied by hand on vm23); then limit per address in the explorer's nginx (D6).

## 5. Checks

- [x] 5.1 `.github/ci/affected.sh origin/main HEAD` and the listed checks (`node`, `image`, `compose` for `leoiot-3d`).

## 6. On vm23 after the first deployment

- [x] 6.1 `/3d/mcp/healthz` answers and reports the broker connection up (the hairpin to the public `/mqtt` works). First deployment: `broker: disconnected` (hairpin); fixed by `extra_hosts` (#227), since 2026-12-14 `broker: connected`, `rooms_climate` returns live values.

## 7. Assistants

- [x] 7.1 Add the server in Claude, ChatGPT and Gemini; ask each of the four question types; note in `leoiot-3d/README.md` which product and plan can add it and how.
- [ ] 7.2 Jonas Leitner tries it and approves; tick the criteria in #206.
