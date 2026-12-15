## Why

Parents should be able to use the LeoIoT 3D MCP server without manual setup (issue #242). Browser AIs (claude.ai, ChatGPT, Gemini) cannot add an MCP server on their own: a person has to add it once in the settings. Their web fetch can read pages but may cache them. That is unreliable for live room climate, so the server stays the only source of live answers. What can be improved is the one-time setup in the browser apps, and for AI agents that can run commands, the whole setup can be one pasted prompt (the LeoCloud model: `llms.txt` plus "Read … and follow it.").

## What Changes

- Docs page "AI assistants", English and German:
  - The server address sits at the top in a copyable code block, so people paste it instead of typing.
  - Each browser app gets a direct link to the settings page where the server is added, where the app has one, and a screenshot of each step.
  - A test question ("How is the air in room 105?") with what a working answer looks like: live values, measured time, link into the explorer.
  - A short "Set up with one prompt" section for AI agents.
- New: `https://vm23.htl-leonding.ac.at/3d/llms.txt`, a plain-text guide for AI agents, served by the 3D explorer. It tells an agent how to call the tools right away with a plain HTTP POST, how to add the server permanently in Claude Code, Codex CLI, Gemini CLI, Cursor and VS Code, and that browser apps need their user to follow the docs page.
- A test keeps `llms.txt` in step with the tools the server offers.
- The acceptance criterion of #242 becomes:
  - Browser AIs: a person sets them up once by following a short guide with copy-paste and screenshots.
  - AI agents: one pasted prompt is enough.

Not part of this change: plain-text pages with live values for browser AIs to read. Caching makes them unreliable, so a stale value could be presented as current.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `model3d/ai-connector`: adds "Connecting an assistant is explained step by step" (the docs page) and "Agents can set up the server from one prompt" (`llms.txt`).

## Impact

- Docs site (root): `src/content/docs/en/docs/ai-assistants.md` and `src/content/docs/docs/ai-assistants.md`, plus the screenshots as images in the docs site.
- `leoiot-3d/explorer`: new static file `public/llms.txt`.
- `leoiot-3d/mcp`: a test reading `../explorer/public/llms.txt` against the registered tools (same sub-project).
- No change to the MCP server's behaviour, the proxy or the data contract.
