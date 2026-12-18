# Custom color fidelity — investigation (Phase 2)

**Question:** Why does diagnostic custom primary text `#FF0000` render as `#BF0000`, and secondary `#006AFF` as ~`#0050BF`, while profit `#058F38` matches exactly?

## Summary

| User key | Input | Output `--tt-*` | Modified? |
|----------|-------|-----------------|-----------|
| Primary text | `#ff0000` | `#bf0000` | **Yes** |
| Secondary text | `#006aff` | `#0050bf` | **Yes** |
| Profit | `#058f38` | `#058f38` | **No** |

This is **intentional contrast correction** during custom derivation — not a CSS override, not chart fallbacks, and not browser filtering.

## Mechanism

In `lib/webAppearance/deriveTokens.ts`:

```ts
const text = ensureReadableText(palette.text, page)
const textSecondary = ensureReadableText(palette.textSecondary, surface)
// …
"--tt-positive": palette.positive,  // passthrough
```

`ensureReadableText` (`deriveTokens.ts` lines 18–24):

1. Computes WCAG contrast between the user text color and its **reference background** (primary text → **page**; secondary → **surface**).
2. If contrast ratio **&lt; 4.5** (AA normal text threshold), adjusts the color:
   - **Light** page/surface (`isLightAppearance`) → **`darken(text, 0.25)`**
   - **Dark** backgrounds → **`lighten(text, 0.2)`**

Diagnostic palette measurements (Node, `colorMath.contrastRatio`):

| Pair | Contrast | Threshold | Action |
|------|----------|-----------|--------|
| `#ff0000` on page `#b6cce2` | **2.42** | 4.5 | Darken → `#bf0000` |
| `#006aff` on surface `#e5d1d1` | **3.19** | 4.5 | Darken → `#0050bf` |
| Profit not run through `ensureReadableText` | — | — | Exact `#058f38` |

`isLightAppearance` is driven by **page** luminance, so the diagnostic palette is treated as a **light** custom theme; both failing pairs use **darken**.

## Design intent

- Protect readability when users pick extreme diagnostic (or real-world low-contrast) combinations.
- Same guard exists in unit coverage (`validate.test.ts` — “custom mode derives accent button contrast”).
- **User-editable profit/loss/border/accent/page/surface** are not all subject to the same guard — only **text** and **textSecondary** today.

## What we are **not** changing in Phase 2

Removing or bypassing `ensureReadableText` without a product decision would drop the accessibility safeguard and make diagnostic palette inputs mirror literally even when contrast is below 4.5:1.

## Options for a future phase (if literal custom text is required)

1. **Settings toggle** — “Strict custom colors (advanced)” disables text contrast adjustment.
2. **Warn-only** — keep user hex on `--tt-text` but expose a11y warning in Appearance UI.
3. **Adjust reference** — e.g. test primary text against `surface` instead of `page` (behavior change; needs UX review).
4. **Document** in Appearance panel that text swatches may shift slightly for readability.

Phase 2 leaves derivation behavior **unchanged** and documents it here.