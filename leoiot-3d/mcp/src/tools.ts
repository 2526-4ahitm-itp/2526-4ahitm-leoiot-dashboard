// The MCP server and its four read-only tools (spec model3d/ai-connector; design D5).

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import {
  findRoom,
  MAX_SEARCH_RESULTS,
  roomClimate,
  roomsClimate,
  routeSteps,
  searchRooms,
  type Context,
  type RoomClimate,
} from './rooms';

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const roomRef = { room: z.string(), floor: z.string().describe('Floor name, e.g. "Floor 1"'), link: z.string().describe('Opens the room in the 3D explorer') };

const climateShape = z.object({
  ...roomRef,
  hasData: z.boolean().describe('False when the room has never reported values'),
  co2: z.object({ ppm: z.number(), status: z.enum(['good', 'elevated', 'high']) }).optional(),
  temperature: z.object({ celsius: z.number() }).optional(),
  measuredAt: z.string().optional().describe('When the values were measured, ISO 8601'),
  measuredAtSchoolTime: z.string().optional().describe('The same in school time (Europe/Vienna)'),
  outdated: z.boolean().optional().describe('No new reading for more than 5 minutes'),
});

function unknownRoom(room: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: `The building has no room "${room}". Use search_rooms to find room ids.` }] };
}

function climateText(c: RoomClimate): string {
  if (!c.hasData) return `${c.room} (${c.floor}): no data. ${c.link}`;
  const parts: string[] = [];
  if (c.co2) parts.push(`CO₂ ${c.co2.ppm} ppm (${c.co2.status})`);
  if (c.temperature) parts.push(`${c.temperature.celsius.toFixed(1)} °C`);
  const time = `${c.measuredAtSchoolTime} school time`;
  const age = c.outdated ? `outdated, measured ${time}` : `measured ${time}`;
  return `${c.room} (${c.floor}): ${parts.join(', ')}; ${age}. ${c.link}`;
}

const INSTRUCTIONS =
  'Live room climate (CO₂, temperature) and navigation for the HTL Leonding school building, ' +
  'as the LeoIoT 3D explorer shows them. Room ids look like 105, 203, E26, U74.1 or 1Aula; ' +
  'use search_rooms when unsure. Every answer carries a link to the room in the 3D explorer; ' +
  'show it to the user. CO₂ status: good below 600 ppm, elevated up to 1200 ppm, high above. ' +
  'Values are outdated after 5 minutes without a new reading.';

export function createServer(ctx: Context): McpServer {
  const server = new McpServer({ name: 'leoiot-3d', title: 'LeoIoT 3D', version: '0.1.0' }, { instructions: INSTRUCTIONS });

  server.registerTool(
    'search_rooms',
    {
      title: 'Search rooms',
      description: `Finds rooms of the school building whose room id contains the text (case ignored), at most ${MAX_SEARCH_RESULTS}, each with its floor and a link to it in the 3D explorer.`,
      inputSchema: { query: z.string().min(1).max(32).describe('Part of a room id, e.g. "15" or "aula"') },
      outputSchema: { rooms: z.array(z.object(roomRef)) },
      annotations: { title: 'Search rooms', ...READ_ONLY },
    },
    async ({ query }) => {
      const rooms = searchRooms(ctx, query);
      const text = rooms.length
        ? rooms.map((r) => `${r.room} (${r.floor}) ${r.link}`).join('\n')
        : `No room matches "${query}".`;
      return { content: [{ type: 'text', text }], structuredContent: { rooms } };
    },
  );

  server.registerTool(
    'room_climate',
    {
      title: 'Room climate',
      description:
        'The current CO₂ (ppm, with status good/elevated/high) and temperature (°C) of one room, when they were measured, ' +
        'whether they are outdated (no new reading for more than 5 minutes), and a link to the room in the 3D explorer.',
      inputSchema: { room: z.string().min(1).max(32).describe('Room id, e.g. "105"') },
      outputSchema: climateShape.shape,
      annotations: { title: 'Room climate', ...READ_ONLY },
    },
    async ({ room }) => {
      const id = findRoom(room);
      if (id === null) return unknownRoom(room);
      const climate = roomClimate(ctx, id);
      return { content: [{ type: 'text', text: climateText(climate) }], structuredContent: { ...climate } };
    },
  );

  server.registerTool(
    'rooms_climate',
    {
      title: 'Rooms by climate',
      description:
        'Rooms with current values, sorted by CO₂ or temperature (highest first unless order is "lowest"), ' +
        'optionally only those above and/or below a value. Use it for questions like "where is the air bad" or "which room is coolest". ' +
        'Outdated values are left out unless includeOutdated is true.',
      inputSchema: {
        measure: z.enum(['co2', 'temperature']).optional().describe('What to filter and sort by; default co2'),
        above: z.number().optional().describe('Only rooms whose value is above this (ppm or °C)'),
        below: z.number().optional().describe('Only rooms whose value is below this (ppm or °C)'),
        order: z.enum(['highest', 'lowest']).optional().describe('Default highest'),
        includeOutdated: z.boolean().optional().describe('Also rooms whose values are outdated; default false'),
      },
      outputSchema: { measure: z.enum(['co2', 'temperature']), rooms: z.array(climateShape) },
      annotations: { title: 'Rooms by climate', ...READ_ONLY },
    },
    async (q) => {
      const rooms = roomsClimate(ctx, q);
      const text = rooms.length ? rooms.map(climateText).join('\n') : 'No room with current values matches.';
      return { content: [{ type: 'text', text }], structuredContent: { measure: q.measure ?? 'co2', rooms } };
    },
  );

  server.registerTool(
    'route_to',
    {
      title: 'Route to a room',
      description:
        'The walking route from the main entrance to a room, as steps floor by floor (turns, stairs, arrival), ' +
        'and a link that opens the 3D explorer with this route started.',
      inputSchema: { room: z.string().min(1).max(32).describe('Room id, e.g. "203"') },
      outputSchema: {
        room: z.string(),
        floors: z.array(z.string()).describe('Floors the route crosses, in walking order'),
        steps: z.array(z.object({ text: z.string(), floor: z.string() })),
        link: z.string().describe('Opens the 3D explorer with the route started'),
      },
      annotations: { title: 'Route to a room', ...READ_ONLY },
    },
    async ({ room }) => {
      const id = findRoom(room);
      const route = id === null ? null : routeSteps(ctx, id);
      if (route === null) return unknownRoom(room);
      const lines = route.steps.map((s, i) => `${i + 1}. ${s.text} (${s.floor})`);
      const text = `Route to ${route.room}:\n${lines.join('\n')}\nShow it in 3D: ${route.link}`;
      return { content: [{ type: 'text', text }], structuredContent: { ...route } };
    },
  );

  return server;
}
