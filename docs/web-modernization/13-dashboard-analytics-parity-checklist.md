# Dashboard analytics parity checklist (Web V2 vs iOS V1.1)

**Status:** Open — required before **release approval** (Pass 3). Dashboard **Pass 1 audit:** [19-imp-02g-dashboard-final-audit](./19-imp-02g-dashboard-final-audit.md).

| Area | Web V2 IMP-02B | iOS V1.1 | Notes |
|------|----------------|----------|-------|
| Data path | Client `useDashboardAnalytics` on cached trades | Dashboard V3 bootstrap when flags enabled | `dashboard` flag off on web (`lib/backendV2/flags.ts`) — unchanged in IMP-02B |
| Scoped filters | Existing page filter state | Same semantics (verify RTV) | Presentation only changed |
| KPI definitions | Hook output | `DashboardChartMetrics` / V3 applier | Side-by-side RTV per PO gate |
| Equity curve | `equityChartData` | GRDB + overlay RPC on iOS | Complex; verify account-value path |
| Trading rules compliance | `useTradingRulesCompliance` + panel | `TradingRulesComplianceSessionStore` | Same client builder; verify Pro gating |
| Psychology guardrails | `psychologyGuardrailEngine` + journal inputs | `PsychologyGuardrailEngine` | Parity intent; verify with live check-in + trades |
| Scorecard | `DashboardTradingScorecard` | Native section | Unchanged calculations |
| Weekday heatmap | `weekdayHeatmap` (`dashboardChartBuckets`) | `weekdayHeatmapBars` | **IMP-02F shipped — numeric RTV pending** |
| Hour timeline | `hourData` / `hasHourActivity` | `hourHeatmapBars` | **IMP-02F shipped — numeric RTV pending** |

**Verification protocol (PO):** Same user, account, copy scope, mode, date range → compare WR, PF, expectancy, avg target R:R, P&L, chart buckets on web vs iOS.

**Deferred:** Enabling web Dashboard V3 bootstrap — separate scoped IMP; no backend changes in IMP-02B.

**IMP-02G (2025-11-30):** PO confirmed weekday/hour data visible on web. Agent audit: aggregation semantics aligned with iOS intent in `dashboardChartBuckets.ts`; **numeric RTV still not performed**. Remaining drilldown gaps: mobile Pro hour (P1-DASH-001), other chart browse handlers (P1-DASH-002).