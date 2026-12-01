# IMP-03B.1 — Trade card layout & native presentation parity

## Reference

- Native owner journal list: `TradeJournalCard.swift` (`contentLayout: .tradesList`)
- R:R semantics: `lib/tradePointsAndRealizedRr.ts` (mirrors `TradePointsAndRealizedRr.swift`)
- Shared presentation: `lib/tradesJournalCardPresentation.ts`

## Implementation

| Surface | Component | Notes |
|---------|-----------|--------|
| Desktop list | `TradesPageTradeCard.tsx` | Native-inspired template + richer execution grid |
| Mobile web list | `MobileWebTradeJournalCard.tsx` | Trades-list session / targeted R:R / max R:R row |
| Styles | `tradesV2Canvas.css` | Metrics grid, mode badge, media split, V2 actions |

## Field comparison (desktop card)

| Field | Prior web card | New web card | Native list card |
|-------|----------------|--------------|------------------|
| Ticker / side | Title line | Header row | Row 1 |
| Account type badge | Below metrics | Header chips | Context (account name) |
| Visibility | Text "Public" in title | Icon + label | Metrics row |
| Net P&L | Green/red box mid-card | Header right (prominent) | Row 1 right |
| Entry/exit times | `TradeCardTimingBlock` (+ prices) | Under header (times only) | Context (tradesList) |
| Hold duration | Inside timing block | Under header | Context inline |
| Entry/exit **prices** | Timing block | Metrics grid | Execution row |
| Targeted R:R | Generic `RR: {trade.rr}` badge | `Targeted R:R` (`1:x`) | `journalRRText` |
| Realized R:R | Not shown ( conflated ) | `resolveRealizedRr` only | Not on list card |
| Max R:R reached | Not shown | When stored | Trades list metrics |
| Full TP / Early Exit | Not shown | Outcome chips | Detail / edit only |
| Points | Badge | Metrics grid | Context / metrics |
| Contracts / session / strategy | Partial prose | Metrics grid | Execution / session |
| Copy group | Section | Header + summary + accounts | `CopyTradeOwnerJournalContextView` |
| Screenshot | Full-width below | Side-by-side w/ psychology | Trailing thumb |
| Psychology | Right column always reserved | Only when populated | N/A on list |
| Notes / public description | Yes | Labeled sections | N/A |
| Linked clip | `ViewReelBadge` | Preserved | N/A |
| Actions | Legacy glass buttons | `tt-dash-v2-btn-ghost` | Context menu |

## Data gaps (web cannot mirror native exactly)

| Native | Web limitation |
|--------|----------------|
| `ContentVisibility.followersOnly` | Trades rows expose `is_public` + optional `visibility` string when present; followers-only only renders when `visibility` is populated on the row |
| Rich copy-owner overflow lines | Web uses `formatCopyTradePublicModeSummaryFromTrades` + account list |
| Canonical session labels | Web shows stored `session` string (native uses `TradingSessionLabel.canonicalLabel`) |

## Verification

```bash
npx tsx --test lib/tradesJournalCardPresentation.test.ts
npm run build
```

Manual: Dark / Light / OG — header chips, metrics grid, split screenshot+psychology, copy group card, Full TP / Early Exit chips, targeted vs realized R:R on a manual trade.