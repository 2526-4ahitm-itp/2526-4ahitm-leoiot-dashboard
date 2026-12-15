---
title: AI assistants
description: Use the LeoIoT 3D building explorer with Claude, ChatGPT or Gemini.
sidebar:
  order: 25
---

The 3D building explorer has an MCP server (Model Context Protocol, the standard AI assistants use to add their own tools). Add it to your assistant once and you can ask it about the room climate and the way to a room. The server is public, needs no login and only reads: nothing can be changed through it.

You need two things; copy each with the button on its right:

**Address**

```text
https://vm23.htl-leonding.ac.at/3d/mcp
```

**Name** (any name works)

```text
LeoIoT 3D
```

No authentication: leave every OAuth or API key field empty.

## On a phone?

You set the server up once, then just ask your questions. Where you can set it up:

| App | Set up on a phone | Set up on a computer |
|---|---|---|
| Claude | yes, in the Claude app | yes |
| ChatGPT | no, not in the ChatGPT app | yes, on chatgpt.com in the browser |
| Gemini | only with a workaround: open gemini.google.com in the phone's browser and switch on **Desktop site** in the browser menu (the page is made for large screens) | yes, on gemini.google.com in the browser |

The steps and screenshots below show the browser on a computer.

## Claude

1. In the sidebar on the left, click **Plugins**.

   ![Claude sidebar with Plugins](../../../../assets/ai-assistants/claude-1.png)

2. Click **Add** at the top right.

   ![The Add button on the Plugins page](../../../../assets/ai-assistants/claude-2.png)

3. Choose **Add custom connector**.

   ![The Add menu with Add custom connector](../../../../assets/ai-assistants/claude-3.png)

4. Paste the address as **Server URL**. Claude fills in the name **LeoIoT 3D** and detects **No sign-in** by itself. Click **Add**.

   ![The form Add custom connector filled in](../../../../assets/ai-assistants/claude-4.png)

5. In a new chat, ask the [test question](#check-that-it-works). “Used LeoIoT 3D” above the answer shows that Claude asked the server.

   ![Claude's answer about room 105 with “Used LeoIoT 3D”](../../../../assets/ai-assistants/claude-5.png)

The free plan allows one custom connector; in Team and Enterprise organisations only owners can add connectors.

## ChatGPT

1. In the sidebar on the left, click **Plugins**.

   ![ChatGPT sidebar with Plugins](../../../../assets/ai-assistants/chatgpt-1.png)

2. Click **Add** at the top right.

   ![The Add button on the Plugins page](../../../../assets/ai-assistants/chatgpt-2.png)

3. Choose **Add custom MCP server**.

   ![The Add menu with Add custom MCP server](../../../../assets/ai-assistants/chatgpt-3.png)

4. Fill in the form:
   - **Name**: paste the name from above.
   - **Connection**: keep **Server URL** selected and paste the address.
   - **Authentication**: **No authentication**.
   - Tick **I understand and want to continue**, then click **Create as a plugin**.

   ![The form Add custom MCP server filled in](../../../../assets/ai-assistants/chatgpt-4.png)

5. Click **Connect**.

   ![The dialog with the Connect button](../../../../assets/ai-assistants/chatgpt-5.png)

6. In a new chat, ask the [test question](#check-that-it-works).

   ![ChatGPT's answer about room 105 with live values and the explorer link](../../../../assets/ai-assistants/chatgpt-6.png)

Works with the free plan.

## Gemini

1. Open the settings menu of [gemini.google.com](https://gemini.google.com) and click **Developer Mode**.

   ![Gemini settings menu with Developer Mode](../../../../assets/ai-assistants/gemini-1.png)

2. In **Choose an app**, click **Create new**.

   ![The dialog Choose an app with Create new](../../../../assets/ai-assistants/gemini-2.png)

3. Paste the address as **MCP server URL** and click **Next**.

   ![The dialog Connect to an MCP server with the address](../../../../assets/ai-assistants/gemini-3.png)

4. Gemini shows the name **LeoIoT 3D** and the four actions of the server. Click **Connect**.

   ![The dialog Save your custom app with the four actions](../../../../assets/ai-assistants/gemini-4.png)

5. In a new chat, ask the [test question](#check-that-it-works) and **name LeoIoT in it**, for example “How is the air in room 105? Use LeoIoT.” Without it, Gemini may not know that “room 105” means a room of the school and answers without asking the server.

   ![Gemini's answer about room 105 with values, link and directions](../../../../assets/ai-assistants/gemini-5.png)

Works with the free plan, also in Austria. Without developer mode the option is not there.

## Check that it works

Ask your assistant:

```text
How is the air in room 105?
```

A working answer comes from the server and looks like this (the values change all the time):

> Room 105 (Floor 1): CO₂ 1494 ppm, **high**, 24.8 °C, measured at 11:34 school time.
> [Open room 105 in the 3D explorer](https://vm23.htl-leonding.ac.at/3d/?room=105)

It contains all four: the CO₂ value **with its rating** (good, elevated or high), the temperature, the **time it was measured**, and a **link into the 3D explorer**. If the time or the link is missing, the assistant did not ask the server and made the answer up. Then name the server in the question (“… Use LeoIoT.”), check that it is switched on for this chat (usually under the **+** or tools button of the chat box), and ask again.

## What you can ask

| Question, for example | Answer |
|---|---|
| “Which rooms contain 20?” | matching rooms with their floor |
| “How is the air in room 105?” | current CO₂ with its rating, temperature, time of measurement, whether the value is outdated |
| “Which rooms have more than 600 ppm CO₂?” | matching rooms with their values, highest or lowest first; works with temperature too |
| “How do I get to room 203?” | the way from the entrance, floor by floor |

Every answer about a room contains a link into the 3D explorer. The link of a route answer starts the navigation there. The values are live: ask twice and you get the current reading each time.

## Good to know

- Steps and screenshots from 15 December 2026; first tested on 14 December 2026 with Claude Pro, ChatGPT Free and Gemini Free. Vendors change menus and plans often; if a menu item has another name, search the settings (for example for “connector” or “MCP”).
- The assistants connect from their vendor’s cloud. The server only receives the tool calls (such as a room number), not the conversation.
- All users share a limit of 600 requests a minute. Above it the server briefly answers “too many requests” (429); just ask again a little later.
- Whether the server runs and receives live data shows at `https://vm23.htl-leonding.ac.at/3d/mcp/healthz` (`ok` and `broker: connected`).
- Technical details (tools, operation, local testing): `leoiot-3d/README.md`, section “AI assistants (MCP)”.
