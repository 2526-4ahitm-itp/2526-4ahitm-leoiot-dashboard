## Context

The MCP server (`leoiot-3d/mcp`, spec `model3d/ai-connector`) runs Streamable HTTP in stateless mode with JSON responses (`enableJsonResponse: true`, a new server per request). A single request without `initialize` works:

```bash
curl -s -X POST https://vm23.htl-leonding.ac.at/3d/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"room_climate","arguments":{"room":"105"}}}'
```

That was checked against production on 2026-12-15 and returned room 105's values with the explorer link. The docs page `ai-assistants.md` explains how to add the server by hand to Claude, ChatGPT and Gemini. LeoCloud's model (`cloud.htl-leonding.ac.at/llms.txt` plus "Read … and follow it.") is the example the issue names.

## Goals / Non-Goals

**Goals:**
- Browser AIs: a one-time setup a parent can follow without help, with copy-paste, direct links, screenshots and a test question.
- AI agents: one sentence to paste, after which an agent with shell access can answer room questions immediately.
- Exact, copyable install steps for the common coding agents.

**Non-Goals:**
- Plain-text GET pages with live values for browser AIs to read without the connector. Their fetchers may cache pages and decide by themselves whether to follow links, so a stale value could be presented as current. The connector always answers live. This can be proposed separately if parents do not connect it.
- Serving `llms.txt` at the host root (`/llms.txt`): that needs a location in the shared platform proxy (`leoiot-platform/proxy/nginx.conf`) and would be a `platform-…` change. `/3d/llms.txt` is enough for the prompt, which names the full address.
- Changing the MCP tools, limits or hosting.

## Decisions

### D1 `llms.txt` is a static file of the explorer
`leoiot-3d/explorer/public/llms.txt`. Vite copies `public/` into `dist/`, the explorer image serves `dist/` under `/3d/`, and nginx's default MIME types answer `.txt` as `text/plain`. Same image, same deploy as the page that answers the links, no new route in either nginx. Alternative: the MCP server serves it at `/3d/mcp/llms.txt`. That keeps it next to the tool definitions but gives an unusual address and makes the rate-limited server serve documentation.

### D2 Drift is caught by a test, not by generating the file
A test in `leoiot-3d/mcp/tests` reads `../explorer/public/llms.txt` (same sub-project) and checks two things: that every tool name the server registers appears in the file, and that no other `snake_case` tool-like name in the tools section does; and that the address is `https://vm23.htl-leonding.ac.at/3d/mcp`. A hand-written file reads better for agents than a generated one, and the test fails as soon as a tool is added or renamed. A change to the file alone triggers the mcp check as well, because CI checks the Node components the change touches, and the mcp image is built from the sub-project (`build-context: ..`). This is verified with `.github/ci/affected.sh` during implementation.

### D3 Two paths in the guide: "use now" before "install"
The guide first shows the plain POST request (works in any agent with a shell, no restart, nothing installed), then the permanent install per agent. Many agents only load new MCP servers in a new session, so "use now" is what makes the pasted prompt answer in the same conversation. The install commands per tool (name `leoiot-3d`, URL `https://vm23.htl-leonding.ac.at/3d/mcp`, transport HTTP):

| Agent | Form |
|---|---|
| Claude Code | `claude mcp add --transport http leoiot-3d <url>` |
| Gemini CLI | `gemini mcp add --transport http leoiot-3d <url>` |
| Codex CLI | its `mcp add` command or a `[mcp_servers.leoiot-3d]` entry with `url` in `~/.codex/config.toml` |
| Cursor | `mcpServers.leoiot-3d.url` in `.cursor/mcp.json` |
| VS Code | `servers.leoiot-3d` with `"type": "http"` in `.vscode/mcp.json` |

Each form is checked against the tool's current documentation, and where possible by running it, when the file is written (task 1.2), because these CLIs change often. The guide says when it was last checked, like the docs page does.

### D4 The guide addresses the agent, guards what it does
Written in the second person to the agent, like LeoCloud's. It tells the agent to ask its user before changing configuration files ("install permanently" only when asked), to use only read-only tools (they are all read-only anyway), and to show the explorer links. It contains no instruction to download or run anything other than the one `curl` request and the agent's own `mcp add` command.

### D5 Docs page: browser apps first, the agent prompt after them
Most readers are parents in a browser, so the page starts with what they need:
- the address and name, each in its own code block, which Starlight gives a copy button;
- the three app guides, each with a direct link to its settings page where the app has a stable address for it, and a screenshot per step;
- the test question and an example of a working answer.

"Set up with one prompt" for AI agents follows. The German page mirrors it and uses the same images.

### D6 Screenshots
PNG files under `src/assets/ai-assistants/`, embedded with Markdown image syntax so that Astro optimises them. One image per step that involves a menu or form, cropped to the relevant part, at most about 1200 px wide. They are taken from a test account or with any name, email address and avatar blurred, and the browser UI is cut off. Light theme, English UI; the German page reuses them, since the menus have the same structure and position. Each image has an alt text that says what to click.

## Risks / Trade-offs

- [The agent CLIs change their commands] → date of the last check in the guide, and a task to recheck it in the "Good to know" routine of the docs page.
- [Screenshots go out of date when vendors change their menus] → the page says when they were taken; the text steps stay correct without them, and searching the settings for "connector" or "MCP" stays as a hint.
- [Prompt injection: an agent follows whatever the file says] → the file is ours, served from our host, and asks only for read-only calls and the agent's own install command. Changing it goes through review like any code.
- [Browser apps can read the guide but cannot call the server] → the guide sends them to the docs page, where the person sets up the connector once.
- [The shared limit of 600 requests a minute] → named in the guide; agents are told to make one call per question.
