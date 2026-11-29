-- Combined All Accounts analytics respect show_in_account_dropdowns (same flag as dropdown visibility).
-- Safe UUID parsing for trade/account joins; bump user_analytics_state when visibility toggles.

comment on column public.accounts.show_in_account_dropdowns is
  'When false, account is hidden from account dropdowns and excluded from combined (All Accounts) analytics. Single-account and copy-group scopes unchanged; history preserved.';

-- ---------------------------------------------------------------------------
-- Safe UUID parse (matches analytics_dashboard_trade_in_scope style)
-- ---------------------------------------------------------------------------

create or replace function public.analytics_dashboard_safe_account_uuid(p_raw text)
returns uuid
language sql
immutable
parallel safe
set search_path = public
as $$
  select case
    when nullif(trim(coalesce(p_raw, '')), '') ~* '^[0-9a-f-]{36}$'
      then nullif(trim(p_raw), '')::uuid
    else null
  end;
$$;

comment on function public.analytics_dashboard_safe_account_uuid(text) is
  'Parse account UUID from text; returns NULL when blank or not UUID-shaped (no cast errors).';

-- ---------------------------------------------------------------------------
-- Combined aggregate eligibility (p_account_id IS NULL scopes only)
-- ---------------------------------------------------------------------------

create or replace function public.analytics_dashboard_trade_in_combined_aggregate(
  p_trade public.trades
)
returns boolean
language sql
stable
set search_path = public
as $$
  with acct as (
    select public.analytics_dashboard_safe_account_uuid(
      coalesce(p_trade.account_id::text, '')
    ) as id
  )
  select
    case
      when (select id from acct) is null then true
      else coalesce(
        (
          select coalesce(a.show_in_account_dropdowns, true)
          from public.accounts a
          where a.id = (select id from acct)
            and a.user_id = p_trade.user_id
        ),
        true
      )
    end;
$$;

comment on function public.analytics_dashboard_trade_in_combined_aggregate(public.trades) is
  'Whether a trade counts toward All Accounts dashboard aggregates (show_in_account_dropdowns).';

create or replace function public.analytics_dashboard_trade_in_scope(
  p_trade public.trades,
  p_account_id uuid default null
)
returns boolean
language sql
stable
set search_path = public
as $$
  select
    p_trade.user_id is not null
    and lower(trim(coalesce(p_trade.mode, ''))) is distinct from 'backtest'
    and lower(trim(coalesce(p_trade.account_type, ''))) is distinct from 'backtest'
    and (
      p_account_id is not null
      or public.analytics_dashboard_trade_in_combined_aggregate(p_trade)
    )
    and (
      p_account_id is null
      or (
        public.analytics_dashboard_safe_account_uuid(
          coalesce(p_trade.account_id::text, '')
        ) is not distinct from p_account_id
      )
    );
$$;

-- ---------------------------------------------------------------------------
-- trade_daily_stats aggregate: exclude hidden accounts when p_account_id IS NULL
-- (body aligned with 20260924120000_analytics_dashboard_v3_bootstrap.sql)
-- ---------------------------------------------------------------------------

create or replace function public.analytics_dashboard_metrics_from_daily(
  p_user_id uuid,
  p_start date,
  p_end date,
  p_account_id uuid default null
)
returns jsonb
language sql
stable
set search_path = public
as $$
  with rows as (
    select s.*
    from public.trade_daily_stats s
    left join public.accounts a
      on a.id = s.account_id
     and a.user_id = p_user_id
    where s.user_id = p_user_id
      and s.calendar_day between p_start and p_end
      and s.mode_effective is distinct from 'backtest'
      and (
        (
          p_account_id is not null
          and s.account_id is not distinct from p_account_id
        )
        or (
          p_account_id is null
          and (
            s.account_id is null
            or coalesce(a.show_in_account_dropdowns, true)
          )
        )
      )
  )
  select public.analytics_dashboard_compose_metrics(
    coalesce(sum(r.trade_count), 0)::integer,
    coalesce(sum(r.win_count), 0)::integer,
    coalesce(sum(r.loss_count), 0)::integer,
    coalesce(sum(r.breakeven_count), 0)::integer,
    coalesce(sum(r.net_pnl), 0),
    coalesce(sum(r.gross_profit), 0),
    coalesce(sum(r.gross_loss), 0),
    coalesce(sum(r.long_count), 0)::integer,
    coalesce(sum(r.long_pnl), 0),
    coalesce(sum(r.short_count), 0)::integer,
    coalesce(sum(r.short_pnl), 0),
    coalesce(sum(r.sum_rr), 0),
    coalesce(sum(r.rr_count), 0)::integer,
    coalesce(sum(r.sum_hold_seconds), 0)::bigint,
    coalesce(sum(r.hold_count), 0)::integer,
    max(r.largest_win),
    min(r.largest_loss)
  )
  from rows r;
$$;

-- ---------------------------------------------------------------------------
-- Invalidate dashboard V3 revision when dropdown/analytics visibility changes
-- Uses existing analytics_bump_user_revision(uuid) from trade_daily_stats foundation.
-- ---------------------------------------------------------------------------

create or replace function public.accounts_bump_analytics_on_visibility_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.show_in_account_dropdowns is distinct from old.show_in_account_dropdowns
     and new.user_id is not null
  then
    perform public.analytics_bump_user_revision(new.user_id);
  end if;
  return new;
end;
$$;

drop trigger if exists accounts_bump_analytics_on_visibility_change on public.accounts;
create trigger accounts_bump_analytics_on_visibility_change
  after update of show_in_account_dropdowns on public.accounts
  for each row
  execute function public.accounts_bump_analytics_on_visibility_change();