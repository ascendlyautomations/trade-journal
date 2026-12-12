-- Free-tier trading preference enforcement when entitlement enforcement is on.
-- Preserves premium columns for confirmed Free users on UPDATE (full-row upsert compatible).
-- Blocks premium account overrides for Free users. Uses profile_is_pro_user + free_plan_limits_enforced.

create or replace function public.trading_preferences_enforce_free_tier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if public.rate_limit_is_service_role() then
    return coalesce(new, old);
  end if;

  if not public.free_plan_limits_enforced() then
    return coalesce(new, old);
  end if;

  v_user_id := coalesce(new.user_id, old.user_id);

  if public.profile_is_pro_user(v_user_id) then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    raise exception 'TRAXPRO_PREMIUM_ANALYTICS_REQUIRED'
      using hint = 'Trading preferences cannot be deleted on the Free plan while TraxPro rule values are retained.';
  end if;

  if tg_op = 'INSERT' then
    -- Legitimate Free initialization: allow five rule families; strip premium fields.
    new.trading_style := null;
    new.target_rr := null;
    new.daily_loss_limit := null;
    new.consecutive_loss_pause := null;
    new.breakeven_tolerance := null;
    new.daily_profit_target := null;
    new.max_drawdown_goal := null;
    new.planned_start_minute := null;
    new.planned_end_minute := null;
    new.wait_after_loss_minutes := null;
    new.max_risk_per_trade := null;
    new.min_acceptable_rr := null;
    new.max_weekly_loss := null;
    new.stop_after_daily_profit_target := false;
    new.daily_loss_limit_scope := 'combined';
    new.daily_profit_rules_scope := 'combined';
    new.max_weekly_loss_scope := 'combined';
    new.apply_rules_to_past_trades := false;
    new.personal_compliance_target_percent := null;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Full-row upsert from web/iOS: keep stored premium values; apply Free-tier edits only.
    new.trading_style := old.trading_style;
    new.target_rr := old.target_rr;
    new.daily_loss_limit := old.daily_loss_limit;
    new.consecutive_loss_pause := old.consecutive_loss_pause;
    new.breakeven_tolerance := old.breakeven_tolerance;
    new.daily_profit_target := old.daily_profit_target;
    new.max_drawdown_goal := old.max_drawdown_goal;
    new.planned_start_minute := old.planned_start_minute;
    new.planned_end_minute := old.planned_end_minute;
    new.wait_after_loss_minutes := old.wait_after_loss_minutes;
    new.max_risk_per_trade := old.max_risk_per_trade;
    new.min_acceptable_rr := old.min_acceptable_rr;
    new.max_weekly_loss := old.max_weekly_loss;
    new.stop_after_daily_profit_target := old.stop_after_daily_profit_target;
    new.daily_loss_limit_scope := old.daily_loss_limit_scope;
    new.daily_profit_rules_scope := old.daily_profit_rules_scope;
    new.max_weekly_loss_scope := old.max_weekly_loss_scope;
    new.apply_rules_to_past_trades := old.apply_rules_to_past_trades;
    new.personal_compliance_target_percent := old.personal_compliance_target_percent;
    return new;
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.trading_preferences_enforce_free_tier() from public, anon, authenticated;

comment on function public.trading_preferences_enforce_free_tier() is
  'Before write on trading_preferences: Free users may change preferred_sessions, primary_instruments, allowed_trading_days, max_trades_per_day, max_contracts_per_trade, max_trades_per_day_scope only when entitlement enforcement is on.';

drop trigger if exists trading_preferences_enforce_free_tier on public.trading_preferences;
create trigger trading_preferences_enforce_free_tier
  before insert or update or delete on public.trading_preferences
  for each row
  execute function public.trading_preferences_enforce_free_tier();

create or replace function public.trading_preference_account_overrides_enforce_traxpro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
begin
  if public.rate_limit_is_service_role() then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  v_user_id := coalesce(new.user_id, old.user_id);
  perform public.traxpro_assert_feature_access(v_user_id, 'premium_analytics');
  return new;
end;
$$;

revoke all on function public.trading_preference_account_overrides_enforce_traxpro() from public, anon, authenticated;

comment on function public.trading_preference_account_overrides_enforce_traxpro() is
  'Blocks insert/update on trading_preference_account_overrides for Free users when entitlement enforcement is on. Delete allowed (account cascade).';

drop trigger if exists trading_preference_account_overrides_enforce_traxpro
  on public.trading_preference_account_overrides;
create trigger trading_preference_account_overrides_enforce_traxpro
  before insert or update on public.trading_preference_account_overrides
  for each row
  execute function public.trading_preference_account_overrides_enforce_traxpro();