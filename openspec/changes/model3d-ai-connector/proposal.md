# Proposal

## Why

Issue #206: people want to ask the AI assistant they already use (Claude, ChatGPT, Gemini) about the school's rooms instead of opening the 3D explorer: how the air is in a room, which rooms are too warm or have too much CO₂, where a room is and how to get there. Today an AI can only guess links; the live values sit behind MQTT and the routes inside the browser code.

## What Changes

- A new component `leoiot-3d/mcp`: a read-only **MCP server** (Model Context Protocol, the open standard for connecting AI assistants to tools) at `https://vm23.htl-leonding.ac.at/3d/mcp`, without login. Its tools:
  - **search_rooms**: rooms matching part of a room id or name, with their floor;
  - **room_climate**: one room's current CO₂ and temperature, the CO₂ status (good / elevated / high), when it was measured and whether it is outdated;
  - **rooms_climate**: all rooms with current values, optionally only those above or below a CO₂ or temperature value, sorted;
  - **route_to**: the route from the entrance to a room as floor-by-floor steps (turns, stairs, arrival).
  Every room answer carries a link to the room in the 3D explorer; a route answer links to a view that starts the route.
- The 3D explorer starts navigation to a room opened as `/3d/?navigate=<room id>`.
- Live values are read over the public `/mqtt` like the explorer itself (requires `platform-services-read-room-climate`); rooms, routes and the CO₂ status come from the explorer's own code, so the AI gets exactly what the 3D view shows.
- Not in this change: history (needs database access), changing anything through the AI, controlling an open 3D view live, a login.

## Capabilities

### New Capabilities

- `model3d/ai-connector`: the MCP server: where it is reached, its tools and their answers, that it only reads, and its limits.

### Modified Capabilities

- `model3d/room-navigation`: new requirement "Navigation can be started from the address" (`/3d/?navigate=<room id>`).

## Impact

- New `leoiot-3d/mcp/` (Node 22, TypeScript, MCP TypeScript SDK, mqtt.js), using `leoiot-3d/explorer` as a local `file:` dependency for `src/core` and `src/nav`; Dockerfile with `build-context` `..`.
- `leoiot-3d/compose.yaml`: service `mcp` in the explorer container's network (`network_mode: "service:explorer"`).
- `leoiot-3d/explorer/nginx/explorer.conf`: `location /3d/mcp` forwarded to the MCP server, rate-limited.
- `leoiot-3d/explorer/src/`: handling of `?navigate=` on load.
- `.github/ci/smoke-routes`: the MCP server's health path (shared file, own pull request or agreed).
- Depends on `platform-services-read-room-climate` being merged first. No change to the broker, proxy, database, `leoiot-sensors/` or `leoiot-pv/`.
