# IMP-03C — Journal Trade Detail Web V2 Implementation Report

**Package:** IMP-03C  
**Route:** `/trade/[id]`  
**Date:** 2025-12-02  
**Authorization:** PO — post CHECKPOINT-01; no commit/push/deploy  
**MF-001:** Unresolved — no formula changes in this package

---

## 1. Pre-implementation inventory

| Area | Owner | Location |
|------|--------|----------|
| Route entry | Server page | `app/trade/[id]/page.tsx` → `TradeDetailPageClient` |
| Data load | Client effect + cache | `readTradeDetail` / `writeTradeDetail`, owner `rpcTradeOwnerReadResult`, visitor `resolveSharedTradeRowForViewer`, `sanitizeTradeForViewer` |
| Trade model | Supabase row + demo fixtures | Same row shape as trades list / mobile detail |
| Loading / error | Client | Loading, unavailable, invalid id shells |
| Authorization | Session vs `trade.user_id`; visitor sanitize | Unchanged |
| Desktop journal (prior) | **Missing** — social-only layout for all desktop users | FIND-03A-003 |
| Mobile journal | `MobileWebTradeDetailSurface` owner branch | Edit / delete / share / vault / AI |
| Public / visitor | Mobile + desktop social layers | `TradeSocialProvider`, comments, engagement |
| Media | `tradeScreenshotSrc`, `TradeDetailMediaWithClipOverlay`, `fetchTradeReel` | Unchanged contracts |
| Mutations | `InputTradeForm`, `deleteUserTrade`, share modal, vault | Same owners; desktop owner now wired |
| AI Analyst | `tradeAnalysisHref` | Unchanged entitlement path |

---

## 2. Native / web parity matrix

| Capability | Native iOS (ref) | Web pre-03C | Web post-03C |
|------------|------------------|-------------|--------------|
| Desktop owner journal workspace | Yes | **No** (social only) | **Yes** — `JournalTradeDetailDesktop` |
| Edit / delete / share / vault / AI (desktop) | Yes | **No** | **Yes** — overflow + AI card |
| Targeted vs realized R:R labels | Yes | Mobile only | Desktop + mobile (shared presentation lib) |
| Psychology fields on detail | Yes | Partial / missing on detail | `JournalTradeDetailPsychology` (owner) |
| Compared to your trades | RPC comparison UI | **Absent** | Documented defer — `JournalTradeDetailComparison` placeholder |
| Private copy link → make public | Yes | **No prompt** (FIND-03A-013) | Unchanged — still copies URL only |
| Visitor social + comments | Yes | Yes | Preserved — V2 canvas neutralization only |
| Comparison analytics formulas | Server RPC | N/A web UI | **No new calculations** |

---

## 3. Journal vs public isolation

| Surface | Behavior |
|---------|----------|
| Authenticated **owner** desktop | `JournalTradeDetailDesktop` — no public comment thread; private notes + psychology |
| Authenticated **owner** mobile | Existing `MobileWebTradeDetailSurface` owner branch + psychology/comparison sections |
| **Visitor** desktop | Prior social card layout under `[data-tt-trade-detail-v2]` — no owner actions |
| **Visitor** mobile | Unchanged social provider path |
| Feed / profile modals | **Not modified** in this package |

---

## 4. Workspace direction (desktop owner)

- Bounded `max-w-6xl` workspace, semantic page background (no marketing gradient).
- Header: back + overflow actions.
- Identity row: ticker, account, mode, side, timing, copy badge, headline P&L.
- **Main column:** summary metrics, screenshot/clip, caption, comparison placeholder, private/setup notes.
- **Aside:** execution details, psychology, copy-trading breakdown, Trade AI entry.

Mobile: single column preserved; V2 page token shell on wrapper.

---

## 5. Files changed

| File | Change |
|------|--------|
| `app/trade/[id]/TradeDetailPageClient.tsx` | Owner desktop → journal V2; visitor V2 shell; loading states |
| `app/trade/[id]/tradeDetailV2Canvas.css` | **New** — scoped canvas |
| `app/components/trade/detail/JournalTradeDetailDesktop.tsx` | **New** — owner workspace |
| `app/components/trade/detail/TradeDetailOwnerOverflowMenu.tsx` | **New** — vault + mutations |
| `app/components/trade/detail/JournalTradeDetailPsychology.tsx` | **New** |
| `app/components/trade/detail/JournalTradeDetailComparison.tsx` | **New** — FIND-03A-010 defer copy |
| `app/components/mobile/trade/MobileWebTradeDetailSurface.tsx` | Psychology + comparison on owner |
| `lib/tradeDetailJournalPresentation.ts` | **New** — metrics / identity helpers |
| `lib/tradeDetailJournalPresentation.test.ts` | **New** — R:R label + owner helper tests |
| `app/components/withdrawals/WithdrawalsCalendar.tsx` | Fixed unclosed `div` (build baseline — pre-existing) |

**Protected dependencies:** No migrations, RLS, RPC, native iOS, or global palette changes.

---

## 6. Analytics / MF-001

- Reuses `buildJournalRrPresentation`, `resolveRealizedRr`, `tradePointsAndRealizedRr` — **no formula edits**.
- Owner comparison UI **not** wired to `rpc_v1_trade_detail_owner_comparison` (FIND-03A-010 remains open for Pass 3 / follow-up).

---

## 7. Mutation reconciliation

Unchanged reconciliation paths: delete → `/trades`; edit → `reloadNonce` + `router.refresh()`; share modal; vault provider prefetch; AI navigation via existing href.

---

## 8. Appearance matrix

| Appearance | Mechanism | RTV |
|------------|-----------|-----|
| Dark | `[data-tt-trade-detail-v2]` + `--tt-*` | Not run |
| Light | Solid surfaces in canvas | Not run |
| TradeTraxs OG | Same tokens | Not run |

---

## 9. Responsive matrix

| Width | Expected |
|-------|----------|
| 390 | Mobile single column |
| 768–1023 | Single column workspace |
| 1024+ | Two-column main + aside |
| 1280–1920 | Bounded center, sidebar states inherited from app shell |

**RTV:** Not run (source + build only).

---

## 10. Automated verification

| Check | Result |
|-------|--------|
| `npm run test:lib-units` | **Pass** (241 tests, incl. new presentation tests) |
| `npm run build` | **Pass** |
| ESLint (changed files) | Not separately invoked |

---

## 11. Runtime verification status

| Scenario | Source | Automated | Browser | Native |
|----------|--------|-----------|---------|--------|
| Owner desktop actions | Verified | N/A | **Not run** | N/A |
| Visitor social | Verified | N/A | **Not run** | N/A |
| R:R labeling | Verified | Pass | **Not run** | N/A |
| Comparison UI | Placeholder only | N/A | **Not run** | Deferred |

---

## 12. Findings register impact

| ID | Disposition |
|----|-------------|
| FIND-03A-003 | **Mitigated** — desktop owner journal + actions restored |
| FIND-03A-009 | **Partial** — psychology on owner mobile/desktop detail |
| FIND-03A-010 | **Open** — comparison analytics UI deferred |
| FIND-03A-013 | **Open** — make-public on private copy link |
| MA-AUDIT-002 | **Mitigated** — `data-tt-trade-detail-v2` shipped |

---

## 13. Pass 2 / Pass 3 backlog (remaining)

- **Pass 2:** Visual RTV all appearances; visitor card polish; portaled menu contrast audit.
- **Pass 3:** Wire owner comparison RPC presentation; private trade copy-link make-public parity; performance dedupe on detail reload.

---

## 14. Stop condition

IMP-03C complete in working tree. **STOP** — no IMP-18B, Pass 2/3, commit, push, or deploy. Await product owner review.