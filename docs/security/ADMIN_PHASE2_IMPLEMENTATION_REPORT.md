# Administrator Phase 2 — Implementation Report

**Date:** 2026-12-14 (staging)  
**Project:** `vasclfbyzwlhngbiwiaq` (staging only)  
**Migration applied via Supabase MCP:** `admin_security_phase2` (repo file `20261214120000_admin_security_phase2.sql`)

No production changes, commits, or deployments were performed. No existing seeded administrator accounts were modified (regression used disposable `temp-admin` users only).

---

## Summary

| Work item | Status |
|-----------|--------|
| P2-F3 Demo admin RPC EXECUTE restored | Applied — narrow Phase 1 denylist; keep `auth.uid()` + `admin_users` in RPC |
| P2-F4 Bulk-delete admin identification | App change — `admin_list_admin_user_ids` RPC |
| P2-F2 `admin_users` DML grants | Applied — `REVOKE INSERT/UPDATE/DELETE` from `authenticated` |
| P2-F6 Audit logging | BFF + client reject path |
| P2-F8 Regression suite | Extended; 36 pass, 0 fail, 4 skip |

---

## Affected files

### Database (staging migration + rollback)

| File | Purpose |
|------|---------|
| `supabase/migrations/20261214120000_admin_security_phase2.sql` | Denylist narrow, demo EXECUTE grants, `admin_list_admin_user_ids`, revoke DML |
| `supabase/migrations/rollbacks/20261214120000_admin_security_phase2_rollback.sql` | Restore Phase 1 demo denylist, drop RPC, restore DML grants |

### Application

| File | Change |
|------|--------|
| `app/admin/users/page.tsx` | Load admin IDs via `admin_list_admin_user_ids` (not client `admin_users` SELECT) |
| `lib/adminAuditService.ts` | **New** — service-role audit helper with detail sanitization |
| `app/api/admin/affiliates/approve/route.ts` | Audit `affiliate_application_approve` |
| `app/api/admin/affiliate-payout-requests/execute/route.ts` | Audit `affiliate_payout_execute` after paid update |
| `lib/affiliateAdmin.ts` | Audit `affiliate_application_reject` when `adminUserId` provided |
| `app/admin/affiliates/page.tsx` | Pass `adminUserId` / applicant id on reject |
| `lib/adminPhase2Migration.contract.test.ts` | Migration contract test |
| `supabase/staging/scripts/entitlement-phase1-security-regression.mjs` | Phase 2 admin cases |

### Unchanged (already correct)

- `app/api/admin/demo/route.ts` — still proxies with **admin bearer JWT** (required for `auth.uid()` in `rpc_v1_admin_demo`).
- `lib/deleteUserAdmin.ts` — already writes `delete_user` to `admin_audit_log` for admin deletes.

---

## Remediation detail

### P2-F3 — Demo administrator regression

**Choice:** Narrow `entitlement_phase1_function_authenticated_denied()` so `rpc_v1_admin_demo` and `rpc_v1_admin_demo_media_refs` are **not** denied, then re-`GRANT EXECUTE TO authenticated`. Both RPCs already enforce:

```sql
if auth.uid() is null or not exists (select 1 from public.admin_users where user_id = auth.uid()) then
  raise exception 'forbidden' using errcode = '42501';
```

**Not used:** Service-role-only demo calls (would break `auth.uid()` attribution).

**Staging verification (post-apply):**

- `has_function_privilege('authenticated', rpc_v1_admin_demo, EXECUTE)` = true
- `entitlement_phase1_function_authenticated_denied('rpc_v1_admin_demo')` = false
- Other `rpc_v1_admin%` bundles remain denied for non-granted paths via denylist

### P2-F4 — Admin bulk-delete UI

New RPC `admin_list_admin_user_ids()` — same admin gate as `admin_list_users`, returns all `admin_users.user_id` for UI guardrails. Backend `assertAdminCanDeleteTarget` unchanged.

### P2-F2 — Admin table grants

`REVOKE INSERT, UPDATE, DELETE ON public.admin_users FROM authenticated` after confirming no app code inserts admin rows (ops/service role only).

**Staging verification:** `has_table_privilege(authenticated, admin_users, INSERT/DELETE)` = false.

### P2-F6 — Audit logging

| Action | Where | `admin_audit_log.action` |
|--------|--------|---------------------------|
| Affiliate approve | BFF `affiliates/approve` | `affiliate_application_approve` |
| Affiliate reject | Client RPC + `logAdminAction` | `affiliate_application_reject` |
| Payout execute | BFF after DB mark paid | `affiliate_payout_execute` |
| User delete | Existing `deleteUserAdmin` | `delete_user` |

Details exclude tokens/passwords (`adminAuditService` blocklist). Stripe transfer id stored as operational reference only (not a secret).

**Privilege changes:** No in-app `admin_users` grant/revoke UI; table mutations remain service-role/ops only — **no audit hook added** (N/A).

**Not executed in this pass:** Real Stripe payout or affiliate approve against live Stripe (staging external integrations may block); audit code paths are in place for when those routes succeed.

---

## Rollback procedure

1. On staging, run SQL from `supabase/migrations/rollbacks/20261214120000_admin_security_phase2_rollback.sql` (or equivalent manual steps).
2. Re-deploy prior app revision for UI/audit helpers (optional; old UI falls back to partial admin list only).

Expected after rollback:

- `authenticated` loses EXECUTE on demo admin RPCs again (Demo BFF breaks as before Phase 2).
- `authenticated` regains DML grants on `admin_users` (still RLS-blocked for mutations without policies).

---

## Test results

### Automated — local contract

| Test | Expected | Actual |
|------|----------|--------|
| `lib/adminPhase2Migration.contract.test.ts` | Pass | **Pass** |

### Automated — staging regression (`npm run test:entitlement-phase1-regression`)

**Run id:** `b34e6d94`  
**Artifact:** `supabase/staging/artifacts/entitlement-phase1-regression-b34e6d94.json`

| Category | Expected | Actual |
|----------|----------|--------|
| Phase 1 cases (profile, redeem, RPC, trading prefs, …) | All pass | **28/28 pass** (unchanged) |
| Phase 2 admin cases | Pass | **8/8 pass** |
| Skipped (pre-existing + new) | Documented | **4 skip** |

**Phase 2 admin cases (actual):**

| id | Result |
|----|--------|
| `admin.self_grant_insert_denied` | PASS |
| `admin.rpc.list_users_denied` | PASS |
| `admin.rpc.demo_denied_non_admin` | PASS |
| `admin.rpc.list_admin_ids_ok` | PASS |
| `admin.rpc.demo_ok_temp_admin` | PASS |
| `admin.rpc.list_users_ok` | PASS |
| `admin.revoked.backend_list_users_denied` | PASS |
| `admin.revoked.backend_demo_denied` | PASS |

**Skipped (not executed — not failures):**

| id | Reason |
|----|--------|
| `admin.bff.delete_admin_target` | Requires staging Next.js `POST /api/admin/users/{id}/delete` |
| `ai.bff.fail_closed` | Unit test elsewhere; no BFF URL in suite |
| `creator.bff.http_redeem` | No `TRADETRAXS_STAGING_APP_URL` |
| `apple.sync.http` | No signed Apple test payload |

### Manual / not run

| Check | Status |
|-------|--------|
| Demo admin UI in browser against staging app | **Not executed** (RPC layer verified) |
| Affiliate approve/reject audit rows in `admin_audit_log` on real action | **Not executed** (no Stripe/affiliate fixture run) |
| Payout execute audit after live transfer | **Not executed** (no real payout) |

---

## Remaining blockers / follow-ups

1. **BFF HTTP regression:** Add optional `TRADETRAXS_STAGING_APP_URL` to suite for `admin/users/delete` ADMIN_TARGET and Demo `POST /api/admin/demo` smoke (currently SKIP).
2. **`database.types.ts`:** Regenerate when convenient to include `admin_list_admin_user_ids` (runtime works via PostgREST without regen).
3. **Affiliate approve via client RPC** (if any path bypasses BFF): only BFF approve route audits today; primary admin approve flow uses BFF on web.

---

## Architecture preserved

- Administrator identity remains **`admin_users`** table + in-function / BFF checks.
- No blanket RPC permission changes beyond **two** demo admin functions.
- No middleware or session cache redesign.
- Phase 1 entitlement denylist still applies to all other `rpc_v1_admin%` names.