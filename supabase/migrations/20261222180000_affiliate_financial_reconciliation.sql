-- Affiliate financial reconciliation: adjustments in payout RPC, negative ledger carryforward.

-- ---------------------------------------------------------------------------
-- 1. Extend commission adjustments (refunds / disputes)
-- ---------------------------------------------------------------------------

alter table public.referral_commission_adjustments
  add column if not exists adjustment_kind text not null default 'refund',
  add column if not exists stripe_charge_id text,
  add column if not exists stripe_dispute_id text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'referral_commission_adjustments_kind_check'
  ) then
    alter table public.referral_commission_adjustments
      add constraint referral_commission_adjustments_kind_check
      check (
        adjustment_kind in ('refund', 'dispute_withdrawal', 'dispute_reinstatement')
      );
  end if;
end $$;

create index if not exists referral_commission_adjustments_referral_idx
  on public.referral_commission_adjustments (referral_id);

comment on column public.referral_commission_adjustments.adjustment_kind is
  'refund | dispute_withdrawal | dispute_reinstatement';

-- ---------------------------------------------------------------------------
-- 2. Payout balance RPC — commissions + adjustments; available never below zero
-- ---------------------------------------------------------------------------

create or replace function public.affiliate_payout_balance(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ref_count bigint;
  v_commission_sum numeric(14, 2);
  v_adjustment_sum numeric(14, 2);
  v_net numeric(14, 2);
  v_paid_sum numeric(14, 2);
  v_pending_sum numeric(14, 2);
  v_approved_sum numeric(14, 2);
  v_consumed numeric(14, 2);
  v_since numeric(14, 2);
  v_available numeric(14, 2);
  v_last_paid timestamptz;
  v_minimum numeric(14, 2) := 100;
  v_can_request boolean;
  v_affiliate_active boolean := false;
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  select coalesce(p.referral_count, 0)::bigint
  into v_ref_count
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    return jsonb_build_object(
      'referralCount', 0,
      'lifetimeCommissions', 0,
      'totalAdjustments', 0,
      'totalEarnings', 0,
      'totalPaid', 0,
      'earningsSinceLastPayout', 0,
      'pendingReserved', 0,
      'approvedReserved', 0,
      'availableToRequest', 0,
      'lastPaidAt', null,
      'minimumPayout', v_minimum,
      'canRequest', false
    );
  end if;

  select coalesce(sum(r.amount_earned), 0)::numeric(14, 2)
  into v_commission_sum
  from public.referrals r
  where r.referrer_user_id = p_user_id;

  select coalesce(sum(a.amount), 0)::numeric(14, 2)
  into v_adjustment_sum
  from public.referral_commission_adjustments a
  where a.referrer_user_id = p_user_id;

  v_net := round((v_commission_sum + v_adjustment_sum)::numeric, 2);

  select coalesce(sum(pr.amount), 0)::numeric(14, 2)
  into v_paid_sum
  from public.affiliate_payout_requests pr
  where pr.user_id = p_user_id
    and pr.status = 'paid';

  select coalesce(sum(pr.amount), 0)::numeric(14, 2)
  into v_pending_sum
  from public.affiliate_payout_requests pr
  where pr.user_id = p_user_id
    and pr.status = 'pending';

  select coalesce(sum(pr.amount), 0)::numeric(14, 2)
  into v_approved_sum
  from public.affiliate_payout_requests pr
  where pr.user_id = p_user_id
    and pr.status = 'approved';

  v_consumed := round((v_approved_sum + v_paid_sum)::numeric, 2);

  v_since := round((v_net - v_consumed)::numeric, 2);

  v_available := round((v_since - v_pending_sum)::numeric, 2);
  if v_available < 0 then
    v_available := 0;
  end if;

  select max(pr.paid_at)
  into v_last_paid
  from public.affiliate_payout_requests pr
  where pr.user_id = p_user_id
    and pr.status = 'paid';

  select exists (
    select 1
    from public.affiliates af
    where af.user_id = p_user_id
      and coalesce(af.is_active, true) = true
  )
  into v_affiliate_active;

  v_can_request := v_affiliate_active and v_available >= v_minimum;

  return jsonb_build_object(
    'referralCount', v_ref_count,
    'lifetimeCommissions', round(v_commission_sum, 2),
    'totalAdjustments', round(v_adjustment_sum, 2),
    'totalEarnings', v_net,
    'totalPaid', v_paid_sum,
    'earningsSinceLastPayout', v_since,
    'pendingReserved', v_pending_sum,
    'approvedReserved', v_approved_sum,
    'availableToRequest', v_available,
    'lastPaidAt', v_last_paid,
    'minimumPayout', v_minimum,
    'canRequest', v_can_request
  );
end;
$$;

comment on function public.affiliate_payout_balance(uuid) is
  'Affiliate payout: lifetimeCommissions + totalAdjustments = totalEarnings (net ledger, may be negative); earningsSinceLastPayout = net − approved − paid (may be negative); availableToRequest = max(0, since − pending); $100 min when active affiliate.';

revoke all on function public.affiliate_payout_balance(uuid) from public;
grant execute on function public.affiliate_payout_balance(uuid) to authenticated;