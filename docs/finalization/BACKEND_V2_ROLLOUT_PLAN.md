# Backend V2 — incremental staging activation checklist

**Phase 3A:** planning only — **no flag or env activation.** Coordinate execution with Agent 1 after Phase 2B security validation.

Reference ladder: `supabase/staging/phase3-backend-v2-flags.env.example`

## Per-flag checklist

### `session`

| Item | Detail |
|------|--------|
| Readiness | Repository + RPC **S**; web default OFF |
| RPCs | `rpc_v1_session_bootstrap` |
| Migrations | Session bootstrap forward migrations applied on staging |
| Security | Agent 1 RECON for `security definer` / grants |
| Fallback | Profile SELECT + REST badges |
| Tests | `lib/backendV2/*session*` unit contracts |
| Probes | Signed-in home: session payload matches badge counts |
| Accept | No auth errors; dual-run telemetry clean if enabled |
| Rollback | Env `NEXT_PUBLIC_BACKEND_V2_SESSION=0` + redeploy |

### `dashboard` (bootstrap, not V3)

| Item | Detail |
|------|--------|
| Readiness | **S** — `dashboardBootstrapRepository` |
| RPCs | `rpc_v1_dashboard_bootstrap` |
| Prerequisites | Owner trade reads secured |
| Fallback | Trade cache window (`INITIAL_TRADES_LIMIT`) |
| Tests | Dashboard bootstrap phase tests |
| Probes | `history_complete` meta for 500+ trade accounts |
| Accept | Bootstrap meta honest about partial windows |
| Rollback | Flag OFF → legacy cache path |

### `dashboardAnalyticsV3`

| Item | Detail |
|------|--------|
| Readiness | Web loaders **S**; default OFF |
| RPCs | `rpc_v1_analytics_dashboard_bootstrap_v3`, charts V3, daily range |
| Prerequisites | Analytics migrations + RLS; **Agent 1** security sign-off |
| Fallback | Legacy client aggregation (with PAR-002 guard) |
| Tests | `dashboardAnalyticsV3Eligibility`, mapper unit tests |
| Probes | All-time KPIs match SQL for fixture owner |
| Accept | V3 active skips partial-cache all-time metrics |
| Rollback | Flag OFF |

### `calendarAnalyticsV2`

| Item | Detail |
|------|--------|
| Readiness | **S** — calendar V2 repos |
| RPCs | Calendar bootstrap, daily range, `rpc_v1_analytics_calendar_day_trades` |
| Prerequisites | `trade_daily_stats` freshness |
| Fallback | Legacy `calendarTradeAggregation` (18:00 keys) |
| Tests | `analyticsCalendarDay.test.ts`, calendar V2 contracts |
| Probes | Month grid uses civil `analytics_calendar_day` when ON |
| Accept | Documented intentional diff vs legacy calendar when OFF |
| Rollback | Flag OFF |

### `dashboard` bootstrap + trades list

| Item | Detail |
|------|--------|
| `tradesList` | Paginated `trades_list_bootstrap_v2`; avoids `fullHistory` on list |
| Tests | `tradesListV2Eligibility`, `tradesPageLoadingState` |
| Rollback | Flag OFF → owner-rows pagination |

### `tradeJournalSummaryV2` (follow-up)

| Item | Detail |
|------|--------|
| Note | iOS Release ships ON; **defer** web staging until journal summary RTV |
| RPCs | Trade summary v2 contracts |

## Global staging prerequisites

1. Phase 2B security reconciliation merged / verified on staging.
2. WP-000E (or parity-v1) fixture owner available for RPC golden smoke.
3. PAR-003 / PAR-004 product decisions recorded before enabling Calendar V2 + V3 for external testers.
4. Ops matrix aligned: [91-environment](./../web-modernization/91-environment-and-integration-verification-matrix.md).

## Rollback (all flags)

1. Remove ladder vars from Vercel preview / local `.env.local`.
2. Redeploy web (static env inlined at build).
3. iOS: not affected by web staging ladder.
4. Verify legacy paths: feed/messages remain ON by default.