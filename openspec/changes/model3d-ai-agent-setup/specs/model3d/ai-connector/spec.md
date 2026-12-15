## ADDED Requirements

### Requirement: Connecting an assistant is explained step by step
The docs page "AI assistants" (English and German) SHALL explain how to connect the server so that a person without technical knowledge can do it once in a few minutes:
- the server address and name at the top, each in a code block that can be copied with one click;
- for each of Claude, ChatGPT and Gemini: the numbered steps and a screenshot of every step that involves a menu or form, with no personal data visible;
- for each of them, where the server can be added: in the phone app, or only in a browser on a computer;
- a test question to ask after connecting ("How is the air in room 105?") and what a working answer contains: CO₂ with its rating, temperature, the time of measurement and a link into the 3D explorer;
- the date the steps were last checked.

#### Scenario: Copying the address
- **WHEN** a reader opens the page
- **THEN** the server address `https://vm23.htl-leonding.ac.at/3d/mcp` is near the top and can be copied with one click

#### Scenario: Following the screenshots
- **WHEN** a reader follows the steps for one of the three apps
- **THEN** every step involving a menu or form has a screenshot, and none of the screenshots shows a name, email address or other personal data

#### Scenario: Reader on a phone
- **WHEN** a reader opens the page on a phone
- **THEN** the page tells them before the steps which apps can be set up in their phone app and which need a browser on a computer

#### Scenario: Checking it worked
- **WHEN** a reader has connected the server and asks the test question
- **THEN** the page shows what a working answer looks like, so they can tell it from an answer made up without the server
