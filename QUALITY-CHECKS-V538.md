# Travian Toolkit V538 — Quality Checks

Run locally from the repository root:

```bash
npm run qa
```

GitHub Actions also runs the same static checks on pushes to `main`, pull requests targeting `main`, and manual workflow dispatches.

## V538 debt budgets

- `!important`: maximum **6,624** (V537 baseline: 6,947).
- Hard-coded HEX literals outside `css/50-theme-tokens.css`: maximum **2,833** (V537 baseline: 4,294).
- Transitional raw-color aliases: maximum **281**, with no unused or undefined references.

The first two budgets are fail-on-increase guardrails. Continue reducing them, but do not remove `!important` flags unless cascade-safe. New colors should be added as semantic tokens in `css/50-theme-tokens.css`, not hard-coded in feature stylesheets.

## Limitations

Static QA does not execute the app in a browser, verify Supabase authentication/RLS, or submit Travian dispatch actions. Use a browser regression checklist for UI changes and authenticated integration checks for cloud sync.
