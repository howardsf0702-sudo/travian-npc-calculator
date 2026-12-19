# V569 CSS Technical Debt Baseline and V570 First Cleanup

Audit branch: audit/css-tech-debt-v570  
Baseline commit: 1dd9092ad078eda119f394992b1d0d2ff85e8eb0  
Scope: the seven CSS files registered by tools/css-audit/parse-css.mjs.  
Theme constraint: preserve the current Punch visual baseline. No theme redesign is included.

## Executive summary

The V570 audit branch now reports **6,473 !important declarations**, down from the V569 baseline of 6,626; **2,665 scattered HEX literals**, down from 2,795 outside the central token stylesheet, and **364 HEX literals** in css/50-theme-tokens.css. It contains **12,762 CSS declarations** overall. The central stylesheet defines **281 transitional --tt-raw-color-* aliases**, referenced **1,371 times**, down from 1,452 by the six other CSS files.

The largest !important concentrations are the responsive/surface layer, the latest feature overrides, and the Punch theme system. These files account for most of the remaining priority flags; cleanup must therefore be selector- and state-specific rather than a global search-and-replace.

## File-by-file baseline

Counts below are from PostCSS-based parsing for !important and from the same literal HEX-counting rule used by the project QA gate. The audit command added in this branch produces the full machine-readable inventory.

| CSS file | Lines | !important | HEX literals | Primary responsibility / risk |
|---|---:|---:|---:|---|
| 00-foundation.css | 2,385 | 905 | 520 | Early shared structure; global selectors can affect every page. |
| 10-theme-and-oasis.css | 1,040 | 419 | 242 | Historic theme and Oasis layer; overlapping legacy rules need DOM ownership review. |
| 20-feature-components.css | 546 | 46 | 293 | Feature components; lowest priority-flag count, but some literal status colors are intentional. |
| 30-responsive-and-surface-overrides.css | 5,128 | 2,400 | 1,126 | Largest file and largest priority/color hotspot; many responsive and historical patches. |
| 40-latest-feature-overrides.css | 3,178 | 1,336 | 473 | Late feature patches; inspect each selector against the final Punch owner before retiring it. |
| 50-theme-tokens.css | 972 | 121 | 364 | Current token source plus 281 transitional raw-color aliases and legacy compatibility values. |
| 60-punch-theme-system.css | 4,889 | 1,399 | 140 | Current Punch owner; section order and selector specificity are part of the live appearance contract. |
| **Total** | **18,138** | **6,626** | **3,159** | Total HEX includes central tokens; scattered HEX total is 2,795. |

## Findings and interpretation

1. **Priority debt is concentrated, not evenly distributed.** Start with component-scoped !important clusters in files 30 and 40, then check whether the final Punch owner in file 60 already provides an equivalent declaration. Do not remove flags from global body, form, table, or overlay selectors without computed-style comparisons.
2. **HEX debt is concentrated in file 30.** It contains 1,126 literals. Classify each occurrence as a theme surface, semantic status, chart/flag, image overlay, or one-off decoration before mapping it. A color that looks similar is not automatically semantically interchangeable.
3. **The raw-color aliases are transitional compatibility hooks.** Their 1,452 references mean the 281 aliases cannot be deleted as a block. Migrate by role and prove each alias has no remaining references before removal.
4. **Repeated selector groups are review candidates, not automatic deletions.** Responsive breakpoints, source-order overrides, legacy feature palettes and Punch ownership can legitimately repeat the same selector with different values.
5. **Exact duplicate declarations can be retired when the cascade identity is proven.** The first pass removed nine repeated aliases inside the same :root block. The second pass removed 127 earlier declarations across 117 exact duplicate groups, retaining the final declaration. Selector text, property, value, importance, and complete at-rule/layer context had to match; CSS load order was checked against index.html. The pass removed 31 !important flags and 20 scattered HEX literals according to the project QA counting rule. Different values, different breakpoints, and different selector specificity were not deduplicated.

## V570 first cleanup completed on the audit branch

- Removed nine repeated alias declarations from css/50-theme-tokens.css.
- Removed 127 earlier declarations across 117 exact duplicate selector/property/value/importance/at-rule groups, retaining the final declaration.
- Reduced !important from 6,626 to 6,595 and scattered HEX from 2,795 to 2,775; raw-color references fell from 1,452 to 1,429. No color values or UI logic were changed.
- Kept all non-identical declarations and all referenced raw-color aliases.
- Added pnpm run css:debt, a PostCSS-based technical-debt report and CI regression gate.
- Existing project QA (132 passed, 0 failures), CSS architecture audit, technical-debt gate, and Playwright browser preview regression all passed.

## V570 second responsive/surface pass

- Replaced the single exact `#f0e5df` literal in `css/30-responsive-and-surface-overrides.css` with the existing global `var(--tt-raw-color-f0e5df)` token. The token is defined as the identical `#f0e5df` value in `:root`; no rendered color is changed.
- Did not remove any additional `!important` flags. The later stylesheet comparison found no declaration with the same complete selector-list text, at-rule context, property and value that proves a priority flag redundant. Differing selectors, states, breakpoints and legacy overrides remain intact.
- Added a CI no-regression budget for the responsive/surface file: at most **2,380 `!important` declarations** and **1,113 scattered HEX literals**. The budget is checked only in `pnpm run css:debt -- --check` and must be deliberately revised when a future change genuinely requires additional debt.
- The V570 responsive/surface file now measures **2,380 `!important` declarations** and **1,113 HEX literals**, down from the V569 baseline of 2,400 and 1,126. Project totals are **2,774 scattered HEX literals** and **1,430 raw-color token references**. No rendered color, layout rule, interaction or application logic was changed.


## V570 third latest-feature override pass

- Removed **135 declarations** from `css/40-latest-feature-overrides.css` after proving that each had a later declaration with the exact same full selector list, identical at-rule context, and same property, at equal or higher importance. This includes 48 declarations superseded later in file 40, 32 superseded by file 50, and 55 superseded by the final Punch system in file 60.
- Removed **25 now-empty CSS rules** after their declarations were removed.
- Reduced file 40 from **1,335 to 1,266 `!important` declarations** and from **473 to 421 HEX literals**. This pass removes 69 priority flags and 52 scattered HEX literals.
- The removed declarations contained 35 references to transitional raw-color aliases. Six aliases still have active legacy references in file 30, so their central definitions were retained. All 281 aliases remain available and referenced; this avoids introducing undefined CSS variables in the responsive layer.
- Added a CI no-regression budget for file 40: at most **1,266 `!important` declarations** and **421 scattered HEX literals**. The technical-debt gate now protects both file 30 and file 40.
- Updated project totals: **12,939 CSS declarations**, **6,526 `!important` declarations**, **2,722 scattered HEX literals**, **364 central-token HEX literals**, and **1,395 raw-color token references**. All remaining raw-color aliases are referenced; no undefined aliases remain.

## V570 fourth foundation-layer pass

- Removed **53 exact-value duplicate declarations** from `css/00-foundation.css`. Each removed declaration had a later declaration with the same complete selector, identical at-rule context, same property and exactly the same value, while the later declaration had `!important`. The removed declarations could not change the computed value.
- Removed **12 empty rules** left after the declarations were removed. Rules containing comments were retained.
- The foundation file now contains **2,990 declarations**, **901 `!important` declarations** and **515 HEX literals**, down from 3,043 declarations and 516 HEX literals. This batch did not remove any `!important` flags.
- One reference to `--tt-raw-color-fff` was removed; all **281** alias definitions remain in place and all remaining aliases are still referenced.
- Added a CI no-regression budget for file 00: at most **901 `!important` declarations** and **515 scattered HEX literals**. The technical-debt gate now protects files 00, 30 and 40.
- Updated project totals: **12,886 CSS declarations**, **6,526 `!important` declarations**, **2,721 scattered HEX literals**, **364 central-token HEX literals**, and **1,394 raw-color token references**.

## V570 fifth theme-and-oasis cascade pass

- Removed **124 declarations** from `css/10-theme-and-oasis.css` after proving that each had a later declaration with the same complete selector list, identical at-rule context, and same property, at equal or higher importance. Winners were in file 10 (21), file 30 (62), file 40 (4), file 50 (31), and the final Punch system in file 60 (6).
- Removed **43 empty CSS rules** left after those declarations were retired. Rules containing comments were retained.
- Reduced file 10 from **886 to 762 declarations**, **415 to 362 `!important` declarations**, and **242 to 186 HEX literals**. The batch also removed **23 raw-color references**; each affected alias still has remaining references elsewhere.
- Added a CI no-regression budget for file 10: at most **362 `!important` declarations** and **186 scattered HEX literals**. The technical-debt gate now protects files 00, 10, 30 and 40.
- No effective Punch theme or Oasis state was redesigned; only declarations guaranteed to be superseded under the same selector and condition were removed. All 281 raw-color aliases remain defined and referenced, with no undefined variables.
- Updated project totals: **12,762 CSS declarations**, **6,473 `!important` declarations**, **2,665 scattered HEX literals**, **364 central-token HEX literals**, and **1,371 raw-color token references**.

## V570 measured results

| Metric | V569 main baseline | V570 audit branch |
|---|---:|---:|
| CSS declarations | 13,210 | 12,762 |
| !important | 6,626 | 6,473 |
| Scattered HEX literals | 2,795 | 2,665 |
| Central token HEX | 364 | 364 |
| Raw-color token references | 1,452 | 1,371 |
| Exact duplicate selector/context groups | 117 | 0 |

## Next cleanup batches

| Batch | Scope | Safe approach | Release gate |
|---|---|---|---|
| A | 30-responsive-and-surface-overrides.css | First safe pass complete: exact declaration dedupe, one exact HEX-to-token mapping, and a per-file no-regression budget. Further removals require DOM/computed-style evidence. | CSS audit + desktop/mobile visual checks. |
| B | 40-latest-feature-overrides.css | First safe pass complete: removed 135 superseded declarations and 25 empty rules; added a per-file no-regression budget. | CSS audit + Playwright. |
| C | 00-foundation.css and 10-theme-and-oasis.css | Both safe passes complete: file 00 had 53 exact-value duplicates and 12 empty rules removed; file 10 had 124 proven-superseded declarations and 43 empty rules removed. | Full-page regression; no global selector regressions. |
| D | 60-punch-theme-system.css | Consolidate only within the documented section ownership; preserve order. | Screenshot baseline at desktop and mobile widths. |
| E | 50-theme-tokens.css | Migrate raw aliases to semantic tokens after reference counts reach zero. | Token registry + no undefined variables + appearance check. |

## Non-goals and safeguards

- Do not remove all !important declarations as a numeric target.
- Do not globally replace hex literals by approximate colors.
- Do not delete selectors only because they are absent from static HTML; dynamic JS-generated content must be included.
- Do not change HTML, JS logic, formulas, game rules, assets, storage schemas, or Supabase behavior during CSS-only batches unless a separate dependency is documented.
- Keep all work on this audit branch until the new audit gate, existing QA, CSS architecture audit, and Playwright tests pass and the visual diff is reviewed.

## How to reproduce

    pnpm run css:audit
    pnpm run css:debt
    pnpm run css:debt -- --check
    pnpm run qa
    pnpm run test:preview
