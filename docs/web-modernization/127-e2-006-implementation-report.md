# E2-006 — Achievements, Onboarding & Remaining Backend Functional Parity

**Status:** Implemented (client). No BFF/DB/native changes. No commits.  
**Tree:** `web-modernization` working tree only.

---

## 1. Implementation changes

| Area | Change |
|------|--------|
| **Progression reconcile** | `lib/progression/progressionMutationReconciliation.ts` — achievements, streaks, getting-started refresh, profile achievements tab bootstrap |
| **Trade cache hooks** | `appDataCache.ts` — `notifyAchievementsInvalidated` on trade invalidation (with existing streak bumps) |
| **Import/settings wiring** | `brokerImportReconciliation`, `settingsMutationReconciliation` call progression reconcile |
| **Achievements hook** | `useUserAchievements` — load effect keyed only on `userId` (no duplicate fetch on cache update) |
| **Tests** | `npm run test:e2-006-progression` (42 tests) |
| **Staging verify** | `npm run staging:e2-006-verify` |

---

## 2. Native iOS functional parity

| Surface | Native | Web (E2-006) |
|---------|--------|----------------|
| **User achievements** | Repository + server records | **Same** — `fetchOwnAchievements` + `userAchievementsCache` |
| **System milestones** | Server + client rules | **Same** — `SYSTEM_MILESTONES` + `user_streak_milestone_bundle` RPC |
| **Streaks** | Trade-outcome / habit semantics | **Same** — `userStreaksLogic` + `userStreaksCache` (unchanged definitions) |
| **Getting started** | `rpc_v1_getting_started_signals` | **Same** RPC with legacy fallback |
| **Profile achievements tab** | Tab RPC | **Same** — `rpc_v1_profile_tab_achievements` |
| **Gaps (unchanged)** | Dedicated native Streaks screen | Web `/streaks` remains web-authoritative for habit streaks (IMP-12D) |

---

## 3. Achievement retrieval and persistence

- **Owner list:** `ensureOwnAchievementsLoaded` — single-flight + invalidate flag (pre-existing).
- **E2-006:** Trade journal mutations now **invalidate** achievement cache (previously never wired).
- **Definitions:** Static `SYSTEM_MILESTONES` / achievement types — not re-fetched from network.
- **Profile tab:** Invalidated via progression reconcile on journal/social/profile mutations.

---

## 4. Achievement calculation reconciliation

- **Server-authored** rows in `achievements` table; client does not award achievements.
- **System milestones** computed from `MilestoneSignals` (RPC bundle + analytics trades) — rules unchanged.
- **Backtest:** Legacy checklist private-trade query excludes `mode = backtest` (pre-existing).
- No new thresholds or achievement IDs.

---

## 5. Streak and trading-day consistency

- **Unchanged:** `userStreaksLogic` weekday boundaries, winning streak P&L sign rules, milestone thresholds.
- **Invalidation:** Trade cache + progression reconcile refresh streak snapshot (existing `userStreaksCache`).

---

## 6. Achievement mutation lifecycle

| Trigger | Progression reconcile |
|---------|------------------------|
| Trade cache invalidation | Achievements + streaks (appDataCache) |
| Broker/CSV import (confirmed) | `imports` + `journal` + checklist refresh |
| Profile/settings identity save | `profile` + `social` |
| Manual achievement CRUD | Still uses `patchUserAchievementsCache` locally (pre-existing) |

No client-side award APIs added.

---

## 7. Profile achievement integration

- Progression reconcile calls `invalidateProfileBootstrapCache` for owner viewer key.
- Public visibility / pinning limits **unchanged** (`is_featured`, `is_public`).

---

## 8. Onboarding persistence

- **Authority:** `profiles` onboarding flags + `rpc_v1_getting_started_signals`.
- **Provider:** `GettingStartedProgressProvider` with sessionStorage cache + sticky monotonic progress (pre-existing).
- **E2-006:** Mutation paths dispatch `getting-started-signals-refresh` after imports and profile updates.

---

## 9. Checklist reconciliation

- Single-flight RPC fetch preserved (`checklistSignalsInFlight`).
- `deriveTradeChecklistSignalsFromTrades` merges cached trades without full refetch (pre-existing).
- Sticky guard prevents regression on fresh accounts (tests pass).

---

## 10. Authentication and entitlement boundaries

- Demo/showcase progression isolated via existing demo fixtures.
- Onboarding completion does not grant Pro (E2-005 matrix unchanged).
- Staging: **onboarding_empty** fixture `onboarding_completed: false`, getting-started RPC OK.

---

## 11. Cache and mutation ownership

| Data | Owner |
|------|--------|
| Own achievements | `userAchievementsCache` |
| Streaks / milestone signals | `userStreaksCache` + RPC bundle |
| Checklist signals | RPC + `gettingStartedSignalsCache` (sessionStorage) |
| Post-mutation | `reconcileUserProgressionMutation` |

Logout: achievements/streaks cleared via existing `clearAllSessionUserDataCaches`.

---

## 12. Authorization findings

- Guest **cannot** update primary achievement row by id (staging: zero rows / blocked).
- Public achievement **read** may be visible per existing RLS — not changed in E2-006.
- No service-role used in verify script.

---

## 13. Staging fixture verification

| Check | Result |
|-------|--------|
| P&L anchor | **6769.73** |
| `rpc_v1_getting_started_signals` | **ok** (~98ms) |
| `user_streak_milestone_bundle` | **ok** (~228ms) |
| `rpc_v1_profile_tab_achievements` | **ok** (~123ms) |
| Primary achievements count | **1** |
| Onboarding-empty user | RPC ok, not onboarded |

---

## 14. Performance measurements

| Measure | Source |
|---------|--------|
| Getting started RPC | **~98ms** (staging verify) |
| Streak milestone bundle | **~228ms** (staging verify) |
| Profile tab achievements RPC | **~123ms** (staging verify) |
| Achievements page duplicate load | **Reduced** — `useUserAchievements` deps fix (source) |
| Browser RTV | **Not run** |

---

## 15. Feature flag readiness

- Uses existing `rpc_v1_getting_started_signals` when deployed; legacy fallback unchanged.
- Rollback: remove progression reconcile calls + achievement notify in appDataCache.

---

## 16. Test and build results

| Command | Result |
|---------|--------|
| `npm run test:e2-006-progression` | **42 pass** |
| `npm run staging:e2-006-verify` | **Pass** |
| `npx tsc --noEmit` | **Pass** |
| `npm run build` | **Pass** |

---

## 17. Remaining database and fixture dependencies

1. **Achievement variety fixtures** — WP-000E has minimal achievement rows; expansion PO for milestone RTV matrix.
2. **Onboarding task count** — authoritative checklist length from `gettingStartedChecklist.ts` (7 tasks + profile); confirm with product if native adds tasks.
3. **18:00 ET trading day** — journal analytics RPC semantics; web streak logic uses weekday keys from trade dates (documented in IMP-12D).

---

## 18. Product decisions requiring authorization

| Topic | Notes |
|-------|--------|
| Backtest trades in achievement milestones | Currently excluded in private-trade checklist query only |
| Batch 3 Activity achievement notifications | Do not duplicate delivery in web |
| Profile achievement pin limits | Unchanged |

---

## 19. Remaining Phase 3 visual work

- Achievements/streaks page visual polish, onboarding modal IA — deferred.

---

**E2-006 complete — stop before E2-007.**