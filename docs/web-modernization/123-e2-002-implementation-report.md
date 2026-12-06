# E2-002 — AI Analyst, AI Coach & Analysis Backend Modernization

**Status:** Implemented (client + staging verify). No BFF/DB/native changes. No live OpenAI in verification.  
**Tree:** `web-modernization` working tree (`c368caba`). No commits.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Trade analysis history** | `lib/analyst/tradeAnalysisHistory.ts` — BFF `GET /api/ai/conversations/trade/{id}/messages`; `tradeAnalysisHistoryMerge.ts` — coach-first / `ai_feedback` fallback |
| **History cache** | `lib/analyst/tradeAnalysisHistoryCache.ts` — per-user/trade TTL, single-flight, patch on successful analyze |
| **Coach persistence (post-analyze)** | `lib/analyst/analystCoachPersist.ts` — `openTradeCoachConversation`, `persistAnalystCoachTurn` → `/api/ai/persist-turn`, `reconcileAnalystPersistence` after `/api/analyze-trade` (no second model call) |
| **Analyst UI** | `AnalystPageContent.tsx` — load history on trade select; reconcile + cache patch after analyze/follow-up; existing `analystRequestGuard` preserved |
| **AI Coach client** | `lib/aiCoach/aiCoachConversationClient.ts` — inbox, messages, delete, psychology fingerprint lookup |
| **Psychology recovery** | `usePsychologyCoachRecovery` + coach page restore by `factsHash`; `PsychologyCoachChat` conversation-scoped stale guard |
| **AI cache invalidation** | `lib/backendV2/aiCacheInvalidation.ts`; `invalidateTradesCache` / `clearAppDataCache` → `invalidateBackendV2AiCaches` |
| **Types** | `AnalystChatMessage.id?` for persist-turn ids |
| **Tests** | `npm run test:e2-002-ai` (10 tests) |
| **Staging verify** | `npm run staging:e2-002-verify` |

---

## 2. Native iOS functional parity

| Surface | iOS | Web (after E2-002) |
|---------|-----|-------------------|
| Trade analysis history | `trade_ai_messages` + BFF trade messages | **Same BFF** + legacy `ai_feedback` read fallback |
| Post-analysis persistence | Conversation + messages via BFF | **Reconcile** via `/api/ai/persist-turn` after existing analyze-trade |
| Psychology coach threads | `ai_coach_*` + facts fingerprint | **Inbox scan + message fetch** on coach load; API unchanged on send |
| Trade picker | Bounded catalog RPCs | **Unchanged** P2-005 `useAnalystTradeCatalog` |
| Credits / entitlements | Server `requireAIFeatureEntitlement` | **Unchanged** — no client-side credit ledger |

**Gap (documented, no product change):** Web follow-ups still call `/api/analyze-trade` (not `/api/ai/trade-turn`); persistence parity achieved through `persist-turn` only.

---

## 3. Analyst bootstrap and trade selection

- P2-005 catalog, `?trade=` deep link, request guard, and bounded list loading **preserved**.
- On trade select: **one** bounded BFF history fetch (cached 60s); no full-journal hydration for picker.
- Loading: messages cleared immediately; history applied only if trade generation still current.

---

## 4. Authoritative analysis persistence contract

| Layer | Role |
|-------|------|
| **Primary multi-turn** | `ai_coach_conversations` + `ai_coach_messages` (server `aiConversationService`) |
| **Legacy summary** | `trades.ai_feedback` (still written by `/api/analyze-trade`) |
| **Native legacy table** | `trade_ai_messages` — backfilled into ai_coach where migration `20261128233000` applied; not a second web write path |

**Read order on web:** coach messages from BFF → else single assistant turn from `ai_feedback`.

---

## 5. Legacy feedback compatibility

- No migration or overwrite of historical rows.
- `mergeTradeAnalysisMessages` avoids duplicating legacy text when coach rows exist.
- Successful analyze still updates `ai_feedback` + journal cache (`upsertTradeInCache`) for list badges.

---

## 6. AI Coach conversation and message retrieval

- **Psychology:** bounded inbox (50) + per-conversation message fetch; recovery hook on coach page.
- **Trade analyst:** trade-scoped BFF messages endpoint on selection.
- **Deletion API** exposed in client (`deleteAiCoachConversation`); no new inbox UI in this package.

---

## 7. Attachment handling

- No schema/storage/BFF changes. Existing `/api/ai/upload-attachment` and signed-url flows **unchanged**.
- Psychology coach path does not eagerly sign historical attachments.

---

## 8. AI credit and entitlement reconciliation

- Credits remain **server-authoritative** (`requireAIFeatureEntitlement`, rate limits on BFF routes).
- Client does not deduct or invent balances; failed analyze shows error content, not persisted coach turns (reconcile runs only after successful reply).

---

## 9. Cache and mutation ownership

| Data | Owner |
|------|--------|
| Analyst catalog | P2-005 `useAnalystTradeCatalog` / legacy cache |
| Per-trade analysis | `tradeAnalysisHistoryCache` |
| Psychology coach recovery | Hook state + remounted chat key |
| Coach inbox rows | Client fetch per page load (bounded) |
| AI invalidation | `invalidateBackendV2AiCaches` on trade cache clear + logout `clearAppDataCache` |

User-scoped clears; no social/financial global invalidation on AI mutations.

---

## 10. Authorization findings (staging)

| Probe | Result |
|-------|--------|
| Primary inbox `ai_coach_conversations` | **1** row (`general_trade` WP-000E fixture) |
| Fixture conversation readable by owner | **Yes** (`12ac04f8-1f66-4884-8893-41168118a89d`) |
| Showcase guest reads primary conversation id | **No** (`guest_sees_primary_ai_conversation: false`) |
| Direct `trades` REST select (owner) | **Denied** (`permission denied`) — use RPCs (same class of issue as E2-001 prop firm bootstrap) |

No service-role used in probes. BFF trade-messages probe **optional** (skipped when app origin unreachable).

---

## 11. Staging verification

`npm run staging:e2-002-verify` (**pass** on `vasclfbyzwlhngbiwiaq`):

- V3 all net P&L **6769.73**
- MF1-01 via `rpc_v1_trades_list_bootstrap_v2` pagination — P&L **250.5**
- AI inbox + guest isolation as above

WP-000E fixture includes **general_trade** coach row only (not trade-linked); trade-scoped BFF validation depends on owner trades with existing coach threads or local mocked persist-turn tests.

---

## 12. Performance measurements

| Path | Measurement |
|------|-------------|
| Trades list RPC (MF1 locate) | **~429 ms**, up to 3 pages in verify script (direct RPC, staging) |
| Dashboard V3 anchor | Inherited from verify (~same as E2-001) |
| Analyst history per trade | **1 BFF GET** on select (source); 60s TTL + single-flight |
| Psychology recovery | **1 inbox GET** + **0–1** conversation GET (bounded) |
| Browser warm revisit | **Not measured** this session (no dev server RTV) |

---

## 13. Test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-002-ai` | **10 pass** |
| `npm run test:wp000d-isolation` | Not re-run this finalize (prior baseline OK) |
| `npx tsc --noEmit` | **Pass** (after `AnalystChatMessage.id?`) |
| `npm run build` | **Pass** |
| `npm run staging:e2-002-verify` | **Pass** |
| `npm run staging:e2-001-verify` | Still **fail** on prop firm bootstrap trades grant (unchanged E2-001 blocker) |

---

## 14. Remaining database and fixture dependencies

1. **Staging `trades` REST / some RPC INVOKER grants** — blocks direct table probes; MF anchors use list/dashboard RPCs.
2. **Trade-linked ai_coach fixture** — WP-000E seeds `general_trade` only; PO-authorized seed could add `kind=trade` + messages for MF1-01 BFF RTV.
3. **`persist-turn` / inbox on production** — deploy + migration parity before prod enablement.

---

## 15. Product decisions requiring authorization

| Topic | Notes |
|-------|--------|
| Follow-up transport | Switch web follow-ups from `analyze-trade` to `trade-turn` for identical iOS OpenAI path? |
| Historical access without Pro | Unchanged — existing entitlement rules only |
| Backfill `ai_feedback` → coach for old trades | Batch job — not executed here |
| General (non-psychology) AI Coach web surface | Inbox client ready; dedicated route/product scope not in E2-002 |

---

## 16. Remaining Phase 3 visual work

- AI Analyst/Coach layout polish, attachment UX in psychology coach, inbox UI for non-psychology coach threads — **deferred** (no visual redesign in E2-002).

---

## Feature flags and rollback

- No new AI-specific `NEXT_PUBLIC_BACKEND_V2_*` flags added.
- Rollback: revert analyst history wiring; analyze-trade + `ai_feedback`-only path remains functional.

---

**Next package:** E2-003 per Phase 2 batch plan (not started here).