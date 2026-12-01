# IMP-07A.1 — Prop Firm Initial Hydration & Bootstrap Failure

**Status:** Implemented — verification pending (PO review)  
**Date:** 2025-12-01  
**Type:** Pass 1 functionality blocker fix (web-only)

---

## Confirmed root cause

1. **Effective flag ON at runtime** — `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM=1` is set in `vercel-backend-v2.env` (and typically `.env.local` for internal testers). IMP-07A report described **default** OFF; it did not claim env could not be ON locally.

2. **RPC invoked** — With flag ON, `loadPropFirmBootstrapForUser` → `rpc_v1_prop_firm_bootstrap` via `BackendV2RpcClient` (`propFirmBootstrapRepository.ts:246`).

3. **RPC fails at execution** — PostgREST returns `permission denied for table trades` (invoker reads inside the function body). This is an **in-RPC execution failure**, not a missing-function (`PGRST202` / `42883 does not exist`) case.

4. **Fallback not taken** — `isPropFirmRpcUnavailable` was **false** for permission errors. The page logged `[prop-firm-v2] bootstrap failed`, set `accountsLoadError`, and in `finally` set `accountsLoaded=true` with **empty** `accounts` / `trades`. Legacy loaders were **skipped** (`propFirmV2Active` stayed true).

5. **Why Try Again / refresh seemed to work**
   - **Try Again** calls `loadAccounts()`, which runs the **legacy Supabase accounts query** even when V2 is active (when bootstrap cache is empty) — accounts appear, but trades/payouts could remain empty until full legacy path runs.
   - **Refresh** after a successful fallback attempt in the same session benefits from **`sessionStorage` force-legacy** (added in this fix) or repeated partial `loadAccounts`.

Not the sole cause: misclassified error prevented automatic legacy hydration; `finally` marked the page “loaded” while data was empty.

---

## Feature flag findings

| Source | `propFirm` |
|--------|------------|
| Code default (`flags.ts`) | OFF |
| `vercel-backend-v2.env` | `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM=1` |
| localStorage `backendV2.propFirm` | Per-tester override |
| Repository when flag OFF | Throws `flag_off`; **not called** |

No flag values changed in this IMP.

---

## Backend permission (read-only; separate approval)

- **RPC:** `public.rpc_v1_prop_firm_bootstrap`
- **Symptom:** Authenticated call fails with `permission denied for table trades`
- **Likely cause:** SECURITY INVOKER (per Phase H1 audit) + missing/incorrect `GRANT` on `trades` for the invoking role, or RLS interaction inside the function body
- **Native:** iOS can enable `BACKEND_V2_PROP_FIRM` in scheme — same contract; verify env-specific grants
- **Remediation:** Supabase migration/grants — **not applied** in IMP-07A.1

---

## Web fix (files changed)

| File | Change |
|------|--------|
| `lib/backendV2/propFirmRpcCompat.ts` | Classify `permission denied` / `42501` as execution errors; add `isPropFirmLegacyFallbackError`, session force-legacy helpers |
| `lib/backendV2/propFirmRpcCompat.test.ts` | Regression test for permission-denied fallback |
| `app/(app)/analytics/propfirm/page.tsx` | Use legacy fallback classifier; session force-legacy; skip `accountsLoaded` in V2 `finally` when falling back; clear force-legacy on successful bootstrap |

---

## Verification

| Check | Result |
|-------|--------|
| `lib/backendV2/propFirmRpcCompat.test.ts` | **12 passed** |
| `npm run build` | **Not re-run** (unrelated `PsychologyCoachChat.tsx` TS error) |
| Authenticated first-navigation RTV | **Not run** (agent environment) |

**Expected PO retest:** First navigation with `PROP_FIRM=1` and permission failure → automatic legacy load, no Try Again; repeat navigation in session skips RPC via `forceLegacy`.

---

## Why prior tests missed it

- Classifier tests covered operator mismatch and missing RPC, **not** `permission denied`.
- Page wiring test only asserted `isPropFirmRpcUnavailable`, not execution-style failures.
- No integration test simulating bootstrap error → legacy loaders.

---

## Protected-path confirmation

No changes to Supabase, flags, native iOS, or auth. No commit/push/deploy.