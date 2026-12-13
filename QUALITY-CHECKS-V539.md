# Travian Toolkit V539 — Quality Checks

## Scope
- Recolor only the NPC page parent shell (`#npcPage.tool-page`) and the exposed gaps around its child cards.
- Preserve NPC history record contents, card design, dimensions, spacing, and all calculator behavior.
- Use the existing warm page tokens from `50-theme-tokens.css`; do not add isolated color literals.

## Release validation
- `npm run qa` checks the V539 build markers, CSS structure, inherited theme-debt budgets, and the NPC parent-shell regression hook.
- After deployment, verify the gaps above/below/beside the NPC history card are warm near-black brown, while the record cards themselves remain unchanged.
