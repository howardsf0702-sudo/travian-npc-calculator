Travian Toolkit V522 — Oasis Engine / UI / Dispatch Split

BASE
- Built directly from the V521 complete modular package.
- This is a source-organization change only. Oasis calculation rules, UI markup, paste behavior, and dispatch safeguards were retained.

WHAT CHANGED
1. Replaced the single js/11b-oasis-calculator.js with three ordered classic-script files:
   - js/11b-oasis-engine.js: beast data, unit adapters, combat calculation, safety checks, and best-plan selection.
   - js/11c-oasis-dispatch.js: coordinate parsing, Travian troop URL mapping, repeat-dispatch log/warning, and opening the Travian send page.
   - js/11d-oasis-ui.js: beast input rendering, unit information display, result rendering, paste/import/clipboard handling, and UI event wiring.
2. Script order is shared toolkit core -> oasis engine -> oasis dispatch -> oasis UI. This preserves the existing classic-script global dependency model.
3. The three files are slices of the existing V521 script. The code statements within each responsibility area were moved without rewriting calculation logic.
4. Updated build metadata and visible header to V522.

PRESERVED RULES / FEATURES
- Mixed Germanic defender power weighting and existing Raid battle-loss formulas.
- Hero reward and one-quarter troop-loss safety threshold.
- Low hero reward TK limit of 250 and pure Clubmen fallback.
- TK priority for the specified oasis beast whitelist.
- 90-minute same-coordinate duplicate-dispatch warning; it warns but does not block dispatch.
- Oasis paste parsing, automatic parsing after paste, clipboard read, URL import, and result auto-scroll.
- All other toolkit scripts, CSS, images, preloaded 543 oasis reports, local storage keys, and cloud-sync logic remain unchanged from V521.

DEPLOYMENT
- Upload/replace the complete contents of this ZIP at the repository root.
- Required structure: index.html, version.json, css/, js/, assets/, data/.
- Keep the existing manifest.webmanifest; it is intentionally not included or overwritten.
- New required files: js/11b-oasis-engine.js, js/11c-oasis-dispatch.js, js/11d-oasis-ui.js.
- Remove the old js/11b-oasis-calculator.js when replacing the repository contents; V522 no longer references it.
- Do not upload only index.html or only the new JavaScript files.

VALIDATION
- All JavaScript files are syntax-checked with Node.js.
- HTML references to JS, CSS, images, and the external data file are checked against package paths.
- The three script files are loaded synchronously in dependency order.
- Static content checks confirm the 90-minute warning, TK 250 rule, and existing calculation identifiers are present.
- Static validation is not a substitute for a real in-browser Travian account test. Deploy to GitHub Pages and smoke-test before relying on dispatch actions.
