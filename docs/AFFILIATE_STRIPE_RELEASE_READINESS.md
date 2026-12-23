# Affiliate Stripe — website release readiness

**Scope:** Stripe affiliate commissions, refunds, disputes, payout balance, and payout requests.  
**Deferred:** Apple affiliate integration (separate workstream).  
**Not in scope for this doc:** Production apply, live Stripe Dashboard changes, deploy, or iOS.

---

## Repository migrations (apply in order)

| Order | File | Purpose |
|------:|------|---------|
| 1 | `supabase/migrations/20261222153000_affiliate_eligibility_adjustments.sql` | `referral_commission_adjustments`, RLS, `admin_affiliate_approve` + `is_active` |
| 2 | `supabase/migrations/20261222180000_affiliate_financial_reconciliation.sql` | Adjustment columns/kinds, `affiliate_payout_balance` (commissions + adjustments) |
| 3 | `supabase/migrations/20261222190000_affiliate_release_hardening.sql` | `apply_referral_commission_adjustment` (atomic), payout insert trigger, `affiliate_payout_balance_compute` |

Listed in `supabase/staging/forward_migrations.manifest` after feed RLS migrations.

### Staging ledger reconciliation

MCP apply uses auto-generated `schema_migrations.version` timestamps; map them to repo filenames:

| MCP auto-version (example) | Repo filename version | `name` |
|----------------------------|------------------------|--------|
| `20261222203716` | `20261222153000` | `affiliate_eligibility_adjustments` |
| `20261222203749` | `20261222180000` | `affiliate_financial_reconciliation` |
| `20261222204013` | `20261222190000` | `affiliate_release_hardening` |

**Reconcile** (staging only, after verifying DDL matches repo) so forward-apply and audits align with filenames:

```sql
update supabase_migrations.schema_migrations
set version = '20261222153000'
where name = 'affiliate_eligibility_adjustments' and version <> '20261222153000';

update supabase_migrations.schema_migrations
set version = '20261222180000'
where name = 'affiliate_financial_reconciliation' and version <> '20261222180000';

update supabase_migrations.schema_migrations
set version = '20261222190000'
where name = 'affiliate_release_hardening' and version <> '20261222190000';
```

**Staging status (2026-12-22):** All three affiliate migrations applied; ledger versions aligned to repo timestamps. Do **not** re-run 153000–190000 SQL on staging if only renaming ledger rows.

---

## Production deployment order (when authorized)

1. **Database** — Apply migrations **1 → 3** in order on production (same SQL as repo). Confirm `referral_commission_adjustments` and updated `affiliate_payout_balance` exist.
2. **Web app** — Deploy build that includes webhook handlers, dashboard/payouts UI, and `apply_referral_commission_adjustment` RPC client (after DB step 3 on prod).
3. **Stripe Dashboard (production webhook endpoint)** — Add event types below; no code change required if endpoint already receives listed events.
4. **Smoke** — Staging-style: paid invoice → commission; partial/full refund; dispute withdrawn/reinstated (test mode); payout request rejected/accepted vs available balance.

Never apply production migrations or change live Stripe settings until explicitly approved.

---

## Required Stripe webhook event subscriptions

Endpoint: app `POST /api/stripe/webhook` (existing).

| Event | Affiliate behavior |
|-------|----------------------|
| `invoice.paid` | Record commission (18%, approved affiliate, idempotent on `stripe_invoice_id`) |
| `charge.refunded` | Incremental commission clawback (`amount_refunded` cumulative) |
| `charge.dispute.funds_withdrawn` | Dispute clawback (capped vs prior reversals) |
| `charge.dispute.funds_reinstated` | Restore commission on won dispute (capped) |

Existing subscription lifecycle events unchanged. Retries are safe: `stripe_event_id` unique on adjustments; RPC locks referral row and handles `unique_violation`.

---

## Financial policy (release)

- Full refund → full commission reversal; partial → proportional.
- Total reversal capped at original commission per referral (refund + dispute cannot double-reverse).
- Paid-out commissions: adjustment carries against future earnings; ledger may go negative; **available payout never &lt; 0**.
- No automatic Connect transfer reversal or bank debit.
- Historical commissions, payouts, and adjustment rows preserved.

---

## Server-side guarantees (post `20261222190000`)

| Concern | Mechanism |
|---------|-----------|
| Adjustment + `referral_earnings` | Single transaction in `apply_referral_commission_adjustment` (`FOR UPDATE` on referral + profile, idempotent `stripe_event_id`) |
| Concurrent webhooks | Row lock serializes per `referral_id`; DB re-caps clawback/restoration |
| Payout request amount | `BEFORE INSERT` trigger uses `affiliate_payout_balance_compute` (includes adjustments) |
| Client-only bypass | Trigger raises if amount &gt; `availableToRequest` or `canRequest` is false |

---

## TypeScript

After staging schema includes migration 3, regenerate or surgically merge `lib/database.types.ts`:

- Table `referral_commission_adjustments`
- RPCs `apply_referral_commission_adjustment`, `affiliate_payout_balance` / `affiliate_payout_balance_compute`

Run:

```bash
npm run test:affiliate-financial
npx tsc --noEmit
```

---

## Local verification checklist

- [ ] Forward manifest includes three affiliate migrations in order
- [ ] Staging `schema_migrations` versions aligned with repo filenames (or fresh apply on empty DB)
- [ ] `npm run test:affiliate-financial` pass
- [ ] `tsc --noEmit` pass
- [ ] Staging: payout insert over available balance fails (trigger)
- [ ] Staging: duplicate webhook event id does not double-adjust

---

## Related docs

- `docs/AFFILIATE_SYSTEM_AUDIT_REPORT.md`
- `docs/AFFILIATE_FIX_IMPLEMENTATION_REPORT.md`