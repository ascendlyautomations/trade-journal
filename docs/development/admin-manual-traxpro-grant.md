# Manual TraxPro grant (production test accounts)

`profiles.is_pro` is a **privileged field**. The Supabase table editor runs in an **authenticated user** context, so self-service edits hit `profiles_reject_privileged_self_update()` (`Protected profile fields cannot be modified`).

## Supported grant path (recommended)

Use the **service role** via the guarded local script (same JWT path as server-side admin updates):

```bash
# Grant
ADMIN_TRAXPRO_CONFIRM=yes node scripts/admin-grant-manual-traxpro.mjs grant \
  --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" --production

# Revoke (return to Free)
ADMIN_TRAXPRO_CONFIRM=yes node scripts/admin-grant-manual-traxpro.mjs revoke \
  --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" --production

# Verify resolver
node scripts/admin-grant-manual-traxpro.mjs verify \
  --user-id "65447cf3-ef6c-43c5-a4ad-9f5843214977" --email "bruh@gmail.com" --production
```

Requires production `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.

Alternatively, use a **service-role** SQL session (`TRADETRAXS_PRODUCTION_DATABASE_URL` via `psql`). Supabase MCP / table editor often runs **without** service-role JWT, so raw `UPDATE` may still hit the trigger.

`profile_is_pro_user()` treats `is_pro = true` as Pro (manual comp). Web and server enforcement use that resolver — not a cosmetic flag alone.

### Grant

```sql
-- Verify identity first
SELECT u.id, u.email
FROM auth.users u
WHERE u.id = '65447cf3-ef6c-43c5-a4ad-9f5843214977'::uuid
  AND lower(u.email) = 'bruh@gmail.com';

UPDATE public.profiles p
SET is_pro = true
FROM auth.users u
WHERE p.id = u.id
  AND u.id = '65447cf3-ef6c-43c5-a4ad-9f5843214977'::uuid
  AND lower(u.email) = 'bruh@gmail.com';

SELECT public.profile_is_pro_user('65447cf3-ef6c-43c5-a4ad-9f5843214977'::uuid) AS is_pro_resolver;
```

### Revoke (return to Free for testing)

```sql
UPDATE public.profiles p
SET is_pro = false
FROM auth.users u
WHERE p.id = u.id
  AND u.id = '65447cf3-ef6c-43c5-a4ad-9f5843214977'::uuid
  AND lower(u.email) = 'bruh@gmail.com';
```

Do **not** set fake `subscription_status = active` without a Stripe subscription; entitlement source should remain `manual` via `is_pro`.

## Alternatives (not for arbitrary test users)

| Mechanism | Use |
|-----------|-----|
| `admin_users` row + admin JWT | Admins can update other users’ profiles through normal RLS paths |
| Stripe / Apple webhooks | Real subscriptions only |
| `redeem_creator_access_code` | Creator codes (service role) |
| `launch_access_grant_applies` | Policy-driven grandfathering |

## Verify in the app

1. Hard refresh or re-login as the test user.
2. `GET /api/billing/entitlement` → `traxProActive: true`, `source: "manual"`.
3. Premium surfaces (prop firm expenses, copy-trading entry, account slot limits, etc.) should unlock per server enforcement.