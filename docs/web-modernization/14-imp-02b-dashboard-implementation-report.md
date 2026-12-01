# IMP-02B — Dashboard implementation report

**Date:** 2025-11-30  
**Branch:** `web-modernization`  
**Release-ready:** No (analytics parity RTV + browser verification pending)

## Layout summary

**Concept 1 — Executive Cockpit** on `md+` via `data-tt-dashboard-v2`:

1. Compact V2 filter bar  
2. Quick actions (unchanged)  
3. Hero + primary metrics (`DashboardV2HeroPerformance`)  
4. Prop firm (conditional)  
5. Scorecard | Trading rules compliance (grid)  
6. Chart mosaic + symbol analytics (`DashboardV2ChartsMosaic`)  
7. Psychology guardrails  
8. Insights + psychology insights slot  
9. Deeper analytics / recent trades (`DashboardDesktopLower`, V2 shell)

**Mobile:** Existing one-scroll `DashboardMobileProTabs` + rules block + guardrails slot before insights.

## New iOS-parity on web

- Trading rules compliance on dashboard (`DashboardV2TradingRulesSection`)  
- Psychology guardrails (`useDashboardPsychologyGuardrails`, `psychologyGuardrailEngine`)

## Key paths

| Path | Role |
|------|------|
| `app/components/dashboard/v2/*` | V2 presentation |
| `app/(app)/dashboard/page.tsx` | Orchestration |
| `lib/psychology/psychologyGuardrailEngine.ts` | Guardrail notices |
| `docs/web-modernization/13-dashboard-analytics-parity-checklist.md` | Parity gate |

## Build

`npm run build` — **passed** (2025-11-30).

## Browser verification

**Not run** in agent session — manual PO checklist: appearances, sidebar, filters, Pro/free, empty states.

## Protection

No `native-ios/`, Supabase, RPC, or flag changes.