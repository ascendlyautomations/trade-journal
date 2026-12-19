# Phase D — presentation layer adoption report

**Status:** Complete for scoped authenticated surfaces (Settings, trading tools, AI tools, utility routes, and carried-forward shared gaps). **Phase E not started.**

## Settings

| Area | Changes |
|------|---------|
| All settings sections (profile, account, privacy, billing, notifications, appearance, trading accounts, broker integrations, trading rules, story archive embed, affiliate workspace) | `data-tt-presentation-root` + `data-tt-presentation-migrated` on both settings page shells (skeleton + live) under existing `data-tt-settings-v2` |
| Appearance custom previews / presets | Unchanged — no persistence or derive logic touched |

## Trading tools

| Route / surface | Markers | Component notes |
|-----------------|---------|-----------------|
| Prop Firm (`/analytics/propfirm`) | Yes | Daily P&L rows → `SignedFinancialText` |
| Payouts | Utility presentation root props | Token-based utility shell (affiliate payouts) |
| Expense Tracker | Yes | Scope on all expense tracker shells |
| Backtesting | Yes | Relies on existing `TradesPageTradeCard` + lab canvas |
| Vault | Yes | `VaultItemGridCard` trade P&L → `SignedFinancialText` |
| CSV Import | Yes | Import page content root |
| Reports / review (`/review`) | Utility root + P&L | Trade review cards → `SignedFinancialText` |
| Check-In History | Yes | Semantic text tokens on page chrome |
| Withdrawals | Yes | Withdrawals content + detail shells |
| Dashboard prop firm widget | — | Profit target value uses `--tt-positive` (not legacy emerald class) |

## AI tools

| Route | Markers | Component notes |
|-------|---------|-----------------|
| AI Analyst | Yes (`AnalystPageContent` + Suspense fallback) | Trade list, context card, mobile analysis sheet P&L → `SignedFinancialText` |
| Psychology Coach | Yes | Inherits existing coach V2 canvas; scope aligns with analytics coach layout |

## Utility & remaining gaps

| Surface | Changes |
|---------|---------|
| Notifications (`data-tt-activity-v2`) | Presentation scope on activity shells |
| Help, Search, Suggestions, What’s New, Referrals, CSV Support, Affiliate dashboard | `authUtilityPresentationRootProps` on utility shells |
| Achievements, Streaks | Presentation scope on V2 roots |
| Send-trade picker (`DmSendTradePickerModal`) | P&L → `SignedFinancialText` |
| Feed post detail modal | P&L → `SignedFinancialText` (replaces emerald/red) |
| Profile Statistics tab | Money metrics + equity headline → `SignedFinancialText`; profit factor keeps categorical sentiment |

## Verification (static / automated)

- `npm run test:web-appearance` — **38/38**
- `npm run test:presentation:e2e` — **6/6** (dev showcase; not full authenticated smoke)
- `npx tsc --noEmit` — pass

**Not browser-verified with auth:** Per-route desktop/mobile screenshots across all settings tabs, trading tools, and utility pages. Use local dev for spot checks (especially Help marketing-style cards and native iOS message thread chrome).

## Remaining exceptions (intentional)

- **Help center** link cards still use legacy glass / `text-white` utility markup; neutralized in part by `tt-phase4-dark` + `utilityDesktopTheme.css` — full card refactor out of scope.
- **Profit factor** (profile stats, calendar, dashboard) — categorical sentiment, not signed dollar P&L.
- **Achievement rarity**, affiliate status badges, trade-room voice greens, backtest “Reviewed” chips, analyst progress modal accent gradient.
- **Recharts tooltips** — semantic surface colors via `chartTooltipStyles`; per-point signed coloring in tooltip content not customized (equity formatter unchanged).
- **Psychology Coach** message bubbles — coach V2 CSS; no change to coach prompts or endpoints.
- **Settings appearance** cloud DB migration — explicitly not part of this phase.
- **Marketing / demo / admin** routes — not in Phase D list.

## Commits

Four local commit groups (settings, trading tools, AI tools, utility + shared gaps). No push/deploy.