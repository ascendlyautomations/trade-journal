-- Affiliate release hardening: atomic commission adjustments, server-side payout balance gate.

-- ---------------------------------------------------------------------------
-- 1. Shared payout balance computation (no auth — internal + trigger)
-- ---------------------------------------------------------------------------

create or replace function public.affiliate_payout_balance_compute(p_user_id uuid)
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

create or replace function public.affiliate_payout_balance(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  return public.affiliate_payout_balance_compute(p_user_id);
end;
$$;

comment on function public.affiliate_payout_balance_compute(uuid) is
  'Internal affiliate payout math (includes commission adjustments). No auth check — use affiliate_payout_balance for clients.';

revoke all on function public.affiliate_payout_balance_compute(uuid) from public;

-- ---------------------------------------------------------------------------
-- 2. Server-side payout request insert gate (adjusted available balance)
-- ---------------------------------------------------------------------------

create or replace function public.affiliate_payout_requests_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance jsonb;
  v_available numeric(14, 2);
  v_minimum numeric(14, 2);
  v_can boolean;
begin
  if new.user_id is distinct from auth.uid() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  if new.status is distinct from 'pending' then
    raise exception 'Affiliates may only create pending payout requests'
      using errcode = '42501';
  end if;

  v_balance := public.affiliate_payout_balance_compute(new.user_id);
  v_available := coalesce((v_balance ->> 'availableToRequest')::numeric(14, 2), 0);
  v_minimum := coalesce((v_balance ->> 'minimumPayout')::numeric(14, 2), 100);
  v_can := coalesce((v_balance ->> 'canRequest')::boolean, false);

  if not v_can then
    raise exception 'Payout not available: minimum balance or active affiliate requirement not met'
      using errcode = '42501';
  end if;

  if new.amount < v_minimum - 0.001 then
    raise exception 'Payout amount below minimum (%).', v_minimum
      using errcode = '23514';
  end if;

  if new.amount > v_available + 0.001 then
    raise exception 'Payout amount exceeds available balance (%)', v_available
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists affiliate_payout_requests_before_insert_trg
  on public.affiliate_payout_requests;

create trigger affiliate_payout_requests_before_insert_trg
  before insert on public.affiliate_payout_requests
  for each row
  execute function public.affiliate_payout_requests_before_insert();

-- ---------------------------------------------------------------------------
-- 3. Atomic commission adjustment (row lock + idempotent event id)
-- ---------------------------------------------------------------------------

create or replace function public.apply_referral_commission_adjustment(
  p_stripe_event_id text,
  p_referrer_user_id uuid,
  p_referred_user_id uuid,
  p_referral_id uuid,
  p_amount numeric,
  p_adjustment_kind text,
  p_reason text,
  p_stripe_invoice_id text default null,
  p_stripe_refund_id text default null,
  p_stripe_charge_id text default null,
  p_stripe_dispute_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id text := nullif(trim(p_stripe_event_id), '');
  v_referral public.referrals%rowtype;
  v_already_reversed numeric(14, 2);
  v_already_restored numeric(14, 2);
  v_apply numeric(14, 2);
  v_earnings numeric(14, 2);
begin
  if v_event_id is null then
    return jsonb_build_object('ok', false, 'skipped', 'missing_event');
  end if;

  if exists (
    select 1
    from public.referral_commission_adjustments a
    where a.stripe_event_id = v_event_id
  ) then
    return jsonb_build_object('ok', true, 'skipped', 'duplicate_event');
  end if;

  select *
  into v_referral
  from public.referrals r
  where r.id = p_referral_id
  for update;

  if not found then
    return jsonb_build_object('ok', true, 'skipped', 'no_referral');
  end if;

  if v_referral.referrer_user_id is distinct from p_referrer_user_id then
    raise exception 'referrer mismatch' using errcode = '42501';
  end if;

  select
    coalesce(sum(case when a.amount < 0 then -a.amount else 0 end), 0),
    coalesce(sum(case when a.amount > 0 then a.amount else 0 end), 0)
  into v_already_reversed, v_already_restored
  from public.referral_commission_adjustments a
  where a.referral_id = p_referral_id;

  v_apply := round(coalesce(p_amount, 0)::numeric(14, 2), 2);

  if v_apply < 0 then
  v_apply := -least(
    abs(v_apply),
    greatest(0, round((v_referral.amount_earned - v_already_reversed)::numeric, 2))
  );
  elsif v_apply > 0 then
    v_apply := least(
      v_apply,
      greatest(0, round((v_already_reversed - v_already_restored)::numeric, 2))
    );
  end if;

  if v_apply = 0 then
    return jsonb_build_object('ok', true, 'skipped', 'zero_adjustment');
  end if;

  insert into public.referral_commission_adjustments (
    referrer_user_id,
    referred_user_id,
    referral_id,
    amount,
    adjustment_kind,
    reason,
    stripe_event_id,
    stripe_invoice_id,
    stripe_refund_id,
    stripe_charge_id,
    stripe_dispute_id
  )
  values (
    p_referrer_user_id,
    p_referred_user_id,
    p_referral_id,
    v_apply,
    coalesce(nullif(trim(p_adjustment_kind), ''), 'refund'),
    p_reason,
    v_event_id,
    p_stripe_invoice_id,
    p_stripe_refund_id,
    p_stripe_charge_id,
    p_stripe_dispute_id
  );

  select coalesce(p.referral_earnings, 0)::numeric(14, 2)
  into v_earnings
  from public.profiles p
  where p.id = p_referrer_user_id
  for update;

  update public.profiles
  set referral_earnings = round((v_earnings + v_apply)::numeric, 2)
  where id = p_referrer_user_id;

  return jsonb_build_object('ok', true, 'amount', v_apply);
exception
  when unique_violation then
    return jsonb_build_object('ok', true, 'skipped', 'duplicate_event');
end;
$$;

comment on function public.apply_referral_commission_adjustment(
  text, uuid, uuid, uuid, numeric, text, text, text, text, text, text
) is
  'Webhook-only: idempotent Stripe event, locks referral row, caps clawback/restoration, updates referral_earnings atomically.';

revoke all on function public.apply_referral_commission_adjustment(
  text, uuid, uuid, uuid, numeric, text, text, text, text, text, text
) from public;
grant execute on function public.apply_referral_commission_adjustment(
  text, uuid, uuid, uuid, numeric, text, text, text, text, text, text
) to service_role;