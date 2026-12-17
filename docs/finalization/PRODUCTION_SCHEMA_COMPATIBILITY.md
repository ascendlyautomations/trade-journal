# Production Schema Compatibility Matrix

**Production project:** `fobudrkniacatvilbofw` (TradeTraxs, `us-east-2`) — verified via Supabase MCP 2026-12-16  
**Staging project (documented):** `vasclfbyzwlhngbiwiaq` — from finalization docs (not re-queried this session)  
**Unified candidate:** `release/finalization-rc1` @ `aa21e14996da4a99ac7c222bcd57fb9c00ce75ce`

Legend: **PASS** | **BLOCKER** | **CONDITIONAL** | **RTV** | **DEFER**

---

## Migration history

| Migration intent | Repo file | Production | Staging (documented) | Blocks web Option A? | Breaks iOS 1.1? |
|------------------|-----------|------------|----------------------|----------------------|----------------|
| Free-tier trading prefs | `20261212000000` | Applied `20261214014244` | Applied | **PASS** | **CONDITIONAL** Free field limits |
| Entitlement Phase 1 | `20261213120000` | Applied | Applied | **PASS** | **PASS** (BFF redeem) |
| Broker Phase 3 | `20261214140000` | Applied | Applied | **PASS** | **PASS** |
| Admin Phase 2 | `20261214120000` | `release_a_admin_security_phase2_retry` | Applied | **PASS** | **PASS** |
| Messaging 4A | `20261215120000` | Applied | Applied | **PASS** | **CONDITIONAL** stricter participant reads |
| 4A channel/lobby split | `20261215130000` | Applied | Applied | **PASS** | **CONDITIONAL** |
| Storage B0 | `20261216120000` | Applied | Applied | **PASS** | **PASS** (public screenshots/audio) |
| P4-11 rooms invite | `20261217120001` | Applied `20261214063902` | Applied (split ledger) | **PASS** | **PASS** (invite RPC) |
| Combined `17120000` | Repo only | **Not in ledger** | Not by filename | **DEFER** greenfield only | — |
| P4-17 helpers `17120002` | Repo on RC1 | **Missing** | Applied (helpers); ledger name variant | **DEFER** typing flag | **PASS** if flag OFF |
| P4-17 Realtime RLS | Manual SQL | **0 policies** | **0 policies** (blocked apply) | **DEFER** | **PASS** |
| B1 private media (×3) | Repo on RC1 | **Missing** | Applied | **BLOCKER** if web private-media ON | **BLOCKER** if forced |
| B2 ref migration | `20261217130000` | **Missing** | Applied | **DEFER** | **DEFER** |

**Release A completeness on production:** **PASS** — all eight Release A manifest steps through P4-11 are present in `schema_migrations`.

---

## Schema objects

| Object | Production | Staging (doc) | Candidate web needs (flags OFF) | iOS 1.1 needs |
|--------|------------|---------------|----------------------------------|---------------|
| `trade_daily_stats` / analytics foundation | Present (historical migrations) | Present | V3 when flag ON | **Yes** (V3 ON in app) |
| `private_media_objects` | **Absent** | Present | Only if Release B | **No** |
| `rpc_v1_register_private_media_object` | **Absent** | Present | Private upload flag | **No** |
| `rpc_v1_authorize_private_media_read` | **Absent** | Present | Sign BFF when B1 live | **No** |

---

## Storage buckets (production read-only)

| Bucket | public | Production | iOS 1.1 |
|--------|--------|------------|---------|
| `screenshots` | true | Present | DM + trades upload |
| `message-audio` | true | Present | Voice messages |
| `dm-attachments` | private | **Absent** | N/A |
| `dm-audio` | private | **Absent** | N/A |
| `room-attachments` | private | **Absent** | N/A |

---

## RPC EXECUTE (`authenticated`) — production sampled

| RPC | `auth_execute` | Web (flag ON) | iOS shipped |
|-----|----------------|---------------|-------------|
| `rpc_v1_session_bootstrap` | **true** | session | **Yes** |
| `rpc_v1_dashboard_bootstrap` | **true** | dashboard | **Yes** |
| `rpc_v1_analytics_dashboard_bootstrap_v3` | **true** | dashboardAnalyticsV3 | **Yes** |
| `rpc_v1_analytics_calendar_day_trades` | **true** | calendarAnalyticsV2 | **Yes** |
| `rpc_v2_messaging_bootstrap` | **true** | messages (default ON) | **Yes** |
| `rpc_v1_trade_room_invite_lookup` | **true** | rooms | **Yes** |

**Conclusion:** Modernized web **can** call the same analytics and messaging RPCs iOS uses **without** Release B schema, when feature flags are enabled on the **web client only** (server schema already supports V3/calendar RPCs on production).

---

## Realtime

| Item | Production | Staging | Web impact | iOS impact |
|------|------------|---------|------------|------------|
| `realtime.messages` RLS policies | 0 | 0 | Private typing **disabled** | Legacy typing still possible |
| P4-17 topic helpers | Missing | Present | N/A until RLS + flag | N/A |

---

## Option A vs production gap

| Capability | Works on prod today with RC1 web + flags OFF except feed/messages? | Needs migration? |
|------------|---------------------------------------------------------------------|------------------|
| Core journal / trades (legacy paths) | **PASS** | No |
| Messaging V2 (default ON) | **PASS** | No |
| Feed (default ON) | **PASS** | No |
| Dashboard Analytics V3 | **CONDITIONAL** — RPC exists; enable flag after RTV | No |
| Calendar Analytics V2 | **CONDITIONAL** — RPC exists | No |
| Trades list V2 | **CONDITIONAL** — RPCs on prod | No |
| Private DM media (web) | **BLOCKER** on prod — no B1 | **Yes** (Release B) |
| Private typing (web) | **BLOCKER** — no RLS/helpers on prod | **Yes** (helpers + manual RLS) |

---

## Read-only verification method

Queries executed via Supabase MCP `execute_sql` on `fobudrkniacatvilbofw` only. No DDL/DML. No customer row access.