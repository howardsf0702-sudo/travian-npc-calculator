Travian Toolkit V523 — Middle-earth Resource Icon Refresh

BASE
- Built directly from the complete V522 modular package.
- Visual-only refinement of the four resource icons. No calculation, data, storage, sync, or dispatch logic was changed.

WHAT CHANGED
1. Replaced the inline resource SVG artwork with four reusable, external SVG assets:
   - assets/images/resource-grain.svg: antique-gold wheat sheaf.
   - assets/images/resource-wood.svg: stacked dark walnut logs with visible cut ends and wood grain.
   - assets/images/resource-clay.svg: terracotta brick stack with dimensional facets.
   - assets/images/resource-iron.svg: cool silver-steel ingots (not raw ore), matching the requested iron-block appearance.
2. Updated both the NPC current-resource cards and the training stock fields to reuse the same four assets.
3. Applied a restrained antique-gold shadow to the icon family while retaining the existing icon dimensions, card layout, colors, and field behavior.
4. Updated visible build version and version.json to V523.

PRESERVED
- V522 engine / dispatch / oasis UI module split.
- Oasis and NPC calculation logic, battle records, local storage keys, Supabase sync, and 90-minute repeat-dispatch warning.
- Existing CSS layout and responsive behavior, except the icon shadow tone.
- Existing PWA manifest. Keep manifest.webmanifest from the repository; it is intentionally not included or overwritten.

DEPLOYMENT
- Upload/replace all files from this ZIP at the repository root.
- Required folders: assets/, css/, data/, js/.
- Four new reusable images are under assets/images/resource-*.svg.
- Keep the existing manifest.webmanifest.

VALIDATION
- All 8 icon placements (4 resource types in two UI areas) now point to the matching SVG files.
- All four SVG files pass XML parsing.
- All local CSS, JS, image, and data references are checked against the package paths.
- All JavaScript files are syntax-checked with Node.js.
- No calculation or dispatch logic was intentionally changed.
- Static checks do not replace final in-browser verification after GitHub Pages deployment.
