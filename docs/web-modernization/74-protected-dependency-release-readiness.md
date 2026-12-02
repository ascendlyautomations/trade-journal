# Protected Dependency & Release Readiness

**Audit date:** 2025-12-01 · **Branch:** `web-modernization` · **Baseline:** `f6ecada`

## Protected path diff summary (`f6ecada..HEAD`)

| Area | Changed | Assessment |
|------|---------|------------|
| `supabase/migrations` | **No** | Safe |
| RLS / storage SQL in repo | **No** on diff | Safe |
| `native-ios/` | **Yes** — marketing UI test only | **Review** — confirm intentional independent program |
| `app/api/*` integrations | Not in top stat tail | Spot-check before merge — livekit/tradovate unchanged in audit sample |
| Feature flags prod config | **Not modified** in diff | Safe |
| `lib/database.types.ts` | Verify at merge | Not in protected diff stat |

### Native iOS files added

- `native-ios/TradeTraxsUITests/MarketingDemoUITests.swift`  
- `TradeTraxsMarketing.xcscheme`  
- `TradeTraxsMarketing.xctestplan`  

**Action:** PO confirm merge scope; run [07-ios-regression-checklist](./07-ios-regression-checklist.md) if bundle ships with web release.

## Release readiness gates

| Gate | Status | Owner |
|------|--------|-------|
| `npm run build` | **PASS** (BUILD-01) | Eng |
| `tsc --noEmit` | **PASS** (BUILD-01) | Eng |
| Staging ≠ prod | **Unknown** MF-016 | Ops |
| Effective prod flags documented | **Open** RTV-01 | Eng/Ops |
| Analytics parity RTV-05/06 | **Not run** | QA/PO |
| Authenticated browser RTV | **Not run** | PO |
| iOS smoke on shared contracts | **Not run** | iOS |
| Legal/compliance pages linked | IMP-16H source ✓ | PO RTV |

## Deployment blockers (ordered)

1. BUILD-01 TypeScript  
2. SEC-ENV-001  
3. PO Pass 1 integrated RTV  
4. Decision on IMP-03C / withdrawals scope  
5. Clean release SHA (no uncommitted WIP)  

## Safe to merge to staging (web-only)?

**Not recommended** until BUILD-01 — Vercel production build will fail same as local.

## Secrets

No credentials logged in audit. Do not commit `.env.local`.