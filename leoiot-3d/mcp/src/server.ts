// Entry point of the MCP server of the 3D explorer (spec model3d/ai-connector).
//
//   MCP_MQTT_URL     broker WebSocket, default ws://localhost:9001 (compose.yaml sets vm23's /mqtt)
//   MCP_PUBLIC_BASE  where the links point to, default https://vm23.htl-leonding.ac.at
//   MCP_HOST         listen address, default 127.0.0.1 (the explorer's nginx shares the network namespace)
//   MCP_PORT         listen port, default 8095

import { RoomStore } from 'leoiot-3d-explorer/src/core/store';
import { createHttp } from './http';
import { connectLive } from './live';

const mqttUrl = process.env.MCP_MQTT_URL || 'ws://localhost:9001';
const publicBase = process.env.MCP_PUBLIC_BASE || 'https://vm23.htl-leonding.ac.at';
const host = process.env.MCP_HOST || '127.0.0.1';
const port = Number(process.env.MCP_PORT || 8095);

const store = new RoomStore();
const live = connectLive(mqttUrl, store);
const http = createHttp({ store, publicBase, now: Date.now }, live.connected);
http.listen(port, host, () => console.log(`MCP server on http://${host}:${port}/3d/mcp, links to ${publicBase}`));

function shutdown(): void {
  http.close();
  void live.close().finally(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
