## Context

The MCP server (`leoiot-3d/mcp`, spec `model3d/ai-connector`) is reachable at `https://vm23.htl-leonding.ac.at/3d/mcp` without a login. The docs page `ai-assistants.md` explained how to add it to Claude, ChatGPT and Gemini in four short text steps each. Issue #242 asked for a setup that needs no manual work.

On 15 December 2026 the setup was checked in all three apps:
- **Claude:** the server can be added in the phone app as well.
- **ChatGPT:** the server can only be added on chatgpt.com in a browser, not in the phone app.
- **Gemini:** the server can only be added in a desktop browser, with developer mode. On a phone, the browser's "Desktop site" option works around this, with a layout made for large screens. Gemini only uses the server when it is named in the question.

## Goals / Non-Goals

**Goals:**
- A one-time setup a parent can follow without help: copy-paste, a screenshot per step, a test question.
- Readers on a phone know before they start where each app can be set up.

**Non-Goals:**
- A link or prompt that installs the server by itself in browser or phone apps. None of the apps allows that; adding a connector always takes the person's clicks.
- Plain-text GET pages with live values for browser AIs to read without the connector. Their fetchers may cache pages and decide by themselves whether to follow links, so a stale value could be presented as current. This can be proposed separately if parents do not connect it.
- `llms.txt` and a one-sentence prompt for AI agents with a shell (the LeoCloud model). Useful only for coding agents, not the phone and browser apps parents use; moved to issue #249.

## Decisions

### D1 Page order: what to copy, where it works, the steps, the check
Most readers are parents, many on a phone, so the page starts with what they need:
1. The address and name, each in its own code block, which Starlight gives a copy button.
2. A short table of where each app can be set up.
3. The three app guides, each with a screenshot per step.
4. The test question and an example of a working answer.

The German page mirrors it and uses the same images.

### D2 Screenshots
PNG files under `src/assets/ai-assistants/`, embedded with Markdown image syntax so that Astro optimises them.
- One image per step that involves a menu or form.
- Wide menu shots are cropped to the button and its menu instead of scaled, so that their text stays readable at the content width (about 720 px). Tall ones are capped at about 480 px high. Metadata is stripped.
- They show no name, email address or avatar.
- English UI. The German page reuses them, since the menus have the same structure and position. Each image has an alt text saying what it shows.

### D3 Direct links to settings pages are left out
Claude and ChatGPT both have **Plugins** directly in the sidebar, so "click Plugins" plus a screenshot is as quick as a link, and it does not break when a vendor changes its settings addresses.

## Risks / Trade-offs

- [Vendors change their menus] → the page says when the steps and screenshots were taken. The text steps name the menu items, and "search the settings for connector or MCP" stays as a hint.
- [An assistant answers without asking the server] → the check section names the four parts of a real answer and says to name the server in the question.
