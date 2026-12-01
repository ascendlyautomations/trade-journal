# Audit 08 — Verification & Release Plan

**Date:** 2025-11-30

Consolidates RTV, performance, analytics parity, responsive matrix, mutations, security, flags, gates.

---

## 1. Runtime verification register

| ID | Status | Env | Before impl? | Before prod? | WP |
|----|--------|-----|--------------|--------------|-----|
| RTV-01 | Blocked | Staging | **Yes** WP-000 | Yes | WP-020+ |
| RTV-02 | Partial | Staging JWT | Yes WP-030 | Yes | WP-030 |
| RTV-03 | Partial | HAR | Yes WP-002 | Compare post | WP-002 |
| RTV-04 | Partial | Staging | No | Yes | WP-020 |
| RTV-05 | Open | Staging iOS+web | No | **Yes** | WP-031 |
| RTV-06 | Open | Staging | No | **Yes** | WP-032 |
| RTV-07 | Partial | Staging | No | Yes | WP-071 |
| RTV-08 | Open | flag ON | No | Yes | WP-051 |
| RTV-09 | Open | flag ON | No | Optional | WP-060 |
| RTV-10 | Partial | Staging | No | Yes | WP-072 |
| RTV-11 | Source verified | — | — | Fixed by WP-033 | WP-033 |
| RTV-12 | Partial | Browser | No | Spot | Ongoing |
| RTV-13 | Open | rooms flag | No | Yes | WP-080 |
| RTV-14 | Blocked | Apple+Stripe test | No | Billing releases | WP-102 |
| RTV-15 | Partial | Staging fault inject | No | Yes | WP-030 |

**Blockers:** RTV-01, 02, 05, 06, 14 for **prod journal** enablement.

---

## 2. Feature flag rollout matrix (web)

| Web flag (`BackendV2FlagKey`) | Default **source** | Effective prod **unknown** | Readiness (Audit 03) | Staging procedure | Prod approval |
|------------------------------|-------------------|---------------------------|----------------------|-------------------|---------------|
| `session` | OFF | RTV-01 | Ready test | env=1 rebuild | WP-020 + iOS smoke |
| `dashboard` | OFF | — | Pair V3 | **Do not** alone | With WP-031 |
| *(V3 — no key)* | iOS ON | — | Significant | New env `NEXT_PUBLIC_WEB_ANALYTICS_V3` **proposed** | WP-031 |
| `calendar` | OFF | — | Significant | env + WP-032 | After parity |
| `feed` | ON | — | Ready | Monitor | Rollback env=0 |
| `messages` | ON | — | Ready | Monitor | Rollback |
| `messageThreads` | OFF | — | Minor+ | env=1 | WP-051 |
| `feedRotatingRank` | OFF | — | Minor | env=1 | WP-060 |
| `rooms` | OFF | — | Minor | env=1 | WP-080 |
| `roomPresence` | OFF | — | Minor | After rooms | Optional |
| `profile` / `profileInsights` | OFF | — | Minor | WP-070 | Later |
| `explore` | OFF | — | Blocked web | WP-072 | Later |
| `leaderboard` | Ungated RPC | — | Ready | WP-072 | Low risk |
| `propFirm` | OFF | — | Ready repo | WP-090 | Later |
| `activity` | OFF | — | Blocked web | WP-110 | Later |

**Rollback:** `NEXT_PUBLIC_*=0` rebuild **or** remove localStorage `backendV2.*` (dev only — **SEC-FLAG-002**).

**iOS-only flags:** `dashboardAnalyticsV3`, `calendarAnalyticsV2` — web uses **proposed** env keys in WP-030; **not** 1:1 flag names required.

---

## 3. Analytics numeric parity matrix (RTV-05/06)

Same staging user, account, preset, timezone, date range.

| Metric | Rule | RTV |
|--------|------|-----|
| Trade count | Exact integer | Required |
| Win rate | Exact % to contract precision | Required |
| Net P&L, gross P&L | Currency to 2dp unless contract says more | Required |
| Profit factor | Contract rounding doc | Required |
| Equity curve points | Same series length ± revision lag | Required |
| Drawdown | Server series only | Required |
| Calendar daily totals | Exact per day | Required |
| Session/symbol buckets | Exact classification | Required |
| Copy-trading filter | Same account set | Required |

**Failure:** Block prod enablement; file discrepancy ticket — **no** blanket % tolerance on P&L.

---

## 4. Responsive acceptance matrix

Viewports: 2560×1440, 1920×1080, **1440×900** (ref), 1366×768, 1024×768, 768×1024, **390×844** (ref), 360×800.

**Per phase minimum:**

| Phase | Routes |
|-------|--------|
| 3 | dashboard, trades, calendar, trade detail |
| 4 | messages, thread |
| 5 | feed, reel |
| 7 | community, room |

Checks: overflow, scroll, modals, charts, light/dark, resize no duplicate fetch **RTV-12**.

---

## 5. Mutation synchronization (from Audit 06)

Each WP lists affected screens in package doc. **Global acceptance:** Audit 06 R1–R14 post journal WP-034.

---

## 6. Performance acceptance

**Audit 04 did not establish current authenticated browser baseline** — WP-002 required.

| Tier | Use |
|------|-----|
| T0–T1 | Default RTV |
| T2 | Trades list after WP-033 |
| T3+ | Approved fixtures only |

**Targets (provisional until baseline):** No increase in cold RPC count post WP-020; trades T2 first content faster than baseline after WP-033 — **measure, don't claim %**.

---

## 7. Security gates (Audit 07)

Every WP: Class label + protected path review. Prod deploy: Gates 1–7 [07-implementation-guardrails.md](./07-implementation-guardrails.md).

---

## 8. Release approval gates

1. Scope · 2. Protection · 3. Build/tests · 4. Staging RTV · 5. iOS risk-based · 6. Prod approve · 7. Post-deploy

**Journal prod release requires:** RTV-02, 05, 06 pass + WP-001 CI green.

---

## 9. Playwright (proposed WP-002b — optional)

Not installed in Audit 08. Approval required before dependency add.