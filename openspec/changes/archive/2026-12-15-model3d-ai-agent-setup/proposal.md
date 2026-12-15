## Why

Parents should be able to use the LeoIoT 3D MCP server without technical knowledge (issue #242). Browser and phone AIs (Claude, ChatGPT, Gemini) cannot add an MCP server on their own: a person has to add it once in the settings. Their web fetch can read pages but may cache them. That is unreliable for live room climate, so the server stays the only source of live answers. What can be improved is the one-time setup: a guide a parent can follow without help.

## What Changes

- Docs page "AI assistants", English and German:
  - The server address and name sit at the top, each in a copyable code block, so people paste them instead of typing.
  - Claude, ChatGPT and Gemini step by step, with a screenshot of each step.
  - Where each app can be set up: Claude also in its phone app; ChatGPT and Gemini only in a browser on a computer, with the "Desktop site" workaround for Gemini on a phone.
  - A test question ("How is the air in room 105?") and what a working answer looks like: live values, measured time, link into the explorer. Gemini needs LeoIoT named in the question.
- The acceptance criteria of #242 are rewritten to match, and the issue is renamed to what it delivers.

Not part of this change:
- `llms.txt` and a one-sentence prompt for AI agents with a shell (Claude Code, Codex CLI, Gemini CLI, Cursor, VS Code). The people this is for use phone and browser apps, which cannot use it, so it moved to issue #249.
- Plain-text pages with live values for browser AIs to read. Caching makes them unreliable, so a stale value could be presented as current.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `model3d/ai-connector`: adds "Connecting an assistant is explained step by step" (the docs page).

## Impact

- Docs site (root): `src/content/docs/en/docs/ai-assistants.md` and `src/content/docs/docs/ai-assistants.md`, and the screenshots in `src/assets/ai-assistants/`.
- No change to the MCP server, the explorer, the proxy or the data contract.
