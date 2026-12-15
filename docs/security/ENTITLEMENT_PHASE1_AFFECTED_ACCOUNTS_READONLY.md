# Phase 1 — potentially affected accounts (read-only, staging)

**Date:** 2026-12-12  
**Project:** `vasclfbyzwlhngbiwiaq`  
**Action taken:** None (report only; no entitlement mutations)

## `ensureProfileForUser` `is_pro: true` investigation

Historical client inserts used `is_pro: true` with `subscription_status: "inactive"` from commit `a71a86ca` (2026-09-17, message “FINAL APP SUBMIT”), reverting an earlier `is_pro: false` insert. That combination makes `profile_is_pro_user()` treat the account as Pro when enforcement is on, without Stripe/Apple/creator/EA proof.

Phase 1 fixes **new** inserts only (`is_pro: false` + INSERT trigger + column REVOKE). Existing rows are unchanged.

## Staging aggregates (2026-12-12)

| Metric | Count |
|--------|------:|
| Profiles with `is_pro = true` | 10 |
| `is_pro = true` but `profile_is_pro_user(id)` is **false** | 5 |
| `is_pro = true`, inactive/cold subscription, not creator (shell heuristic) | 0 |

The five “flag true, resolver false” rows may reflect manual comp corrections, test data, or columns not captured by the shell heuristic (e.g. `trial_end` in the future). **No IDs are listed here** to avoid exposing staging identities in docs; PO can run the SQL below in the SQL editor if a named review is needed.

## Optional PO review query (staging)

```sql
SELECT id, created_at, signup_flow_source, is_pro, subscription_status,
       creator_access, stripe_customer_id IS NOT NULL AS has_stripe,
       early_access_status, trial_end
FROM public.profiles
WHERE coalesce(is_pro, false) = true
  AND NOT public.profile_is_pro_user(id)
ORDER BY created_at DESC;
```

## Production

Not queried in Phase 1. Run an equivalent read-only report before any production data remediation (if ever desired).