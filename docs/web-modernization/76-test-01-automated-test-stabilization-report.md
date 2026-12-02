# TEST-01 — Automated Test Stabilization Report

**Date:** 2025-12-01  
**Pair:** HYGIENE-01 · **Authorization:** PO post BUILD-01

---

## 1. Problem statement (BUILD-01)

`npm run test:lib-units` used:

```text
node --experimental-strip-types --test …
```

**Result:** 207 pass, **5 fail** with `ERR_MODULE_NOT_FOUND: Cannot find package '@/lib'`.

**Root cause class:** **Module resolution** — not application defects, not assertion failures.

---

## 2. Failing tests (before)

| Test file | Runner | Error |
|-----------|--------|-------|
| `lib/calendarTradeVisibility.test.ts` | node strip-types | `ERR_MODULE_NOT_FOUND` `@/lib` |
| `lib/featuredTradesWeekServer.test.ts` | same | same |
| `lib/mobileWebMessagesInbox.test.ts` | same | same |
| `lib/normalizeAIGeneratedText.test.ts` | same | same |
| `lib/scorecard/buildScorecard.test.ts` | same | same |

### Representative import chain

```
calendarTradeVisibility.test.ts
  → calendarTradeVisibility.ts
  → tradeAccountDisplay.ts
  → … (transitive production graph)
  → accountLifecycle.ts
  → import from "@/lib/createAccountForm"  ← unresolved under Node native ESM
```

`buildScorecard.test.ts` chain:

```
buildScorecard.ts → preferenceCompliance / trade mapping graph → modules using @/*
```

---

## 3. Configuration reviewed

| Mechanism | Resolves `@/*`? |
|-----------|-----------------|
| `tsconfig.json` `paths`: `@/*` → `./*` | **Bundler/tsc/Next only** |
| `node --experimental-strip-types` | **No** path mapping |
| `tsx --test` | **Yes** (tsconfig paths) |
| `tsx --test` (existing) | `test:tradovate-oauth`, `test:rithmic-*` |
| `node --import ./register-loader.mjs` | Worker pattern — not used for lib-units |

**Node:** v26.6.0

---

## 4. Correction applied (minimal)

**File:** `package.json`  
**Change:** `test:lib-units` runner `node --experimental-strip-types` → **`tsx --test`** (same file list).

**Not done:**

- Production import rewrites  
- Test skips / weakened assertions  
- New dependencies (`tsx` already in `dependencies`)  
- Repo-wide migration of all `node --test` scripts (out of scope)

---

## 5. Verification results (2025-12-01)

| Command | Pass | Fail | Skip | Notes |
|---------|------|------|------|-------|
| `npm run test:lib-units` | **241** | **0** | 0 | tsx reports more granular tests vs strip-types aggregate (212); **all green** |
| `npm run test:settings-nav` | **36** | **0** | 0 | includes WIP `settingsProfilePrivacyReconciliation.test.ts` |
| `npm run test:propfirm` | **48** | **0** | 0 | BUILD-01 `propFirmPortfolioAnalytics` |
| Feed regression (`tsx --test`) | **12** | **0** | 0 | discovery, suggested traders, live now, lifecycle readiness |
| Activity (`activityReadState.test.ts`) | **2** | **0** | 0 | |
| `npx tsc --noEmit` | — | **0 errors** | — | BUILD-01 held |
| `npm run build` | — | **Pass** | — | Full production build |

**No new assertion failures** after runner fix.

---

## 6. Five-failure classification

| Test | Resolution |
|------|------------|
| All 5 | **Test runner incompatibility** — fixed by TEST-01 |

---

## 7. CI / playbook follow-up

- Document: **lib tests that import production graphs with `@/` must use `tsx --test`** (or future shared loader).  
- Playbook Stage 4: prefer `npm run test:lib-units` after TEST-01 for pre-merge check.  
- Optional later: split `test:lib-units-alias` vs fast strip-types subset — **not required now**.

---

## 8. Protected dependencies

**Only** `package.json` script line changed. No prod/runtime change.

---

## 9. Stop condition

TEST-01 complete. Awaiting PO checkpoint commit.