# Travian Toolkit — Quality Checks (rolling file)

Current release: V543 — NPC village paste auto-import; NPC 米 remains manual.

- JavaScript syntax and repository references checked.
- Pasting village-page text into the textarea automatically parses and imports without an action button.
- Only wood, clay and iron stocks populate their matching NPC fields.
- Village crop stock remains visible in the parse preview only; it never writes to the NPC 米 field.
- The clipboard-read and manual parse buttons are removed; the clear-text control remains.
- Warehouse/granary capacities and the additional crop-bar icon value remain preview-only.
- Static QA does not replace an authenticated in-browser Travian smoke test.
