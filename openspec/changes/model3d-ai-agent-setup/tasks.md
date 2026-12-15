## 1. Docs page for browser AIs

- [ ] 1.1 `src/content/docs/en/docs/ai-assistants.md`: address and name at the top, each in its own copyable code block
- [ ] 1.2 Per app (Claude, ChatGPT, Gemini): direct link to its settings page where it has a stable address, numbered steps matching the current menus, re-checked in the browser
- [ ] 1.3 Screenshots per step under `src/assets/ai-assistants/`: cropped, no personal data, with alt texts; embed them in the steps
- [ ] 1.4 Section "Check that it works": the test question "How is the air in room 105?" and an example of a working answer (CO₂ with rating, temperature, time of measurement, explorer link); what it means if the answer has no link or time
- [ ] 1.5 Date of the last check updated
- [ ] 1.6 The same in the German page `src/content/docs/docs/ai-assistants.md`, reusing the screenshots

## 2. Guide for AI agents

- [ ] 2.1 Write `leoiot-3d/explorer/public/llms.txt`: title, summary, the tools with their arguments, "Use it now" with the complete `curl` example, "Install permanently" per agent (D3), "Browser apps" pointing to the docs page, links and limit, date of the last check
- [ ] 2.2 Check every install form against the agent's current docs and, where available locally, by running it (at least Claude Code)
- [ ] 2.3 Confirm `npm run build` puts `llms.txt` into `dist/` and the explorer image serves it at `/3d/llms.txt` as `text/plain`
- [ ] 2.4 Test in `leoiot-3d/mcp/tests`: the registered tool names, and only those, appear in the guide's tools section, and the address is `https://vm23.htl-leonding.ac.at/3d/mcp`; check with `.github/ci/affected.sh` that a change to `llms.txt` alone runs it
- [ ] 2.5 Docs page section "Set up with one prompt" (English and German) with the prompt in a copyable code block; `leoiot-3d/README.md` mentions `llms.txt`

## 3. Check

- [ ] 3.1 `npm ci && npm test && npm run build` in `leoiot-3d/explorer` and `leoiot-3d/mcp`; `npm ci && npm run build` at the root (docs); images build
- [ ] 3.2 Follow the docs page for one browser app from scratch and ask the test question
- [ ] 3.3 In a fresh agent session with a shell, paste the prompt plus the test question; confirm the answer and link
- [ ] 3.4 Update the acceptance criterion of #242 to the wording of the proposal
