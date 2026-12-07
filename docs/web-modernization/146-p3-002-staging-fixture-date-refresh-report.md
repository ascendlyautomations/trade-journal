# P3-002 — Staging Fixture Date Refresh Report

**Status:** Complete (staging applied; local checkpoint)  
**Date:** 2026-12-07  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase3`  
**Branch:** `phase3/visual-refinement` (post-P3-001 `d82246b1`)  
**Staging:** `vasclfbyzwlhngbiwiaq` only  

---

## 1. Summary

Synthetic **WP-000E / WP-000F** fixture timestamps were rebased by **+371 days** so the primary journal ends **2026-12-04** (reference **2026-12-07** America/New_York). Financial anchors unchanged; social timestamps include a recency layer (minutes/hours/days). Entitlements reset relative to reference date (trial active, expired still expired).

---

## 2. Before / after date ranges

| Surface | Before (min → max) | After (min → max) |
|---------|-------------------|-------------------|
| WP-000E trades (87) | 2025-09-01 → 2025-11-28 | 2026-09-07 → **2026-12-04** |
| WP-000F trades (12) | 2025-11-05 → 2025-11-16 | 2026-11-11 → 2026-11-22 |
| Fixture notifications (7) | 2025-11-04 → 2025-11-15 | 2026-11-30 → **2026-12-07** (recency) |
| Fixture DMs (44) | 2025-11-05 → 2025-11-17 | 2026-12-06 → **2026-12-07** (recency) |

**Shift applied:** `shift_days=371` (journal end aligned to last weekday before reference).

Artifacts: `supabase/staging/artifacts/p3-002-inventory-before.json`, `p3-002-inventory-after.json`, `p3-002-refresh.sql`.

---

## 3. Tables touched (synthetic scope)

| Table | Predicate |
|-------|-----------|
| `trades` | `import_fingerprint` `wp000e:v1:%` / `wp000f:v1:%` |
| `account_payout_cycles`, `account_payout_entries` | `[wp000e:v1` notes |
| `prop_firm_expenses` | `[wp000e:v1]` / `[wp000f:v1]` notes |
| `achievements`, `ai_coach_conversations` | WP-000E titles / namespace metadata |
| `profile_posts`, `posts`, `reels` | namespace captions |
| `conversations`, `conversation_participants`, `direct_messages` | namespace content |
| `conversation_member_preferences` | fixture user ids |
| `notifications` | namespace messages (+ recency pass) |
| `room_messages` | `[wp000f:v1]` content |
| `profiles` | `trial_end` for trial / expired personas (absolute) |

**Derived data:** `rebuild_trade_daily_stats_for_user` + `rebuild_trade_public_daily_stats_for_user` for primary + secondary Pro.

**Excluded:** `non_fixture_trades=0` at inventory time.

---

## 4. Financial anchors

| Check | Result |
|-------|--------|
| WP-000E trade count | **87** |
| WP-000E total PnL | **$6,769.73** |
| MF1-01 trade PnL | **$250.50** |
| `wp000e-verify.mjs` | **PASS** |

**Note:** Authenticated `primary_trade_count` may include **wp000f** trades (96 total) — anchor verification uses **fingerprint scope** only.

Current-period dashboard/week/month metrics **will differ** from pre-refresh; all-history anchors hold.

---

## 5. Entitlements

| Persona | Expected | Mechanism |
|---------|----------|-----------|
| Trial | Active trialing | `trial_end = reference + 7d` |
| Expired | Still expired | `trial_end = reference - 14d` |
| Pro / free / private / empty / showcase | Unchanged flags | Not shifted |

No Stripe/Apple/broker calls.

---

## 6. Runtime verification

| Gate | Result |
|------|--------|
| `npm run staging:p3-002-inventory` | After apply: `shift_days=0` (idempotent) |
| `wp000e-verify` | PASS |
| `npm run staging:p3-001-verify` | PASS (entitlements + APIs) |
| Screenshots | `supabase/staging/artifacts/p3-002-screenshots/{dashboard,calendar,feed,messages}.png` |

External integrations remain **disabled** (`TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS=disabled`).

---

## 7. Repeatable command

```bash
npm run staging:p3-002-inventory
P3_002_FIXTURE_REFRESH_CONFIRM=yes npm run staging:p3-002-refresh
```

Optional: `FIXTURE_REFERENCE_DATE=YYYY-MM-DD`

See `supabase/staging/fixtures/p3-002/README.md`.

---

## 8. Rollback

Trades column snapshot: `supabase/staging/artifacts/p3-002-rollback-trades.json` (when using apply script). Manual restore: apply inverse interval or restore JSON fields per `id`.

---

## 9. Intentionally historical / unchanged

- **Onboarding empty** account (no trades)
- **Dedicated regression** IDs and fingerprints (unchanged)
- **LiveKit / broker OAuth** — still absent (unsupported surfaces in WP-000E manifest)
- **Vault `created_at`** rows seeded with `now()` at original seed time (not namespace-tagged)

---

## 10. Maintainability

- `fixtures/shared/reference-dates.mjs` — journal window + `FIXTURE_REFERENCE_DATE`
- `fixtures/shared/fixture-scope.mjs` — user ids + namespace literals
- `fixtures/p3-002/build-refresh-sql.mjs` — in-place refresh SQL
- WP-000E primary generator uses dynamic journal start/end for **future** full re-seeds

**Not pushed** per PO directive.