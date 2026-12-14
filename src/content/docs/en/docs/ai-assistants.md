---
title: AI assistants
description: Use the LeoIoT 3D building explorer with Claude, ChatGPT or Gemini.
sidebar:
  order: 25
---

The 3D building explorer has an MCP server (Model Context Protocol, the standard AI assistants use to add their own tools). Add it to your assistant and you can ask it about the room climate and the way to a room. The server is public, needs no login and only reads: nothing can be changed through it.

| | |
|---|---|
| Address | `https://vm23.htl-leonding.ac.at/3d/mcp` |
| Authentication | none (no OAuth, no API key) |
| Name (any) | `LeoIoT 3D` |

## What you can ask

| Question, for example | Answer |
|---|---|
| “Which rooms contain 20?” | matching rooms with their floor |
| “How is the air in room 105?” | current CO₂ with its rating, temperature, time of measurement, whether the value is outdated |
| “Which rooms have more than 600 ppm CO₂?” | matching rooms with their values, highest or lowest first; works with temperature too |
| “How do I get to room 203?” | the way from the entrance, floor by floor |

Every answer about a room contains a link into the 3D explorer. The link of a route answer starts the navigation there. The values are live: ask twice and you get the current reading each time.

## Claude

1. On [claude.ai](https://claude.ai) or in the desktop app, open **Settings → Plugins**.
2. Add a custom connector.
3. Enter the name and address from above; leave the OAuth fields empty.
4. Ask one of the questions above in a chat.

The free plan allows one custom connector; in Team and Enterprise organisations only owners can add connectors.

## ChatGPT

1. On [chatgpt.com](https://chatgpt.com), open **Plugins**.
2. Choose **Add → Add custom MCP server**.
3. Enter the name and address from above, authentication: none.
4. Ask one of the questions above in a chat.

Works with the free plan.

## Gemini

1. On [gemini.google.com](https://gemini.google.com), switch on **developer mode**.
2. Create a new custom app (MCP server).
3. Enter the address from above, authentication: none.
4. Ask one of the questions above in a chat.

Works with the free plan, also in Austria. Without developer mode the option is not there.

## Good to know

- Tested on 14 December 2026 with Claude Pro, ChatGPT Free and Gemini Free. Vendors change menus and plans often; if a menu item has another name, search the settings (for example for “connector” or “MCP”).
- The assistants connect from their vendor’s cloud. The server only receives the tool calls (such as a room number), not the conversation.
- All users share a limit of 600 requests a minute. Above it the server briefly answers “too many requests” (429); just ask again a little later.
- Whether the server runs and receives live data shows at `https://vm23.htl-leonding.ac.at/3d/mcp/healthz` (`ok` and `broker: connected`).
- Technical details (tools, operation, local testing): `leoiot-3d/README.md`, section “AI assistants (MCP)”.
