# IMP-12A — AI Analyst Web V2 (Pass 1)

**Status:** Implemented — verification pending (PO visual + functional review)  
**Date:** 2025-12-01  
**Authority:** Native iOS V1.1 Trade AI (`TradeAI/`, `IndividualTradeAICoachViewModel`, `TradeAISectionViewModel`, `DefaultAIRepository`)

---

## 1. Functionality inventory (confirmed before implementation)

### 1.1 Native iOS V1.1 (reference)

| Capability | Native implementation | Notes |
|------------|------------------------|-------|
| Entry | Main tab **Analyst** (`MainTabShellView`), Trade Detail AI section, Reports shortcut | Pro gate `ai_analyst` |
| Trade picker | `IndividualTradeAITradeSelectView`, `AICoachTradePickerHostView`, scope bars / time period | Filters, account scope, history loader |
| Per-trade analysis | `TradeAISectionViewModel` → BFF `POST /api/analyze-trade` | Suggested prompts + custom draft |
| Conversation inbox | `IndividualTradeAICoachViewModel` + `trade_ai_messages` | Delete / bulk delete conversations |
| Persistence | `DefaultAIRepository` + `trade_ai_messages` + `trades.ai_feedback` | Full multi-turn history on native |
| Screenshot | Attachment + trade `image_url` in analyze payload | Vision path on server |
| Credits / limits | Server `requireAIFeatureEntitlement` + `consumeDurableUserRateLimit("ai_analyze_trade")` | TraxPro required |
| General portfolio coach | `GeneralTradeAICoachView` | **Separate** from per-trade analyst (web has Psychology Coach + general coach routes) |

### 1.2 Web (pre-IMP behavior preserved)

| Capability | Web path | Notes |
|------------|----------|-------|
| Route | `/analyst` (`app/analyst/page.tsx`) | Desktop shell title via `desktopShellPageTitle` |
| Deep link | `/analyst?trade={id}` (`lib/tradeAnalysisNavigation.ts`) | Trade list + overflow **Analyze Trade** |
| Trade list | `useCachedTrades(userId, { fullHistory: true })` → `TRADES_APP_SELECT` cache | Same authorized cache as Trades/Calendar — **no direct `trades` table reads from page** |
| Initial analysis | Manual **Analyze trade** only when `ai_feedback` empty | No auto-generate on select |
| Stored analysis | `trades.ai_feedback` loaded into UI as single assistant message | Re-open does not call API |
| Follow-up | `POST /api/analyze-trade` with `messages[]` thread | Server persists **latest** reply to `ai_feedback` only |
| Progress UX | `AnalyzeTradeProgressModal` + `createAnalyzeProgressController` | Screenshot-aware labels |
| Entitlement | `useProGate` + `LockedFeature` / `EntitlementStatusNotice` | `presentFeature("ai_analyst")` on 403 |
| Demo | `isExploreWriteBlocked` → `requestDemoSignup("ai")` | Unchanged |

### 1.3 Confirmed parity gaps (documented — not fixed in Pass 1)

| Gap | Severity | Notes |
|-----|----------|-------|
| No `trade_ai_messages` history on web | P1 | iOS reloads full conversation; web session thread + last `ai_feedback` only |
| No scoped trade picker (account / period / copy groups) | P2 | Web lists full journal cache |
| No conversation delete / inbox | P2 | iOS `IndividualTradeAICoachViewModel` |
| No suggested prompt chips | P2 | iOS `TradeAISuggestedPrompts` |
| No multi-trade attachments in one turn | P2 | iOS `pendingAttachedTrades` |
| General portfolio AI coach | N/A on `/analyst` | Lives under Trade AI general flows / Psychology Coach — **not** this page |

### 1.4 Web-only preserved

- Full journal trade list in one scroll (no iOS-style picker sheets).
- Progress modal with staged percent (web marketing UX).
- Demo / explore write guard.

---

## 2. Layout and architecture (Pass 1)

| Decision | Detail |
|----------|--------|
| Scope marker | `[data-tt-analyst-v2]` + `analystV2Canvas.css` |
| Desktop | Two-column workspace: **sidebar** (trade list, max ~340px) + **main** analysis column (`lg+`) |
| Reading width | Analysis thread/composer `max-width: 52rem` inside main |
| Mobile | Trade list on page; analysis in **bottom sheet** (`AnalystMobileAnalysisSheet`) — same trigger as pre-IMP |
| Page title | Desktop shell owns title; in-page `h1` **sr-only** on large screens to avoid duplicate heading |
| Container | `AUTH_PAGE_CONTAINER_CLASS` (1600px), semantic `--tt-*` surfaces — **no** legacy glass on Light/Dark |

---

## 3. Files delivered

| Path | Role |
|------|------|
| `app/analyst/page.tsx` | Thin Suspense shell |
| `app/analyst/layout.tsx` | Imports V2 canvas + legacy `analystTheme.css` (compat hooks) |
| `app/components/analyst/AnalystPageContent.tsx` | State, API calls, deep link, guards |
| `app/components/analyst/AnalystTradeList.tsx` | Sidebar trade selection |
| `app/components/analyst/AnalystWorkspace.tsx` | Context + ready + thread + composer |
| `app/components/analyst/AnalystTradeContextCard.tsx` | Collapsible trade context + screenshot lightbox |
| `app/components/analyst/AnalystMessageThread.tsx` | User / assistant layout |
| `app/components/analyst/AnalystProse.tsx` | Safe markdown-lite via `prepareCoachMarkdownForDisplay` |
| `app/components/analyst/AnalystMobileAnalysisSheet.tsx` | Mobile sheet |
| `app/components/analyst/analystV2Canvas.css` | Semantic Light/Dark/OG |
| `app/components/analyst/AnalyzeTradeProgressModal.tsx` | V2 progress dialog tokens (scoped) |
| `lib/analyst/analystApi.ts` | Response parse + 429 handling |
| `lib/analyst/analystRequestGuard.ts` | Stale response guard |
| `lib/analyst/analystRequestGuard.test.ts` | Unit tests |
| `lib/analyst/analystDisplay.ts` | Formatting helpers |

**Protected (unchanged):** `/api/analyze-trade`, `lib/analyzeTradePrompt`, OpenAI config, Supabase RLS, `useCachedTrades` contract, iOS `native-ios/`.

---

## 4. Request ownership and credits

- **Single-flight:** `analysisRunningRef` + disabled buttons (unchanged semantics).
- **Stale trade guard:** `createAnalystTradeRequestGuard()` — generation per trade; analyze/follow-up responses discarded if user switched trades.
- **No auto-analyze** on select, refresh, or theme resize.
- **Rate limit:** `parseAnalyzeTradeResponse` surfaces HTTP **429** + `Retry-After` copy (durable user limit `ai_analyze_trade`).
- **Credits:** No separate client credit store; consumption remains server-side on each successful analyze/follow-up POST.

---

## 5. Security and data access

- Analyze API re-validates trade ownership (`user_id` on server) — client trade JSON is not authoritative.
- Screenshots: `tradeScreenshotPublicUrl` + `TradeScreenshotImage` / `ImageLightbox` (existing storage helpers).
- Trade list: journal cache from existing app data layer — no new RLS or service-role paths.

---

## 6. Verification results

| Check | Result |
|-------|--------|
| `node --import tsx --test lib/analyst/analystRequestGuard.test.ts` | **Pass** (2 tests) |
| `npx tsc --noEmit` (analyst paths) | **Pass** (no analyst errors after fixes) |
| `npx eslint` on touched analyst files | **Pass** except pre-existing `setMounted` effect in `AnalyzeTradeProgressModal.tsx` (not expanded scope) |
| `npm run build` | **Fail** — unrelated `PsychologyCoachChat.tsx:274` TS error (pre-existing; **not** fixed in this package) |
| Browser Light/Dark/OG/sidebar | **Not run** — PO review required |
| Live AI generation / credit consumption | **Not run** — requires authorized test account |
| iOS ↔ web analysis sync | **Not run** — known `trade_ai_messages` gap on web |

**Explicit:** `PsychologyCoachChat.tsx:274` production blocker was **not** modified (per protection requirements).

---

## 7. Pass 2 backlog (PO review)

| ID | Item |
|----|------|
| P2-ANALYST-001 | Authenticated visual RTV: 1440×900, 390×844, sidebar expanded/collapsed, 3 appearances |
| P2-ANALYST-002 | Scoped trade picker parity (account / period) — product decision |
| P2-ANALYST-003 | Load `trade_ai_messages` for web conversation history (requires approved BFF/read path — Class B) |
| P2-ANALYST-004 | Suggested analysis prompts (iOS chips) |
| P2-ANALYST-005 | Progress modal OG appearance polish |

---

## 8. Reusable lessons

1. **Do not assume Psychology Coach layout** — Analyst is trade-scoped, single `ai_feedback` cache, not coach threads.
2. **Guard async by trade ID** when sidebar allows rapid switching during long OpenAI calls.
3. **Keep analyze behind explicit CTA** when product bills per request.
4. **Reuse coach prose normalizer** for display without coupling to Psychology Coach UI components.

---

## 9. Protected-path confirmation

No changes to: `native-ios/`, Supabase migrations/RLS, `/api/analyze-trade` body, AI prompts, Stripe/Apple entitlement logic, Psychology Coach pages, or unrelated IMP packages.

**Stop for product owner review.**