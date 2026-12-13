# Travian Toolkit V540 — Quality Checks

## Scope
- Preserve the V539 warm NPC page shell repair.
- Fix the actual history DOM hierarchy: `#npcHistory > .npc-history-list > .npc-history-item`.
- Recolor the list wrapper, each history item border, and nested header/units/detail surfaces using the existing warm theme tokens.
- Preserve record data, dimensions, spacing, restore/clear interactions, and all calculator behavior.

## Release validation
- `npm run qa` checks V540 version markers, CSS structure, inherited theme-debt budgets, and the NPC history nested-DOM regression hook.
- The central theme stylesheet cache-buster is `?v=540` to prevent reuse of the V539 stylesheet.
- After deployment, verify that the blue outlines around the history list and between/around individual records are replaced by warm bronze/brown borders.

## Latest QA result — V540
- Static QA: **27 passed, 0 failed, 3 warnings**.
- Warnings are the inherited CSS debt notices and the intentionally preserved `manifest.webmanifest` (not included in the upload bundle).
- Static QA does not replace visual confirmation in the deployed browser.

> Filename intentionally retained as `QUALITY-CHECKS-V538.md` so GitHub upload overwrites the existing file rather than creating a duplicate.
