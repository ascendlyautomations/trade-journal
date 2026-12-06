# Phase 2 — Staging dependency and migration readiness

**Date:** 2025-12-04  
**Staging:** `vasclfbyzwlhngbiwiaq`  
**Production (metadata only):** `fobudrkniacatvilbofw`  
**Audit mode:** Read-only — no migrations, grants, or ledger writes

---

## 1. Baseline state (reconciled 2025-12-04)

| Item | Status | Evidence |
|------|--------|----------|
| Schema baseline | Production schema-only restore through ledger max | [95-wp-000b](./95-wp-000b-staging-schema-restoration-report.md) |
| WP-000E fixtures | 8 users, 87 trades (primary), financial anchors | `supabase/staging/fixtures/wp000e/manifest.json` |
| Auth + table API | `006_wp000e_staging_api_grants.sql` applied | wp000e-verify pass (**historical R**) |
| RPC inventory | 86 public `rpc_v1`/`rpc_v2` overload rows | `wp000e-staging-rpc-inventory.txt` |
| Realtime publication | `supabase_realtime` exists (table count not re-queried this pass) | WP-000B scripts |
| External integrations | Disabled on preview | [91-env matrix](./91-environment-and-integration-verification-matrix.md) |

---

## 2. Forward migration manifest ([98](./98-proposed-staging-forward-migration-manifest.md))

**Policy:** Do not replay 512 repo migrations or fabricate ledger entries. Forward SQL applies only after **PO-approved** batch.

### Necessity for Phase 2 (recommended triage)

| ID | Migration | Phase 2 need | Likely already on baseline? | Recommendation |
|----|-----------|--------------|------------------------------|----------------|
| 1–3 | Profile insights stack | **High** if enabling `profileInsights` on staging | Partial — `rpc_v1_profile_insights_bootstrap` **exists** (**D**) | Diff SQL vs staging; apply 1–2 if RPC body drift |
| 4, 7 | Story storage / seen bootstrap | **Medium** (stories Web V2) | **U** | Apply if story RTV fails |
| 5 | Account lifecycle graduation | **Low** unless settings QA | **U** | Defer |
| 6 | Insights custom date range | **Medium** | **U** | With insights batch |
| 8–10 | AI coach persist + storage | **High** for AI Analyst parity | Tables may be missing | Apply 9→8→10 before AI RTV |
| 11–14 | Feed reel overlay + rank v2 fixes | **High** for `feedRotatingRank` | **U** | Batch before feed rank staging ON |
| 15 | Trade summary session field | **High** for journal/detail parity | **U** | **Coordinate iOS** — protected contract |
| 16 | Inbox pin column | **Medium** | **U** | With messaging threads |
| 17–18 | Account dropdown + multi-preset analytics | **High** for Analytics V3 parity | May be partially present | Diff `analytics_dashboard_metrics_multi_preset_bundles` |

**Stale manifest warning:** Repo `forward_migrations.manifest` still lists 20261024-era files that are **already in production baseline** — do not reapply ([98 §1](./98-proposed-staging-forward-migration-manifest.md)).

---

## 3. Grant and security posture

### WP-000E `006` — overly broad authenticated grants (**P2-STG-003**)

```37:39:supabase/staging/bootstrap/006_wp000e_staging_api_grants.sql
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      r.tablename
```

| Risk | Severity | Phase 2 action |
|------|----------|----------------|
| Authenticated role can DML all public tables (except profiles column grant) | **Staging-only debt** | Replace with production-like least-privilege before any non-fixture user access |
| Masks missing RPC-only reads in RTV | **Medium** | Re-run RTV after grant tightening to catch RLS gaps |
| Not a production pattern | **High** if copied | Document explicitly; never promote to prod apply |

**Profiles:** Column-level SELECT for anon/authenticated matches production intent; INSERT/UPDATE on full row for authenticated — acceptable for staging fixtures.

### Function execution grants

- RPC smoke historically succeeded for primary Pro on session, dashboard, feed, messaging, activity, prop firm, analytics V3, profile insights (**R** prior session).
- Failures documented: `rpc_v1_trades_list_bootstrap` overload ambiguity; `rpc_v1_calendar_bootstrap` without required params.

**Action:** Verify `GRANT EXECUTE ON FUNCTION … TO authenticated` per function during P2-001 — read-only catalog query in implementation package, not during this audit.

### Storage

- Bucket bootstrap `001_storage_buckets.sql` part of restore path.
- Forward 4 and 10 alter story/coach storage — track with migration batch.

---

## 4. Contract gaps (staging vs web registry)

| Expected by web `versioning.ts` | On staging inventory | Phase 2 |
|--------------------------------|----------------------|---------|
| `rpc_v1_trade_detail_bootstrap` | **Absent** | Use `trade_owner_read` + summary JSON path (**S** IMP-03C) |
| `rpc_v1_conversation_bootstrap` | **Absent** | Thread bootstrap only |
| `rpc_v1_post_detail_bootstrap` | **Absent** | Table/BFF reads |
| `rpc_v1_settings_bootstrap` | **Absent** | Direct settings reads |

---

## 5. Indexes, RLS, realtime

**Not re-audited cell-by-cell in this pass** — rely on [96-parity](./96-staging-schema-parity-verification.md) and production baseline parity checks.

Phase 2 implementation must:

1. Confirm RLS on social/messaging tables when tightening grants.
2. Map `postgres_changes` channels to publication membership ([06-realtime-inventory](./06-realtime-inventory.md)).
3. Avoid new publications if existing tables already replicated.

---

## 6. Production read-only access

Used only for:

- Ledger max timestamp reference (`20261128002903` per **98**)
- Contract parity diffs (schema metadata)

**Not used:** customer row reads, service role on production, or migration apply.

---

## 7. Readiness summary

| Gate | Ready? | Blocker |
|------|--------|---------|
| Journal RPC smoke (v2 list) | **Partial** | Typed args + v2 only |
| Analytics V3 on staging | **Yes** | Web loader missing |
| Feed v2 rank | **Unknown** | Forward 11–14 diff |
| AI coach | **Likely no** | Forward 8–10 |
| Messaging threads | **Yes** | Web flag OFF |
| Safe staging RTV | **Yes** | WP-000E + preview SSO for browser |

**No database mutations were performed during this audit.**