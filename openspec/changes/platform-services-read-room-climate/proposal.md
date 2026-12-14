# Proposal

## Why

The 3D team builds an MCP server (`model3d-ai-connector`, issue #206) so that people can ask their AI assistant about the rooms' current CO₂ and temperature. That server needs the room-climate live data. The contract offers it anonymously and read-only at `/mqtt`, but names only browsers as readers ("Browsers read room-climate live data from the broker"). A service using the same path would rely on something the contract does not promise.

## What Changes

- `platform/data-contract`, "Browsers read room-climate live data from the broker": services may read room-climate live data the same way as browsers, over `/mqtt`, without credentials and with exactly the same rights (subscribe to `leoiot/room-climate/#`, nothing else, no publishing). The requirement is renamed to "Browsers and services read room-climate live data from the broker".
- Nothing else: no change to the broker, its accounts, the proxy or its connection limit (20 open connections per client address, which a service stays far below), and no change for any existing reader or writer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `platform/data-contract`: the anonymous read-only WebSocket access at `/mqtt` is open to services as well as browsers.

## Impact

- Specification only. No code, configuration or deployment changes.
- Allows `leoiot-3d/mcp` (change `model3d-ai-connector`) to read live data without its own broker account.
- Owners: platform (the repository maintainers); informed after merging. No open change touches this requirement (`platform-room-climate-measured-time` and `platform-room-picker` change other requirements of the contract).
