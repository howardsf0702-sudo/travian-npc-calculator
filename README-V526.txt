Travian Toolkit V526 — Punch Memorial Theme Completion

WHAT CHANGED
- Adds css/70-punch-theme-completion.css as the final theme completion layer.
- Routes legacy UI, cybernetic, NPC, oasis, training, battle memoir, enemy monitor, attack planner and homepage feature colors through central theme tokens.
- Replaces remaining cold-blue/cyan/navy surfaces in high-priority feature areas with the Punch Memorial warm cocoa, amber, blossom and parchment palette.
- Keeps semantic success/warning/danger states, national flags, troop/tribe identities, and chart series distinguishable.
- No JavaScript feature logic, battle formulas, dispatch constraints, sync behavior, or bundled oasis battle reports were modified.

DEPLOYMENT
1. Extract this ZIP.
2. Upload all files/folders inside the V526 package to the repository root, overwriting same-name files.
3. Keep the existing manifest.webmanifest.
4. Confirm css/70-punch-theme-completion.css is present and linked after css/60-punch-memorial.css.
5. Wait for GitHub Pages deployment success, then hard refresh with Ctrl+F5.

VALIDATION
- JavaScript syntax checked.
- CSS parsed with tinycss2.
- HTML IDs checked for duplicates.
- Local CSS/JS/image/data references checked.
- ZIP integrity checked.
- Static checks do not replace in-browser visual verification.
