# Phase C — presentation layer adoption report

**Status:** Complete for scoped routes (Trades, Trade Detail, Calendar, Profile, Messages, Trade Rooms, Explore).

## Migrated routes

| Route | Root markers | Shared / component changes |
|-------|----------------|----------------------------|
| `/trades` | `data-tt-presentation-root` + `data-tt-presentation-migrated` on trades canvas | `TradesPageTradeCard` headline P&L → `SignedFinancialText`; metric grid → `MetricCell` + role classes |
| `/trade/[id]` | Same on all `data-tt-trade-detail-v2` shells (mobile, desktop, visitor) | `JournalTradeDetailDesktop`, `MobileWebTradeDetailSurface`, legacy visitor collapsible → `SignedFinancialText`; summary P&L metric uses `financialValue` on journal detail metrics |
| `/calendar` | Same on calendar page root | Day/week/month/year P&L → `SignedFinancialText`; `CalendarMonthlyStats` financial rows use signed roles under `calendarV2` |
| `/profile/[id]` | Same on `ProfileV2Workspace` | Trade gallery/grid P&L, header Net P&L → `SignedFinancialText` (streak/payout categorical tones preserved) |
| `/messages`, `/messages/[id]` | Shell + thread column roots | `SharedTradeMessageCard`, `RoomSharedContentCard` trade P&L → `SignedFinancialText` (DM + room embeds) |
| Trade Rooms (`/community` workspace) | `TradeRoomsV2Workspace` + loading shell | Presentation scope only; voice/status emerald accents unchanged |
| `/explore` | Explore page root | Presentation scope; discovery cards continue canvas semantic tokens |

## Verification (static / automated)

- `npm run test:web-appearance` — **38/38**
- `npm run test:presentation:e2e` — **6/6** (dev showcase fixtures; not authenticated route smoke)
- `npx tsc --noEmit` — pass

**Not verified in-browser with auth:** Logged-in desktop/mobile screenshots per route. Use local dev for layout/regression checks (Trade Rooms mobile layout, profile grids, message bubbles).

## Remaining exceptions (intentional)

- **Categorical / status:** Long/short side colors on trade detail, calendar win/loss day cell backgrounds, profile streak sentiment, achievement rarity, trade room voice/broadcast greens, explore non-P&L metrics.
- **Legacy canvas bridges:** `*V2Canvas.css` gray/blue remaps still apply for unmigrated class stacks inside ported subtrees.
- **Profile statistics / analytics tabs:** Some `data-sentiment` on non-P&L or streak metrics; calendar green/red day counts (not dollar P&L).
- **Native iOS messaging chrome:** `data-tt-dm-thread` native path still uses legacy `text-white` shell where native surface requires it.
- **Picker modals portaled outside migrated roots:** Send-trade picker P&L uses tokens via `body:has([data-tt-messages-v2])` CSS (unchanged).

## Commits

Separate local commits per route group on branch `work/web-onboarding-ios-parity-20261217`. No push/deploy.

## Workspace note

Unrelated local edits (dashboard, feed engagement, copy-trade UI experiments, etc.) were left unstaged outside Phase C commits where possible. `TradesPageTradeCard` / `ProfileV2TradeGalleryCard` may still contain unstaged non-presentation hunks in the working tree.