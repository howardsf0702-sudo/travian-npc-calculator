# Travian Toolkit V537 — Quality Checks

## Run locally

Requires Node.js 22 or later. No third-party packages are required.

```bash
npm run qa
```

Or run directly:

```bash
node ./tools/qa/check-project.mjs
```

## Automatic GitHub check

`.github/workflows/quality-check.yml` runs on pushes to `main`, pull requests to `main`, and manual `workflow_dispatch`.

A failed check appears in the repository's **Actions** tab under **Travian Toolkit Quality Check**.

## What is checked

- Required application folders and files are present.
- `version.json` and HTML build markers agree with V537.
- Every local JavaScript module and inline JavaScript block parses.
- CSS delimiters are balanced; theme variables are defined or have fallbacks.
- HTML static IDs are unique.
- Local HTML and CSS assets resolve.
- Important script load order remains intact.
- Critical known project rules remain present: Oasis 40/150 weighting, low-reward TK cap 250, 90-minute oasis repeat warning, enemy-monitor save key, IndexedDB battle database, and Supabase sync allowlist/table.
- The external oasis battle-report bundle is valid, contains 543 records, and has unique IDs.
- Central theme tokens are loaded before the Punch component theme.

## What this does not prove

This is a dependency-free static QA gate. It does **not** execute the full app in a real browser, validate rendered colours, log in to Supabase, or perform live Travian dispatches. Continue to perform the browser acceptance checklist after major releases.

## Browser acceptance checklist

- [ ] Homepage loads and shows V537.
- [ ] NPC calculator calculates and restores a saved calculation.
- [ ] Training calculator shows correct resource demand and shortage.
- [ ] Oasis calculator returns the expected plan and dispatch links.
- [ ] Oasis repeat-dispatch warning appears within 90 minutes.
- [ ] Attack timer computes the correct server/Taiwan time and timezone selection.
- [ ] Enemy population monitor saves, updates, and reloads a village.
- [ ] Battle reports load, parse, export, and restore.
- [ ] Cloud sync upload/download works on the intended devices.
- [ ] Punch Memorial theme remains consistent on desktop and mobile.

## Updating regression checks

When an intentional rule change is made, update the relevant assertion in `tools/qa/check-project.mjs` in the same commit and explain the change in the release notes. Do not remove a check merely to make a build pass.


## V537 visual regression guards

- [ ] NPC calculator result-table odd/even cells use warm wood surfaces.
- [ ] NPC recent-history item header, unit summary and detail surfaces use warm wood surfaces.
