# Travian Toolkit V538 — CSS Technical Debt Refactoring

## 1. `!important` reduction

V537 contained 6,947 `!important` declarations. V538 demotes 323 earlier `!important` flags (4.65%) only when a later declaration exists with the exact same selector, property, and at-rule ancestry and is still `!important`. The declaration itself remains in place; only its priority flag is removed.

Per-file reduction:

| CSS file | V537 | V538 | Reduced |
|---|---:|---:|---:|
| `00-foundation.css` | 972 | 905 | 67 |
| `10-theme-and-oasis.css` | 437 | 419 | 18 |
| `20-feature-components.css` | 46 | 46 | 0 |
| `30-responsive-and-surface-overrides.css` | 2,596 | 2,449 | 147 |
| `40-latest-feature-overrides.css` | 1,391 | 1,368 | 23 |
| `60-punch-theme-system.css` | 1,384 | 1,316 | 68 |
| **Total** | **6,947** | **6,624** | **323** |

This is deliberately conservative. It does not try to remove all priority flags at once.

## 2. Color centralization

V537 had 4,294 HEX literals outside `50-theme-tokens.css`. V538 moves 1,461 occurrences (34.0%) of repeated colors into the central token file. These were values used at least three times in color-bearing declarations or color-valued custom properties. The literal values are preserved so this structural migration does not intentionally change appearance.

| Metric | V537 | V538 |
|---|---:|---:|
| HEX literals outside central tokens | 4,294 | 2,833 |
| HEX values in central token file | 80 | 358 |
| Repeated color usages migrated | 0 | 1,461 |
| Transitional `--tt-raw-color-*` aliases | 0 | 281 |

Three aliases point to existing semantic theme tokens where an exact match was available. The remaining aliases preserve historic values as a migration bridge. Convert these gradually to semantic names such as surface, text, border, accent, status or chart roles.

## 3. Verification

- 11,635 CSS declarations compared against V537 after recursively resolving CSS variables: 0 selector/property/value differences (hex case normalized).
- 323 `!important` flags demoted, with matching later declarations verified.
- 21 JavaScript modules remain byte-for-byte unchanged.
- 23 assets and the 543-report data bundle remain byte-for-byte unchanged.
- Static QA: 25 passed, 0 failed, 3 warnings.

## 4. Future rules

1. Put new theme colors in `css/50-theme-tokens.css`.
2. Do not add new hard-coded HEX literals to feature stylesheets; QA enforces the scattered-color budget.
3. Do not add new `!important` unless there is a documented reason; QA enforces the priority budget.
4. Do not delete semantic state colors, chart colors or flag colors without reviewing their meaning.
5. Continue reducing `--tt-raw-color-*` aliases by replacing them with semantic variables as components are touched.

## 5. Scope

No JavaScript logic, formulas, troop rules, 90-minute repeat-dispatch window, 543 battle reports, IndexedDB schema, LocalStorage keys, or Supabase sync behavior were changed. This is a CSS refactoring release; browser visual regression is still required before publishing.
