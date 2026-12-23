# Apple custom offer code redemption sync

Statistics only — **not** affiliate commission or payout ledger.

## What you need to provide (App Store Connect)

| Item | Where to get it | Env variable |
|------|-----------------|--------------|
| **API key (.p8)** | App Store Connect → Users and Access → Integrations → **App Store Connect API** → Generate key | `APPLE_APP_STORE_PRIVATE_KEY` (PEM or base64) |
| **Key ID** | Same key row (10 chars) | `APPLE_APP_STORE_KEY_ID` |
| **Issuer ID** | Integrations page header (UUID) | `APPLE_APP_STORE_ISSUER_ID` |
| **Vendor number** | App Store Connect → Payments and Financial Reports → **Vendor Number** | `APPLE_VENDOR_NUMBER` |
| **Bundle ID** | Xcode / App Store app record (already used for StoreKit) | `APPLE_BUNDLE_ID` |

Optional:

| Variable | Purpose |
|----------|---------|
| `APPLE_OFFER_CODE_SYNC_LOOKBACK_DAYS` | First-run backfill depth (default `90`) |
| `CRON_SECRET` | Vercel cron auth for `/api/cron/apple-offer-code-redemptions` |
| `APPLE_OFFER_CODE_AUTO_PROVISION_ENABLED` | Must stay unset/false until offer auto-create is approved |

**Do not** put any of these in client env (`NEXT_PUBLIC_*`). Server / Vercel only.

### API key permissions

- **Sales report download:** key needs access to **Sales and Trends Reports** (Finance role or Admin).
- **Future auto-provision:** same key needs permission to manage **subscription offers** (see `docs/APPLE_OFFER_CODE_AUTO_PROVISIONING.md`).

### Affiliate code matching

Apple report column **Offer Code** must match `affiliates.code` (case-insensitive). Create the same custom code string in App Store Connect when onboarding each affiliate (manual until auto-provision is approved).

## Staging test

1. Apply migration `20261223120000_apple_offer_code_redemption_tracking.sql`.
2. Set env vars on staging Vercel **Preview (`web-modernization`)** — include `APPLE_VENDOR_NUMBER` (currently required on Preview for cron/admin sync on staging deployments; Production-only vendor does not flow to Preview).
3. **Local ASC verification (staging DB only):** copy the five Apple integration variables from the Vercel Dashboard into `supabase/staging/.env.local` (see `supabase/staging/.env.local.example`). Do not rely on `vercel env pull` alone — the CLI may write `[SENSITIVE]` placeholders when your account lacks decrypt permission. Then run `npm run staging:apple-offer-code-verify` (uses `vasclfbyzwlhngbiwiaq` only; never loads repo-root `.env.local` production Supabase).
4. `POST /api/admin/affiliates/apple-redemptions/sync` with admin session — body `{ "fromDate": "YYYY-MM-DD", "toDate": "YYYY-MM-DD" }` (max 120 days).
5. Or cron: `GET /api/cron/apple-offer-code-redemptions` with `Authorization: Bearer $CRON_SECRET`.
6. Confirm rows in `apple_offer_code_redemption_daily` and admin **Affiliate Applications** redemption table.

## Stripe vs Apple vs total

| Metric | Source | Meaning |
|--------|--------|---------|
| Stripe redemptions | `referrals` count per affiliate | Paid invoice attributed to affiliate (not the same as “promo typed at checkout” only) |
| Apple redemptions | Sum of Apple daily report `Redemptions` | App Store custom code redemptions (may include trial; not necessarily paid) |
| Total | Sum of both | Marketing funnel metric only |

Commissions remain Stripe-only (`referrals` / payout RPCs).

## Related

- `docs/APPLE_OFFER_CODE_AUTO_PROVISIONING.md` — auto-create on approve (investigation)
- `lib/appleOfferCodeProvisioning.ts` — code-level assessment