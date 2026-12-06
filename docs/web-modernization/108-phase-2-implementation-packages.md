# Phase 2 — Implementation packages

**Date:** 2025-12-04  
**Planning only** — requires PO approval before start

Packages ordered by **dependency**; parallel tracks noted at end.

---

## P2-001 — Staging contract and session foundation {#p2-001-staging-contract--session-foundation}

| Field | Value |
|-------|-------|
| **Objective** | Safe staging contracts + unified session hydration |
| **Findings** | P2-STG-003, P2-OWN-001, P2-RPC-001 |
| **Features** | Login shell, navbar badges, gates |
| **RPCs** | `rpc_v1_session_bootstrap` |
| **Dependencies** | None |
| **Staging changes** | Tighten `006` grants (PO-approved); diff forward manifest vs DB |
| **Scope** | Session owner refactor, enable `session` on preview only |
| **iOS risk** | Low — read-only bootstrap |
| **Security** | High — grant tightening |
| **Improvement** | −1..−3 duplicate profile calls |
| **Acceptance** | wp000e-verify pass post-grants; one session RPC/login |
| **Rollback** | Flag OFF + restore broad grants snapshot (staging only) |
| **PO approval** | **Yes** (grants + preview env) |

**Recommended first package** — unblocks all RPC adoption without visual rework.

---

## P2-002 — Analytics loader (Dashboard V3 + Calendar V2)

| Field | Value |
|-------|-------|
| **Findings** | MF-001, P2-ANA-001, P2-FIN-001 |
| **Features** | Dashboard, scorecard, calendar, trading day detail |
| **RPCs** | `analytics_dashboard_bootstrap_v3`, chart RPCs, `analytics_daily_range_bootstrap`, `analytics_calendar_day_trades`, `analytics_revision` |
| **Dependencies** | P2-001; forward 17–18 diff optional |
| **Staging changes** | Apply 17–18 if diff shows gap |
| **Scope** | New `lib/analytics/*` loaders + web flags mirroring iOS |
| **iOS risk** | Medium — read paths only |
| **Improvement** | Remove dashboard `analyticsHistory` fetch |
| **Acceptance** | MF-001 anchors within tolerance vs RPC JSON |
| **Rollback** | Flags OFF → client path |
| **PO approval** | Yes (financial sign-off path) |

---

## P2-003 — Journal list and trade detail RPC adoption

| Field | Value |
|-------|-------|
| **Findings** | MF-002, P2-STG-002, trades overload |
| **Features** | Trades list, trade detail, journal summary |
| **RPCs** | `rpc_v1_trades_list_bootstrap_v2`, `rpc_v1_trade_owner_read`, forward 15 |
| **Dependencies** | P2-001 |
| **Scope** | Web flags `tradesList` / `tradeJournalSummaryV2`; remove `fullHistory` from `/trades` when ON |
| **Acceptance** | 87 trades paginated; MF1-01 PnL **250.50** in detail |
| **Rollback** | Flag OFF |
| **PO approval** | Yes |

---

## P2-004 — Mutation invalidation and realtime hub

| Field | Value |
|-------|-------|
| **Findings** | MF-007, 06-mutation-impact-matrix |
| **Dependencies** | P2-002, P2-003 |
| **Scope** | Central invalidation on trade CRUD; refcount realtime |
| **Acceptance** | Edit trade updates dashboard without full reload |
| **PO approval** | No |

---

## P2-005 — Social and profile RPC adoption

| Field | Value |
|-------|-------|
| **Features** | Profile tabs, explore, leaderboard gating, insights |
| **RPCs** | profile bootstrap family, explore, insights forward batch |
| **Dependencies** | P2-001 |
| **Parallel** | With P2-003 if different engineers |
| **PO approval** | Insights forward migrations Yes |

---

## P2-006 — Messaging, activity, notifications

| Field | Value |
|-------|-------|
| **RPCs** | `activity_bootstrap`, `messageThreads`, v2 messaging |
| **Dependencies** | P2-001 |
| **Scope** | Wire activity route; enable threads on staging |
| **Acceptance** | Unread badges match inbox |
| **PO approval** | Preview env |

---

## P2-007 — Feed rank v2 and impressions

| Field | Value |
|-------|-------|
| **RPCs** | `rpc_v2_feed_bootstrap`, impressions |
| **Dependencies** | Forward 11–14 diff |
| **PO approval** | Yes (ranking) |

---

## P2-008 — Rooms and community bootstrap

| Field | Value |
|-------|-------|
| **RPCs** | `room_bootstrap`, `trade_rooms_home_bootstrap` |
| **Dependencies** | P2-001 |
| **Protected** | LiveKit BFF registry |

---

## P2-009 — Prop firm, payouts, expenses parity

| Field | Value |
|-------|-------|
| **RPCs** | `prop_firm_bootstrap` |
| **Dependencies** | P2-002 optional for cross-metrics |
| **PO approval** | Financial review |

---

## P2-010 — Controlled flag ladder and dual-run telemetry

| Field | Value |
|-------|-------|
| **Scope** | Preview env matrix documenting each `NEXT_PUBLIC_*`; optional `DUAL_RUN` window |
| **Dependencies** | Packages above |
| **Rollback** | Per-flag env `0` |
| **PO approval** | **Yes** |

---

## P2-011 — Integrated performance and parity RTV

| Field | Value |
|-------|-------|
| **Deliverables** | HAR, RPC byte log, MF-001 checklist, update 04-performance |
| **Dependencies** | P2-002–003 minimum |
| **Exit gate** | [88](./88-final-remaining-closure-requirements.md) G5 |

---

## Parallel execution

| Track A | Track B |
|---------|---------|
| P2-002 Analytics | P2-006 Messaging/activity |
| P2-003 Journal | P2-005 Profile (after P2-001) |

Avoid parallel edits to `UserProfileProvider` and `appDataCache` without coordination.

---

## Mapping to legacy WP IDs

| Package | Legacy ref |
|---------|------------|
| P2-001 | WP-020 session |
| P2-002 | WP-030–032 analytics |
| P2-003 | WP trades V2 |
| P2-010 | [74-revised-pass3-roadmap](./74-revised-pass3-roadmap.md) flag ladder |