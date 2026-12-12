Travian Toolkit V520 — Modular Assets Build

This version continues from V519. It reorganizes delivery files without changing application formulas, game data, storage keys, or feature behavior.

DEPLOYMENT
- Upload/replace the complete contents of this ZIP at the repository root.
- Required structure: index.html, version.json, css/, js/, assets/, data/.
- Keep your existing manifest.webmanifest. It is intentionally not included or overwritten.
- Do not upload only index.html: it now loads styles, scripts, and images from external folders.
- Keep the exact folder names and paths (including data/ and assets/images/).

WHAT CHANGED
1. Embedded raster images were extracted to assets/images/ and duplicate payloads were deduplicated. The image family includes page/theme backgrounds, oasis plan artwork, and beast icons. See assets/images/MANIFEST.json for sizes and SHA-256 digests.
2. The 168 inline style blocks were moved into five ordered CSS cascade layers under css/. Their original source order is preserved to avoid changing the existing cascade.
3. The 18 inline JavaScript blocks were moved into separate classic-script files under js/. Each external script remains at the same position in the HTML and is loaded synchronously (no defer/async or ES-module conversion), preserving original initialization order and global-scope behavior.
4. The existing 543-record oasis battle-data bundle remains at data/oasis-battle-reports-v287.js.

CSS LOAD ORDER (IMPORTANT)
- css/00-foundation.css
- css/10-theme-and-oasis.css
- css/20-feature-components.css
- css/30-responsive-and-surface-overrides.css
- css/40-latest-feature-overrides.css
These files are intentionally ordered as the previous inline styles appeared in V519. Do not alphabetize or reorder them.

JAVASCRIPT LOAD ORDER (IMPORTANT)
- js/00-pwa-auto-update.js
- js/01-oasis-unit-art.js
- js/10-cloud-sync.js
- js/11-toolkit-core.js
- js/12-enemy-population-monitor.js
- js/13-training-calculator.js
- js/14-fake-wave-calculator.js
- js/15-dark-mode-guard.js
- js/16-button-feedback.js
- js/17-attack-timer.js
- js/18-oasis-battle-database.js
- js/19-battle-memoir.js
- js/20-command-center.js
- js/21-player-profile.js
- js/22-full-backup-export.js
- js/23-command-center-collapse.js
- js/24-homepage-feature-actions.js
- js/25-resource-army-center-integration.js
The Supabase CDN dependency remains in index.html in its original position.

RETAINED V519 FEATURES
- Enemy-record save verification and explicit add/update/unchanged feedback.
- NPC calculation auto-scroll after successful calculation.
- 90-minute oasis repeat-dispatch warning.
- Low-reward TK cap of 250 and Clubmen fallback.
- Existing oasis calculations, calibration data, training calculations, and cloud-sync allowlist.

VALIDATION
- All 18 externalized JavaScript files passed Node.js syntax checks.
- HTML has no remaining inline <style> blocks or inline application scripts (the existing external Supabase CDN script remains).
- All data:image base64 payloads were removed from HTML/CSS/JS and externalized; duplicate image payloads were deduplicated.
- Image references in CSS use ../assets/images/ relative to css/; JavaScript image paths use ./assets/images/ relative to the hosted page URL.
- CSS rules were concatenated in their original order across the five ordered stylesheet files.
- Static HTML ID uniqueness was checked.

LIMITATION
This is a static package validation. It has not yet been deployed to GitHub Pages or tested against the live Travian site/account. After deployment, check page loading, images, cloud sync, NPC calculation, oasis dispatch, attack timer, and battle report database in your browser.
