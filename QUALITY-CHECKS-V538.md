# Travian Toolkit — Quality Checks (rolling file)

Current release: V544 — village paste auto-import, clear textarea after successful import, and scroll to production lines; NPC 米 remains manual.

- JavaScript syntax and repository references checked.
- Pasting village-page text automatically parses and imports; no manual parse or clipboard-read button is present.
- Only wood, clay and iron stocks populate their matching NPC fields.
- Village crop stock remains visible in the parse preview only; it never writes to NPC 米.
- After at least one resource stock is imported, the textarea clears and the viewport smoothly moves to the production-line selection section.
- If parsing fails or no supported stock is imported, pasted text remains available for inspection.
- Warehouse/granary capacities and the additional crop-bar icon value remain preview-only.
- Static QA does not replace an authenticated in-browser Travian smoke test.
