Travian Toolkit V539 — NPC Parent Background Fix

This is based on the latest complete V538 project package available in the working Library.

What changed:
- Fixed the NPC page parent shell background. The blue surface came from the legacy shared `.tool-page` styling and was visible in the gaps around the NPC history card.
- The parent shell now uses the existing warm page background tokens.
- NPC history card internals, card spacing, game logic, calculators, troop data, IndexedDB, battle reports, and Supabase behavior are unchanged.
- Updated version metadata and the theme CSS cache-buster to V539.

Deploy:
1. Open the `GitHub-upload` folder in this ZIP.
2. Upload its contents to the repository root and overwrite files with the same paths.
3. Keep the existing `manifest.webmanifest` in GitHub; it is intentionally not bundled.
4. Commit and check the “Travian Toolkit Quality Check” workflow.

Run local QA with Node.js: `npm run qa`
