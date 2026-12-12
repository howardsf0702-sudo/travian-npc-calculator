Travian Toolkit V521 — NPC / Oasis Module Split

BASE
- Built directly from the user's V520 modular package.
- This is a small second-stage JavaScript organization change; it does not redesign or rewrite game logic.

WHAT CHANGED
1. Split the previous js/11-toolkit-core.js at the existing BEAST_ICONS boundary.
2. js/11-toolkit-core.js now contains the shared tribe/unit definitions, shared helpers, and NPC resource allocation / production calculator.
3. js/11b-oasis-calculator.js contains beast data, oasis calculation and troop recommendation logic, oasis paste/clipboard handlers, dispatch warning logic, and the original final initialization glue.
4. The new script is loaded synchronously immediately after js/11-toolkit-core.js. All remaining script files retain their previous paths and order.
5. The two new files reconstruct the original V520 executable code in the same order. Only redundant blank-line whitespace at the split boundary was normalized; no calculations, handlers, or statements were rewritten.

WHY THE SHARED CORE REMAINS
- NPC and oasis logic both use the existing global TRIBES definitions and shared helpers ($, fmt, escHtml).
- These remain in js/11-toolkit-core.js and are made available to the immediately following classic script, matching the existing classic-script architecture.
- This keeps dependencies explicit and avoids a risky ES-module conversion during this maintenance step.

DEPLOYMENT
- Upload/replace the complete contents of this ZIP at the repository root.
- Required structure: index.html, version.json, css/, js/, assets/, data/.
- Keep the existing manifest.webmanifest. It is intentionally not included or overwritten.
- New required file: js/11b-oasis-calculator.js.
- Do not upload only index.html or only the new JavaScript file.
- Keep the exact folder names and paths.

PRESERVED FEATURES
- Enemy-record save verification and status feedback.
- NPC calculation auto-scroll.
- Oasis calculation formulas, safety thresholds, TK 250 low-reward limit, Clubmen fallback, and 90-minute duplicate-dispatch warning.
- Training, attack timer, battle report database, memoir, cloud sync, profile, backup and other features.
- Existing CSS, image assets, preloaded oasis data, local storage keys, and Supabase configuration.

VALIDATION
- Static comparison: the NPC source plus the new oasis module reconstruct the original V520 core executable content in the same order; the only difference is redundant blank-line whitespace at the split boundary.
- The V520 core was split at the existing boundary immediately before BEAST_ICONS; the original bottom initialization remains at the end of the oasis module.
- All external JavaScript files pass Node.js syntax checks.
- HTML script references and CSS references are checked against files in this package.
- This is static validation only. It has not been deployed to GitHub Pages or tested against the live Travian site/account in a real browser.

NEXT RECOMMENDED STEP
- After V521 is deployed and smoke-tested, review the 74 KB attack-timer module and 32 KB battle-memoir module for further low-risk internal separation.
