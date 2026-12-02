# BUILD-01 — Production Build Stabilization

**Date:** 2025-12-01  
**Authorization:** PO Pass 1 closure package (BUILD-01 only)  
**Scope:** Web-only TypeScript fixes — no protected dependencies  

---

## Executive summary

All **six** pre-audit TypeScript errors are **resolved**.  
`npx tsc --noEmit` — **pass**.  
`npm run build` — **pass** (full Next.js production build including TS phase).

No `any`, `@ts-ignore`, disabled validation, or weakened tests.

---

## Original error inventory

| # | File:line | Compiler message (summary) | Feature area | Modernization? | Fix |
|---|-----------|------------------------------|--------------|----------------|-----|
| 1 | `ImportPageContent.tsx:260` | `csvAccount` `account_number` / `mode` mismatch | IMP-12E Import | Yes | Normalize `?? null` / `?? ""` on mapped fields |
| 2 | `PsychologyCoachChat.tsx:274` | `phase === "loading"` unreachable under `showsStarters` | IMP-05B Coach | Yes | `disabled={false}` when `showsStarters` (implies `phase !== "loading"`) |
| 3 | `ScorecardRulesScopeToolbar.tsx:55` | `readonly []` not assignable to `TradeAccountOption[]` | IMP-04 Scorecard | Yes | `scorecardScopeAccountPickerProps`: `[] as TradeAccountOption[]` |
| 4 | `settings/page.tsx:1239` | `UseImageCropUploadResult` vs `AvatarCropApi` nullability | IMP-16 Settings | Yes | Align `AvatarCropApi` to `File \| undefined` |
| 5 | `settings/page.tsx:1343` | `billingLabel` `string \| null` vs `string` | IMP-16G Billing | Yes | `SettingsMembershipWorkspace.billingLabel: string \| null` |
| 6 | `propFirmPortfolioAnalytics.ts:49` | `number` compared to `""` | IMP-07A Prop firm | Yes | Remove invalid string check (`payout_amount` is `number \| null`) |

---

## Root cause notes

1. **Import** — `TradeAccountOption` allows optional `account_number` and nullable `mode`; `ImportWorkflowColumn` expects strict `string \| null` / `string`. Mapping object needed explicit normalization.  
2. **Psychology** — `showsStarters = messages.length === 0 && phase !== "loading"`; TypeScript does not narrow `phase` inside nested JSX; comparison to `"loading"` was flagged as impossible. Semantic fix: starters cannot show while loading.  
3. **Scorecard** — Filter-mode picker passes empty `accounts`; `as const` inferred `readonly []`.  
4. **Settings avatar** — Hook uses `File \| undefined`; editor type incorrectly required `null`.  
5. **Billing label** — `billingProviderLabel()` returns `null` for unknown provider (tested in `billingEntitlement.test.ts`).  
6. **Prop firm ROI** — Legacy guard for string amounts after types moved to numeric.

---

## Regression tests

| Suite | Result |
|-------|--------|
| `npm run test:settings-nav` | **36/36 pass** |
| `npm run test:propfirm` | **pass** (post fix #6) |
| `npm run test:lib-units` | **207/212 pass** — see below |

**Per-error tests:** Existing coverage — `billingEntitlement.test.ts` (label null); scorecard scope tests via settings-nav; import has IMP-12E tests (not re-run full import suite in BUILD-01).

---

## Full production build

```
npm run build → ✓ Compiled successfully; TypeScript phase passed; static generation complete.
```

(Run 2025-12-01, branch `web-modernization`, includes uncommitted WIP in tree.)

---

## Files touched (BUILD-01 only)

- `app/components/import/ImportPageContent.tsx`  
- `app/components/psychology/PsychologyCoachChat.tsx`  
- `lib/scorecard/scorecardScopeAccountPickerProps.ts`  
- `app/components/settings/SettingsProfileEditor.tsx`  
- `app/components/settings/SettingsMembershipWorkspace.tsx`  
- `lib/propFirmPortfolioAnalytics.ts`  

**Overlap with uncommitted WIP:** None of the above files were in the dirty list except unrelated `app/settings/page.tsx` (unchanged by BUILD-01 — fixes were in child components / types).

---

## `test:lib-units` failures (5)

| Test | Cause class | Detail |
|------|-------------|--------|
| `calendarTradeVisibility.test.ts` | **Runner / module resolution** | Transitive import → `lib/accountLifecycle.ts` uses `@/lib/*`; Node `--experimental-strip-types` does not resolve TS path aliases |
| `featuredTradesWeekServer.test.ts` | Same | Imports chain with `@/` |
| `mobileWebMessagesInbox.test.ts` | Same | |
| `normalizeAIGeneratedText.test.ts` | Same | |
| `buildScorecard.test.ts` | Same | |

**Not assertion failures or application regressions.** Failure mode: `ERR_MODULE_NOT_FOUND` for package `@/lib`. **207** other tests in the same script pass.  

**BUILD-01 action:** No test script change (out of scope; requires PO-approved test harness work). Recommend future **TEST-01**: tsconfig paths loader for `test:lib-units` or isolate `accountLifecycle` imports in test graph.

---

## Next authorized work (not started)

IMP-03C, IMP-18A, IMP-18B — scope docs only; await PO review.