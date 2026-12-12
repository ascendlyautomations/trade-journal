# Broker Phase 3 — Implementation Report

**Date:** 2026-12-12 (staging)  
**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**Migration applied via Supabase MCP:** `broker_security_phase3` (repo file `20261214140000_broker_security_phase3.sql`)

No production changes, commits, pushes, or deployments were performed. No live broker APIs, real credentials, or existing user connections were used for testing.

---

## Summary

| Work item | Status |
|-----------|--------|
| P3-F4 Preview cancellation authorization | **Done** — ownership + rate limit before `cancel_preview`; scoped hold clear/update |
| P3-F1 Legacy Rithmic credentials | **Done (read-only)** — staging count **0** legacy rows with `credentials_ciphertext`; no migration required |
| P3-F2 Credential access permissions | **Done** — `REVOKE ALL` on `broker_integration_connections` for `anon`/`authenticated`; column revoke on `credentials_ciphertext` |
| P3-F6 Broker API rate limiting | **Done** — durable per-user limits on sync, import batch, OAuth/connect |
| P3-F7 Development credential fallback | **Done** — shared `RITHMIC_*` env session config gated on `isRithmicDevelopmentIntegrationEnabled()` |
| Regression verification | **Partial** — new staging suite + unit tests; several BFF/lifecycle cases documented as not executed |

---

## Affected files

### Database (staging migration + rollback)

| File | Purpose |
|------|---------|
| `supabase/migrations/20261214140000_broker_security_phase3.sql` | Revoke client table + `credentials_ciphertext` column access |
| `supabase/migrations/rollbacks/20261214140000_broker_security_phase3_rollback.sql` | Restore `authenticated` table DML/SELECT grants (pre-Phase 3) |

### Application — P3-F4 / preview hold

| File | Change |
|------|--------|
| `lib/integrations/brokerMappingAccess.ts` | **New** — `isBrokerMappingOwnedByUser` |
| `lib/integrations/tradovate/tradovateManualImportHold.ts` | Owner-scoped set/clear/load; `clearManualImportPreviewHoldForOwner` |
| `app/api/integrations/tradovate/connections/[connectionId]/accounts/[mappingId]/sync/route.ts` | `cancel_preview` uses ownership clear + rate limit **before** mutating state |
| `lib/integrations/tradovate/syncTradovateBrokerAccount.ts` | Passes owner scope into hold helpers (adjacent preview paths) |

### Application — P3-F6 rate limits

| File | Change |
|------|--------|
| `lib/server/durableUserRateLimit.ts` | Actions `broker_sync_manual`, `broker_import_batch`, `broker_oauth_authorize` |
| `lib/server/brokerApiRateLimit.ts` | **New** — broker BFF wrapper |
| `app/api/integrations/tradovate/connections/.../sync/route.ts` | `broker_sync_manual` |
| `app/api/integrations/rithmic/connections/.../sync/route.ts` | `broker_sync_manual` |
| `app/api/integrations/broker/import/run/route.ts` | `broker_import_batch` |
| `app/api/integrations/tradovate/authorize/route.ts` | `broker_oauth_authorize` (POST) |
| `app/api/integrations/rithmic/connect/route.ts` | `broker_oauth_authorize` |

### Application — P3-F7

| File | Change |
|------|--------|
| `lib/integrations/rithmic/loadRithmicConnectionIdentity.ts` | `loadRithmicPhase1EnvSessionConfig` returns `null` unless dev integration enabled |

### Tests & tooling

| File | Change |
|------|--------|
| `lib/brokerPhase3Migration.contract.test.ts` | Migration SQL contract |
| `lib/integrations/credentialEncryption.roundtrip.test.ts` | Encryption round-trip + tamper rejection |
| `lib/integrations/tradovate/tradovateManualImportHold.ownership.test.ts` | Preview hold ownership (mocked Supabase) |
| `supabase/staging/scripts/broker-phase3-security-regression.mjs` | **New** staging regression harness |
| `package.json` | `test:broker-phase3-regression`, `test:broker-phase3-units` |

### Unchanged (preserved by design)

- AES-256-GCM credential encryption and transient Rithmic password flow  
- BFF + service-role connection reads; `rpc_v1_broker_integration_status` and account metadata paths  
- 120s per-account sync lock (complements rate limits)  
- Web/iOS client surfaces (no direct `broker_integration_connections` client reads required)

---

## Remediation detail

### P3-F4 — Preview cancellation authorization

**Problem:** `cancel_preview` could clear manual import hold via service role without verifying mapping ownership.

**Fix:** `clearManualImportPreviewHoldForOwner` checks `isBrokerMappingOwnedByUser` and scopes the `broker_integration_account_sync` update by `user_id`, `connection_id`, and mapping id. The Tradovate sync route applies rate limit and ownership **first**; returns **404** on `not_owned` (same shape as unknown connection).

### P3-F1 — Legacy Rithmic credentials

**Staging read-only count** (no decrypt, no credential exposure):

```sql
-- legacy_rithmic_with_ciphertext = 0
SELECT count(*) FROM broker_integration_connections
WHERE provider = 'rithmic'
  AND credentials_ciphertext IS NOT NULL
  AND length(trim(credentials_ciphertext)) > 0;
```

**Backfill reference:** `scripts/backfill-rithmic-transient-credentials.ts` — run in ops windows if production ever shows non-zero counts before dropping ciphertext reliance.

**No row migration performed on staging** (count already zero).

### P3-F2 — Credential access permissions

Migration revokes **all** table privileges for `anon` and `authenticated`, then explicitly revokes **column** `SELECT` on `credentials_ciphertext` (defense in depth if table `SELECT` is ever re-granted).

**Post-apply staging verification:**

| Check | Expected | Actual |
|-------|----------|--------|
| `has_table_privilege(authenticated, …, SELECT)` | false | **false** |
| `has_table_privilege(authenticated, …, INSERT)` | false | **false** |
| `has_column_privilege(authenticated, …, credentials_ciphertext, SELECT)` | false | **false** |
| `has_table_privilege(anon, …, SELECT)` | false | **false** |

Safe broker RPCs and `broker_integration_accounts` / sync rows remain available under existing RLS; only the connections table credential store is client-inaccessible.

### P3-F6 — Broker API rate limiting

Reuses Postgres-backed `rate_limit_counters` via `consumeDurableUserRateLimit`.

| Action | Route(s) | Windows (max / period) | User-facing impact |
|--------|----------|------------------------|-------------------|
| `broker_sync_manual` | Tradovate + Rithmic mapping sync (incl. `cancel_preview`) | **8 / min**, **60 / hr** | Heavy manual refresh/preview cancel throttled; normal use across a few accounts stays under limits; complements **120s** sync lock per mapping |
| `broker_import_batch` | `POST /api/integrations/broker/import/run` | **5 / min**, **30 / hr** | Limits rapid repeated batch imports; single request may still include multiple accounts |
| `broker_oauth_authorize` | Tradovate authorize POST, Rithmic connect POST | **12 / hr** | Caps repeated connect/OAuth attempts per user; multiple broker logins per day remain supported |

Exceeded limits return existing `rateLimitExceededResponse` (**429**) with `Retry-After`.

**Not implemented in this pass:** automated mocked burst tests against BFF (see test matrix).

### P3-F7 — Development credential fallback

`loadRithmicPhase1EnvSessionConfig` only loads shared server `RITHMIC_*` env credentials when **all** hold:

- connection is `rithmic`, `connected`, `api_environment = test`  
- no stored `credentials_ciphertext` and no `broker_login_username`  
- `isRithmicDevelopmentIntegrationEnabled()` is true (same gate as Rithmic connect/sync/import BFF routes)

Production and staging without the dev flag cannot use the shared test credential path.

**Remaining legacy dependency:** Phase 1 test rows without username still depend on env-backed config when dev integration is enabled — intentional for lab/staging; document before removing env fallback entirely.

---

## Rollback procedure

1. On staging, run `supabase/migrations/rollbacks/20261214140000_broker_security_phase3_rollback.sql` (re-grants `authenticated` table privileges).
2. Deploy prior app revision if reverting P3-F4/F6/F7 code paths (optional; migration rollback alone restores pre-Phase-3 grant posture).

**Expected after SQL rollback:**

- `authenticated` regains table `SELECT`/`INSERT`/`UPDATE`/`DELETE` on `broker_integration_connections` (RLS still denies rows — grants alone do not expose data).
- App ownership/rate-limit hardening remains until code is reverted.

---

## Test results

### Passed — local unit / contract

| Suite | Expected | Actual |
|-------|----------|--------|
| `npm run test:broker-phase3-units` | 5 tests pass | **5 pass, 0 fail** |
| `npm run test:e2-004-broker` (import guard + sync cache) | pass | **6 pass, 0 fail** |

### Passed — staging (`npm run test:broker-phase3-regression`)

**Run id:** `652a3830`  
**Artifact:** `supabase/staging/artifacts/broker-phase3-regression-652a3830.json`

| id | Result |
|----|--------|
| `broker.connections.client_select_isolated` | **PASS** |
| `broker.accounts.cross_user_mapping_hidden` | **PASS** |
| `broker.sync_state.cross_user_update_denied` | **PASS** |
| `broker.rpc.integration_status_safe` | **PASS** |

**Summary:** 4 pass, 0 fail, 4 not executed.

### Passed — staging entitlement regression (no regression from broker DB change)

**Run id:** `64a86c20`  
**Summary:** **36 pass, 0 fail, 4 skip** (unchanged Phase 1+2 skips)

### Not executed (documented)

| Area | Reason |
|------|--------|
| `broker.bff.cancel_preview_http` | Requires `TRADETRAXS_STAGING_APP_URL`; ownership covered by unit test + route code review |
| `broker.rate_limit.mocked_burst` | No mocked BFF burst harness in repo yet |
| `broker.import.allowlist` | Staging HTTP not configured; `listLinkedBrokerImportTargets` enforced in BFF — partial coverage via `test:e2-004-broker` |
| `broker.disconnect.credential_clear` | No dedicated staging test; disconnect flows unchanged |
| Duplicate import prevention | Covered by existing Tradovate sync unit suite (`npm run test:tradovate-sync`) — **not re-run in this pass** |
| Concurrent synchronization | 120s lock + coalesce tests in tradovate suite — **not re-run in this pass** |
| Historical trade preservation / encryption at rest on staging | Local round-trip only; no staging ciphertext mutations |
| Web and iOS E2E | No device/browser pass in this remediation window |

---

## Remaining blockers / follow-ups

1. **Staging BFF URL** — Add `TRADETRAXS_STAGING_APP_URL` to run HTTP-level `cancel_preview`, import batch, and rate-limit 429 checks against deployed staging.
2. **Rate-limit regression** — Add mocked `fetch` burst test for `consumeDurableUserRateLimit` broker actions (no live broker).
3. **Production** — Apply migration + deploy app changes only after separate approval (out of scope here).
4. **P3-F1 ops** — If production legacy Rithmic count > 0, run documented backfill before revoking any remaining credential storage patterns.

---

## Expected vs actual (acceptance)

| Acceptance criterion | Expected | Actual |
|------------------------|----------|--------|
| No confirmed critical broker credential client read | Revoked grants | **Met** — privileges false on staging |
| Preview cancel scoped to owner | 404 for peer | **Met** — code + unit + sync RLS isolation |
| Preserve legitimate cancel/sync/import | Routes unchanged except guards | **Met** — behavior preserved for owners |
| Rate limits without blocking normal multi-account use | Moderate thresholds | **Met** — limits documented above |
| Dev Rithmic env not in production | Gated by dev flag | **Met** — `loadRithmicPhase1EnvSessionConfig` guard |
| Staging-only, no prod/commits | — | **Met** |