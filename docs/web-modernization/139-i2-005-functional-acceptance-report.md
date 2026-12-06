# 139 — I2-005 Integrated Functional, Security and Realtime Acceptance

**Date:** 2026-12-06  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration`  
**Parents:** [137-I2-004](./137-i2-004-staging-fixture-expansion-report.md), [136-I2-003](./136-i2-003-database-correction-preparation.md), [138 handoff](./138-i2-005-runtime-fixture-guide.md)

---

## 1. Executive acceptance verdict

| Gate | Verdict |
|------|---------|
| **Staging prerequisites** | **SATISFIED** — I2-003 SQL applied on `vasclfbyzwlhngbiwiaq`; wp000f seed applied; WP-000E anchors intact |
| **P1 security (room message row)** | **PASS** — authenticated negative/positive RPC probes + leak probe |
| **Automated regression (web)** | **PASS** — see §20 |
| **Authenticated browser E2E** | **NOT VERIFIED** — no repeatable local browser matrix executed in this package (Vercel SSO / RTV still PO-manual) |
| **Dual-session messaging realtime** | **PARTIAL** — publication present; cross-device browser reconciliation **not executed** |
| **Phase 2 integrated runtime acceptance** | **PARTIAL** — ready for PO-led browser Pass 1 using doc **138**; blockers reduced to breadth of manual RTV + forward migrations |

**Overall:** **CONDITIONAL PASS** for backend/fixture/security gates; **FAIL to claim full I2-005 browser acceptance** without documented browser scenarios.

---

## 2. Staging isolation verification

| Check | Result |
|-------|--------|
| Project ref | `vasclfbyzwlhngbiwiaq` |
| Production blocked | Enforced in guards / probes |
| WP-000E anchors post-I2-004 | **87** trades, P&L **6769.73** |
| wp000f expansion | **12** secondary trades, **2** rooms |
| External integrations | Not activated |

---

## 3. I2-003 application results (staging)

Applied in order on staging (2026-12-06):

1. `A01-staging-trades-column-grants-reconcile.sql`  
2. `A02-staging-trades-public-read-grants.sql`  
3. `B01-p1-room-001-room-bootstrap-message-row.sql`  
4. `B02-p1-prop-001-prop-firm-bootstrap-owner-definer.sql`  
5. `A03-p2-rt-001-conversation-member-preferences-realtime.sql`  

**Post-apply:** `staging:i2-003-verify` **ok: true** (profile bootstrap, prop firm bootstrap, grants, realtime publication).

---

## 4. Approved staging feature flag matrix (local runtime)

Defaults unchanged per [135](./135-i2-002-integration-report.md). For PO browser RTV, recommended **local** `.env.local` overrides (not committed):

| Flag | Staging RTV recommendation |
|------|------------------------------|
| `feed`, `messages` | ON (defaults) |
| `rooms`, `activity` | ON after wp000f + I2-003 |
| `profile`, `session`, `propFirm` | ON after I2-003 |
| `dashboardAnalyticsV3`, `tradesList` | ON when analytics RTV in scope |
| `feedRotatingRank` | OFF until forward migration batch C + fixture RTV |

Production / Vercel defaults **not changed**.

---

## 5. Actual browser scenarios executed

**None** recorded as authenticated browser verification in this agent session.

Evidence types used instead:

- Authenticated **Supabase JS** + RPC probes (`staging:i2-005-probes`, `verify:c2-*`, `e2-001-verify`)
- **Automated unit/contract** tests (`test:backend-v2`, batch3, phase2, e2, livekit)

---

## 6. Feature acceptance matrix (abbreviated)

| Feature area | Impl | Wired | Browser | Persist | RT | Auth | Auto tests | Verdict |
|--------------|------|-------|---------|---------|----|------|------------|---------|
| Session bootstrap | ✓ | ✓ | NOT VERIFIED | RPC ✓ | — | RPC ✓ | ✓ | PARTIAL |
| Dashboard / analytics V3 | ✓ | ✓ | NOT VERIFIED | DB ✓ | — | — | ✓ | PARTIAL |
| Calendar / trades / detail | ✓ | ✓ | NOT VERIFIED | wp000e ✓ | — | RLS ✓ | ✓ | PARTIAL |
| Prop firm bootstrap | ✓ | ✓ | NOT VERIFIED | RPC ✓ | — | ✓ | ✓ | PASS (RPC) |
| Profile bootstrap | ✓ | ✓ | NOT VERIFIED | RPC ✓ | — | ✓ | ✓ | PASS (RPC) |
| Feed / rotating rank | ✓ | ✓ | NOT VERIFIED | — | — | — | ✓ | FIXTURE/MIGRATION BLOCKED |
| Messaging | ✓ | ✓ | NOT VERIFIED | wp000f ✓ | PUBLICATION ✓ | ✓ | ✓ | PARTIAL |
| Trade rooms | ✓ | ✓ | NOT VERIFIED | wp000f ✓ | — | ✓ | ✓ | PARTIAL |
| **P1-ROOM-001** | ✓ | ✓ | NOT VERIFIED | ✓ | — | **✓** | ✓ | **PASS** |
| Activity | ✓ | ✓ | NOT VERIFIED | partial | — | ✓ | ✓ | PARTIAL |
| AI analyst/coach | ✓ | BFF | NOT VERIFIED | conditional | — | ✓ | ✓ | MOCK/BFF |
| Voice / LiveKit / OBS | ✓ | ✓ | NOT VERIFIED | — | — | — | ✓ | MOCK VERIFIED |
| Broker / CSV | ✓ | ✓ | NOT VERIFIED | — | — | — | ✓ | EXTERNAL BLOCKED |
| Settings / billing | ✓ | ✓ | NOT VERIFIED | — | — | partial | ✓ | PARTIAL |
| Logout / switch | ✓ | ✓ | NOT VERIFIED | — | — | — | ✓ | AUTO ONLY |

---

## 7. Financial consistency

| Dataset | Expected | Verified |
|---------|----------|----------|
| wp000e primary journal | 87 / **6769.73** | `staging:wp000e-verify` |
| wp000f secondary | 12 / **693.00** net | `staging:i2-004-verify` |
| Dashboard all-net (primary) | 6769.73 | `e2-001-verify` dashboard probe |

---

## 8. Messaging and realtime

| Probe | Result |
|-------|--------|
| `conversation_member_preferences` on `supabase_realtime` | **Present** (post A03) |
| wp000f DM/group rows | Seeded |
| Dual-browser read reconciliation | **NOT VERIFIED** |

---

## 9. Room and Activity

| Probe | Result |
|-------|--------|
| wp000f public + private rooms | 2 rooms |
| `verify:c2-staging-auth` | **0 failed** |
| Private anchor leak (secondary nonmember) | **No payload** |
| Activity notifications | wp000f + wp000e rows |

---

## 10. Security authorization (P1-ROOM-001 + samples)

| Actor | Private anchor `rpc_v1_room_bootstrap_message_row` |
|-------|---------------------------------------------------|
| `primary_pro` (owner) | **Payload** ✓ |
| `secondary_pro` (nonmember) | **No payload** ✓ |
| `free_trader` | **No payload** ✓ |
| Anon | **Execute denied** ✓ |
| Leak probe (`verify:c2-room-message-row`) | **ok: true** |

---

## 11–19. Extended tools, entitlements, mutations, logout, legacy

Covered at **automated test** level (`test:e2-*`, `test:settings-nav`, `test:phase2-integration`, LiveKit lifecycle tests). **Browser cross-feature mutation matrix not executed.**

---

## 14. Voice / broadcast / hotfix

LiveKit/OBS: **MOCK VERIFIED** via `test:livekit-phase0` (153 tests). **Change Share hotfix worktree** not merged into integration branch — remains **outstanding dependency** per I2-002 notes.

---

## 15. Defects discovered and corrections

| ID | Issue | Fix |
|----|-------|-----|
| I2-004-SEED-01 | `account_lifecycle_id` null under replica role | Explicit column in wp000f journal generator |
| I2-004-SEED-02 | `rooms.category_check` | Category `general` |
| I2-004-SEED-03 | One room per owner | Public room owner → `secondary_pro`; private → `primary_pro` |
| I2-004-SEED-04 | Duplicate follow notification | wp000f notification type adjusted |
| I2-005-PROBE-01 | Room leak probe destructuring bug | Fixed `c2-room-message-row-probe.mjs` |

**I2-003:** Applied on staging (not a code defect).

---

## 16. Regression tests added

No new test files; **probe fix** is the behavioral correction for staging security evidence.

---

## 18. Remaining blockers

1. **Browser RTV matrix** (doc 138) — PO/manual or CI browser harness.  
2. **Dual-session DM realtime** — needs two browsers.  
3. **Forward migrations batch C** — feed rank, stories depth, AI coach tables.  
4. **Change Share hotfix** merge decision.  
5. **Guest billing column** PO (unchanged).

---

## 19. Fixture restoration

Mutable runtime scenarios were **not** executed in browser; wp000f/wp000e data **unchanged** after probes. No cleanup required.

---

## 20. Combined test and build results

| Command | Result |
|---------|--------|
| `staging:wp000e-verify` | **PASS** |
| `staging:i2-003-verify` | **PASS** |
| `staging:i2-004-verify` | **PASS** |
| `staging:i2-005-probes` | **PASS** |
| `verify:c2-room-message-row` | **PASS** |
| `verify:c2-staging-auth` | **PASS** |
| `staging:e2-001-verify` | **PASS** |
| `test:backend-v2` | **379/379** |
| `test:batch3-c2` | **35/35** |
| `test:batch3-c2-security` | **12/12** |
| `test:phase2-integration` | **5/5** |
| `test:wp000d-isolation` | **23/23** |
| `test:e2-007-batch4` | **25/25** |
| `test:s2-005-integrated` | **12/12** |
| `test:livekit-phase0` | **153/153** |
| `npx tsc --noEmit` | **PASS** |
| `npm run build` | **PASS** |

---

## 21. I2-006 handoff

Retain:

- Sanitized RPC probe outputs from `staging:i2-005-probes`
- Flag matrix §4
- Known gap list §18

I2-006 scope: performance baselines, duplicate hydration counts, native iOS parity smoke — **do not start** in this package.

---

## 22. Checkpoint

Local code changes (fixture generators, probes, docs) ready for **reviewed local commit**; staging DB state mutated (I2-003 + wp000f) — not in git.

**I2-005 complete** at conditional acceptance gate. **Stop before I2-006.**