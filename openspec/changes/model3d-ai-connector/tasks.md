## 1. Prerequisite

- [ ] 1.1 `platform-services-read-room-climate` merged (platform maintainers agree).

## 2. Explorer: `?navigate=`

- [ ] 2.1 Read `navigate` from the address after loading (`core/roomAddress.ts`), start navigation like "Go"; `navigate` wins over `room`; unknown room → "Room not found.". Unit-test the address parsing.

## 3. MCP server component

- [ ] 3.1 `leoiot-3d/mcp/`: `package.json` (Node 22, `@modelcontextprotocol/sdk`, `mqtt`, `"leoiot-3d-explorer": "file:../explorer"`), `tsconfig.json`, `build-context` (`..`), Dockerfile.
- [ ] 3.2 Live store: mqtt.js subscription to `leoiot/room-climate/#` at `MCP_MQTT_URL`, `parseMessage` into a `RoomStore`, reconnect.
- [ ] 3.3 Streamable HTTP endpoint, stateless, on port 8095 under `/3d/mcp`; `GET /3d/mcp/healthz`.
- [ ] 3.4 Tools `search_rooms`, `room_climate`, `rooms_climate`, `route_to` with input/output schemas, `readOnlyHint`, text summary and structured content; links from `MCP_PUBLIC_BASE`.
- [ ] 3.5 Tests (Vitest): each tool against a filled store (status at 599/600/1200/1201, outdated at 5 min, filters and order, unknown room, room without data); route steps for a route across three floors; the explorer modules import under Node.

## 4. Deployment

- [ ] 4.1 `leoiot-3d/compose.yaml`: service `mcp`, `network_mode: "service:explorer"`, `MCP_MQTT_URL`/`MCP_PUBLIC_BASE`, healthcheck.
- [ ] 4.2 `explorer/nginx/explorer.conf`: `location /3d/mcp` → `127.0.0.1:8095`, `proxy_buffering off`, `limit_req` 60/min per address, `client_max_body_size 64k`. Check it with `nginx -t` in the built image; the static site must still answer while `mcp` is stopped (502 only for `/3d/mcp`).
- [ ] 4.3 `.github/ci/smoke-routes`: `/3d/mcp/healthz` (shared file).
- [ ] 4.4 Dev setup: `compose.dev.yaml` and README section (local broker, MCP Inspector).

## 5. Checks

- [ ] 5.1 `.github/ci/affected.sh origin/main HEAD` and the listed checks (`node`, `image`, `compose` for `leoiot-3d`).

## 6. On vm23 after the first deployment

- [ ] 6.1 `/3d/mcp/healthz` answers and reports the broker connection up (the hairpin to the public `/mqtt` works).

## 7. Assistants

- [ ] 7.1 Add the server in Claude, ChatGPT and Gemini; ask each of the four question types; note in `leoiot-3d/README.md` which product and plan can add it and how.
- [ ] 7.2 Jonas Leitner tries it and approves; tick the criteria in #206.
