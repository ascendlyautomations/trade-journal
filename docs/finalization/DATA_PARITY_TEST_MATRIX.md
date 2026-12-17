# Data parity test matrix (Phase 3A)

| Suite | Command | Covers |
|-------|---------|--------|
| Analytics phase 1b | `npm run test:analytics-phase1b` | Calendar civil day, V3 eligibility, daily stats composition, trades list modes, journal scope, **legacy analytics completeness** |
| Parity fixtures v1 | `npm run test:parity-v1` | PAR-012 bundle: P&L, timezone, scale, null-P&L documentation |
| Billing entitlement | (in phase1b subset / separate) | Client pro resolution |
| i2-006 RPC parity | `lib/backendV2/versioning` contract tests | RPC name registry |
| Prop firm | `npm run test:propfirm` (optional) | `getPropfirmTradingDay` 18:00 semantics |
| Dashboard V3 | `dashboardAnalyticsV3Eligibility.test.ts` | V3 gating — not runtime RPC |

## PAR-012 case coverage

| Case id | Tags |
|---------|------|
| win-loss-breakeven | core P&L |
| null-pnl-semantics | PAR-004 pending SQL |
| malformed-pnl / malformed-points | import edges |
| multi-account / copy-trading | scope metadata |
| civil-vs-session-monday-evening | PAR-003 |
| large-trade-history | PAR-002 scale (150 rows) |

## Not run in Phase 3A (per restrictions)

- Xcode / Swift unit execution
- Hosted SQL golden compares
- `next build` / production web build
- Staging RPC probes