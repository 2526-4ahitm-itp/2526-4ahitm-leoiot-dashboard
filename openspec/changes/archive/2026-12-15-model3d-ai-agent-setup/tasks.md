## 1. Docs page

- [x] 1.1 `src/content/docs/en/docs/ai-assistants.md`: address and name at the top, each in its own copyable code block
- [x] 1.2 Per app (Claude, ChatGPT, Gemini): numbered steps matching the current menus, checked in the browser
- [x] 1.3 Screenshots per step under `src/assets/ai-assistants/`: cropped, no personal data, with alt texts; embed them in the steps
- [x] 1.4 Section "Check that it works": the test question, an example of a working answer, and what it means if the answer has no link or time
- [x] 1.5 Date of the last check updated
- [x] 1.6 The same in the German page `src/content/docs/docs/ai-assistants.md`, reusing the screenshots
- [x] 1.7 Where each app can be set up (Claude also in the phone app; ChatGPT only in a computer browser; Gemini only in a desktop browser, "Desktop site" on a phone), in both pages before the steps

## 2. Check

- [x] 2.1 `npm ci && npm run build` at the root (docs)
- [x] 2.2 Follow the docs page for each app and ask the test question
- [x] 2.3 Rename #242 and rewrite its acceptance criteria to match; move `llms.txt` to #249
