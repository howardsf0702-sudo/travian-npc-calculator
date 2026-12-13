# Travian Toolkit — Quality Checks (rolling file)

Current release: V545 — accept the standard 9-number Travian top-bar icon sequence (2 UI counters + 7 resource/capacity values), auto-import wood/clay/iron, keep NPC 米 manual, then clear textarea and scroll to production lines.

- JavaScript syntax and repository references checked.
- Pasting village-page text automatically parses and imports; no manual parse or clipboard-read button is present.
- Only wood, clay and iron stocks populate their matching NPC fields.
- Village crop stock remains visible in the parse preview only; it never writes to NPC 米.
- After at least one resource stock is imported, the textarea clears and the viewport smoothly moves to the production-line selection section.
- If parsing fails or no supported stock is imported, pasted text remains available for inspection.
- Warehouse/granary capacities and the additional crop-bar icon value remain preview-only.
- Static QA does not replace an authenticated in-browser Travian smoke test.

- Regression-tested a real 9-value header without an extra notification counter: [2,128, 14, 240,000, 129,670, 131,715, 70,138, 249,600, 121,035, 4,790].
- The parser takes the final seven values as warehouse capacity, wood, clay, iron, granary capacity, crop stock and extra crop icon value; the first two UI counters are ignored.
