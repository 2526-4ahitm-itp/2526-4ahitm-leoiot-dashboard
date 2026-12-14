// The HTTP side: MCP over Streamable HTTP, stateless, at /3d/mcp, and a health
// check at /3d/mcp/healthz (design D1, D4, D6). The explorer's nginx forwards
// /3d/mcp with its prefix and rate-limits it; this server adds a body limit of its own.

import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Context } from './rooms';
import { createServer } from './tools';

export const MCP_PATH = '/3d/mcp';
export const HEALTH_PATH = '/3d/mcp/healthz';
export const MAX_BODY_BYTES = 64 * 1024;

class TooLarge extends Error {}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    if (Number(req.headers['content-length'] ?? 0) > MAX_BODY_BYTES) {
      reject(new TooLarge());
      req.resume();
      return;
    }
    let tooLarge = false;
    req.on('data', (chunk: Buffer) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        // Read the rest without keeping it, so the 413 reaches the client
        tooLarge = true;
        chunks.length = 0;
        reject(new TooLarge());
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function jsonRpcError(res: ServerResponse, status: number, code: number, message: string): void {
  if (res.headersSent) return;
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }));
}

async function handleMcp(ctx: Context, req: IncomingMessage, res: ServerResponse): Promise<void> {
  // Stateless: no session, so nothing to stream to (GET) or to end (DELETE)
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    jsonRpcError(res, 405, -32000, 'Method not allowed.');
    return;
  }
  let body: unknown;
  try {
    body = JSON.parse(await readBody(req));
  } catch (err) {
    if (err instanceof TooLarge) {
      res.setHeader('Connection', 'close');
      jsonRpcError(res, 413, -32600, 'Request too large.');
    }
    else jsonRpcError(res, 400, -32700, 'Parse error.');
    return;
  }
  // A new server and transport per request (stateless, design D1)
  const server = createServer(ctx);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
}

export function createHttp(ctx: Context, brokerConnected: () => boolean, log: (msg: string) => void = console.error): Server {
  return createHttpServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === HEALTH_PATH) {
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' });
      res.end(`ok\nbroker: ${brokerConnected() ? 'connected' : 'disconnected'}\n`);
      return;
    }
    if (path === MCP_PATH || path === MCP_PATH + '/') {
      handleMcp(ctx, req, res).catch((err: unknown) => {
        log(`request failed: ${err instanceof Error ? err.message : String(err)}`);
        jsonRpcError(res, 500, -32603, 'Internal server error.');
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found\n');
  });
}
