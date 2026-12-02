# Proposed CHECKPOINT-02 Manifest

**Package:** CHECKPOINT-02 · **Status:** **Executed** — see [89-checkpoint-02](./89-checkpoint-02-web-modernization-report.md)  
**Base:** `ca91778e` (CHECKPOINT-01) · **Result HEAD:** `7a8b1a9b`  
**Date:** 2025-12-02

---

## Intended outcome

Single clean implementation chain on `web-modernization` containing IMP-03C, IMP-18A, IMP-18B, CLOSURE-01 localized fix, regression tests, and documentation reconciliation — **without** native iOS marketing files unless PO explicitly expands scope.

---

## Recommended commit groups

| # | Scope | Suggested message | Paths (summary) |
|---|--------|-------------------|-----------------|
| 1 | **IMP-03C** | `feat(web): journal trade detail pass 1 v2 workspace` | `app/trade/[id]/`, `app/components/trade/detail/`, `app/components/mobile/trade/MobileWebTradeDetailSurface.tsx`, `lib/tradeDetailJournalPresentation.*` |
| 2 | **IMP-18A** | `feat(web): trading payouts v2 workspace and navigation` | `app/withdrawals/`, `app/components/withdrawals/*`, `lib/withdrawalsPresentation.test.ts`, nav title tweaks co-owned with 18B |
| 3 | **IMP-18B** | `feat(web): expense tracker v2 workspace and pro gate preview` | `app/prop-firm-expenses/`, `app/components/propFirmExpenses/*`, `lib/demoExpenseTrackerDataset.ts`, `lib/expenseTrackerPresentation.*` |
| 4 | **Shared nav** | `fix(web): reconcile desktop nav titles for payouts and expenses` | `lib/desktopAppNavConfig.ts`, `lib/desktopShellPageTitle.ts`, `lib/desktopAppNavConfig.test.ts` |
| 5 | **Tests** | `test(web): closure regression suites for trade detail payouts expenses` | `package.json` if `test:lib-units` paths added, presentation tests |
| 6 | **CLOSURE-01 fix** | May fold into (1) | `lib/tradeDetailJournalPresentation.test.ts` targeted R:R assertion |
| 7 | **IMP reports** | `docs(web): add imp 03c 18a 18b implementation reports` | `78-`, `79-`, `80-*.md` |
| 8 | **CLOSURE docs** | `docs(web): closure-01 pass 1 reconciliation and checkpoint manifest` | `81-88`, tracker updates |

**Alternative:** Squash 1–6 into one `feat(web): pass 1 closure trade detail payouts expense tracker` if PO prefers single reviewable SHA — trade-off: harder bisect.

---

## Files to exclude from web checkpoint

| Path pattern | Reason |
|--------------|--------|
| `native-ios/**/Marketing*` | Merge-scope iOS marketing — separate train |
| Any accidental `.env*` | Secrets |
| Unrelated WIP | None identified beyond closure scope |

---

## Protected files requiring explicit PO review if touched

- `supabase/**` — **not in this checkpoint**
- `database.types.ts` — **not in this checkpoint**
- Billing/server entitlement modules — **not in this checkpoint** (UI only in 18B)

---

## Pre-commit verification checklist

| Check | Required |
|-------|----------|
| `npx tsc --noEmit` | Yes |
| `npm run build` | Yes |
| `npm run test:lib-units` | Yes |
| `npm run test:settings-nav` | Yes |
| `npm run test:propfirm` | Yes |
| Targeted 03C/18A/18B tests | Yes |
| `git status` clean except intentional | Yes |

---

## Push

```bash
git push origin web-modernization
```

**Execute only after PO authorizes CHECKPOINT-02 commits.**