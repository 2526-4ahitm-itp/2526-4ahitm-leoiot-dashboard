import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoomStore } from 'leoiot-3d-explorer/src/core/store';
import { createHttp, MAX_BODY_BYTES } from '../src/http';

let server: Server;
let base: string;

beforeAll(async () => {
  const store = new RoomStore();
  store.apply('leoiot/room-climate/105', JSON.stringify({ room: '105', ts: Date.now(), co2: 850, temperature: 22.4 }));
  server = createHttp({ store, publicBase: 'https://example.test', now: Date.now }, () => true, () => undefined);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

function rpc(method: string, params: unknown = {}, id = 1): Promise<Response> {
  return fetch(`${base}/3d/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
}

describe('HTTP', () => {
  it('health check names the broker connection', async () => {
    const res = await fetch(`${base}/3d/mcp/healthz`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('ok\nbroker: connected\n');
  });

  it('lists the four tools, each read-only', async () => {
    const res = await rpc('tools/list');
    expect(res.status).toBe(200);
    const { result } = (await res.json()) as { result: { tools: { name: string; annotations: { readOnlyHint: boolean } }[] } };
    expect(result.tools.map((t) => t.name).sort()).toEqual(['room_climate', 'rooms_climate', 'route_to', 'search_rooms']);
    expect(result.tools.every((t) => t.annotations.readOnlyHint)).toBe(true);
  });

  it('answers a tool call with text and structured content', async () => {
    const res = await rpc('tools/call', { name: 'room_climate', arguments: { room: '105' } });
    const { result } = (await res.json()) as { result: { content: { text: string }[]; structuredContent: { co2: { status: string } } } };
    expect(result.content[0].text).toContain('850 ppm (elevated)');
    expect(result.structuredContent.co2.status).toBe('elevated');
  });

  it('an unknown room is an error naming it', async () => {
    const res = await rpc('tools/call', { name: 'route_to', arguments: { room: 'X99' } });
    const { result } = (await res.json()) as { result: { isError: boolean; content: { text: string }[] } };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('no room "X99"');
  });

  it('only POST: stateless, no stream to open', async () => {
    expect((await fetch(`${base}/3d/mcp`)).status).toBe(405);
  });

  it('refuses a request body over 64 KiB', async () => {
    const res = await fetch(`${base}/3d/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pad: 'x'.repeat(MAX_BODY_BYTES) }),
    });
    expect(res.status).toBe(413);
  });

  it('anything else is not found', async () => {
    expect((await fetch(`${base}/other`)).status).toBe(404);
  });
});
