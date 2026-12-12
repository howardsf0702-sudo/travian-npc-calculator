Travian Toolkit V524 — Centralized Middle-earth Theme Tokens

BASE
- Built from the complete V523 modular package.
- Preserves the V522 oasis engine / dispatch / UI split and the V523 resource icon assets.

WHAT CHANGED
1. Added css/50-theme-tokens.css as the final stylesheet layer.
2. Introduced the canonical --tt-theme-* palette for backgrounds, surfaces, borders, gold accents, crimson actions, typography, and semantic status colors.
3. Mapped legacy Middle-earth, Obsidian, elven, Dawho, and cyber-named CSS variables to the canonical palette so older feature styles inherit the same theme.
4. Added a unified final override layer for common cards, resource fields, controls, buttons, tables, links, tabs, and status feedback.
5. Updated selected dynamic JavaScript status colors and HTML inline presentation colors to use CSS variables.
6. Kept national flag colors, chart/data-specific color encodings, and photographic/decorative image assets intentionally independent.
7. Updated visible build version and version.json to V524.

THEME CUSTOMIZATION
- Edit only the Core Middle-earth / Obsidian Crimson palette at the top of css/50-theme-tokens.css.
- Main tokens: --tt-theme-bg, --tt-theme-surface, --tt-theme-surface-raised, --tt-theme-input, --tt-theme-border, --tt-theme-accent, --tt-theme-accent-bright, --tt-theme-text, --tt-theme-muted, --tt-theme-crimson.
- Semantic colors: --tt-theme-success, --tt-theme-warning, --tt-theme-danger, --tt-theme-info.
- Legacy aliases below the palette inherit from these tokens. Avoid changing feature-specific selectors unless the intended component requires a special state.

PRESERVED
- NPC and oasis calculations, mixed troop defense formula, TK 250 low-reward rule, Clubmen fallback, and 90-minute repeat-dispatch warning.
- Enemy population monitor, training calculator, attack timer, battle database, Supabase sync, PWA update process, and 543 preloaded oasis battle reports.
- Existing CSS layout order and feature module loading order.
- Existing V523 SVG resource icons.
- Existing PWA manifest. Keep manifest.webmanifest from the repository; it is intentionally not included or overwritten.

DEPLOYMENT
- Upload/replace all files from this ZIP at the repository root.
- Required folders: assets/, css/, data/, js/.
- New stylesheet: css/50-theme-tokens.css (must remain in css/).
- Keep the existing manifest.webmanifest.

VALIDATION
- JavaScript files are syntax-checked with Node.js.
- CSS files are parsed with a CSS parser when available; local asset references and ZIP integrity are checked.
- Static validation does not replace in-browser visual verification after GitHub Pages deployment.
