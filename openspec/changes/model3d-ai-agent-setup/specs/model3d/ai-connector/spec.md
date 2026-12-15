## ADDED Requirements

### Requirement: Connecting an assistant is explained step by step
The docs page "AI assistants" (English and German) SHALL explain how to connect the server so that a person without technical knowledge can do it once in a few minutes:
- the server address and name at the top, each in a code block that can be copied with one click;
- for each of Claude, ChatGPT and Gemini in the browser: the numbered steps, a direct link to the settings page where the server is added (where the app has a stable address for it), and a screenshot of every step that involves a menu or form, with no personal data visible;
- a test question to ask after connecting ("How is the air in room 105?") and what a working answer contains: CO₂ with its rating, temperature, the time of measurement and a link into the 3D explorer;
- the date the steps were last checked.

#### Scenario: Copying the address
- **WHEN** a reader opens the page
- **THEN** the server address `https://vm23.htl-leonding.ac.at/3d/mcp` is near the top and can be copied with one click

#### Scenario: Following the screenshots
- **WHEN** a reader follows the steps for one of the three apps
- **THEN** every step involving a menu or form has a screenshot, and none of the screenshots shows a name, email address or other personal data

#### Scenario: Checking it worked
- **WHEN** a reader has connected the server and asks the test question
- **THEN** the page shows what a working answer looks like, so they can tell it from an answer made up without the server

### Requirement: Agents can set up the server from one prompt
The 3D explorer SHALL serve a guide for AI agents as plain text at `/3d/llms.txt` of the host that serves the web applications, following the `llms.txt` convention (a title, a one-paragraph summary, sections in Markdown), without a login. It SHALL say:
- what the server answers: the tools of this capability, each with its arguments, and that it only reads;
- how to call a tool immediately with a single HTTP POST of a JSON-RPC `tools/call` request to `/3d/mcp`, with one complete example;
- how to add the server permanently under the name `leoiot-3d`, at least in Claude Code, Codex CLI, Gemini CLI, Cursor and VS Code;
- that browser apps cannot add an MCP server themselves, so the agent SHALL point its user to the docs page "AI assistants", with its link;
- that every answer carries a link into the 3D explorer, which the agent SHALL show, and the shared request limit of "The server limits its use".

The tool names and the server address in the guide SHALL match those the server offers. The docs page "AI assistants" SHALL offer the prompt `Read https://vm23.htl-leonding.ac.at/3d/llms.txt and follow it.`, copyable in one click, for AI agents.

#### Scenario: Agent with a shell, nothing installed
- **WHEN** a user pastes the prompt into an AI agent that can run shell commands, followed by "How is the air in room 105?"
- **THEN** the agent reads `/3d/llms.txt`, calls `room_climate` for `105` over HTTP, and answers with the current values and the link to the room in the 3D explorer

#### Scenario: Installing permanently
- **WHEN** a user asks one of the agents named in the guide to add the server permanently
- **THEN** the agent adds `https://vm23.htl-leonding.ac.at/3d/mcp` as `leoiot-3d` the way the guide gives for that agent

#### Scenario: Browser app
- **WHEN** the prompt is pasted into a browser app that cannot add an MCP server
- **THEN** the guide tells the assistant to point its user to the docs page "AI assistants", with the link

#### Scenario: Guide and server agree
- **WHEN** the server offers the tools `search_rooms`, `room_climate`, `rooms_climate` and `route_to`
- **THEN** `/3d/llms.txt` names exactly these tools and the address `https://vm23.htl-leonding.ac.at/3d/mcp`

#### Scenario: Plain text
- **WHEN** anyone requests `/3d/llms.txt`
- **THEN** it is answered with status 200 and `Content-Type: text/plain`
