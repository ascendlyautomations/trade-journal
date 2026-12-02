# Entitlement & Sample Preview Assessment

**Package:** CLOSURE-01 · **Surface:** `/prop-firm-expenses` (IMP-18B)  
**Date:** 2025-12-02

---

## Policy sources reviewed

- [08-product-decisions](./08-product-decisions.md) — Expense Tracker route = `/prop-firm-expenses` (no detailed tier matrix)
- `lib/useProGate.ts` — `proFeatureUnlocked`, `showProLocks`, `presentFeature`
- `lib/server/requireProEntitlement.ts` / `lib/subscription.ts` — server-side Pro checks (unchanged in IMP-18B)
- `PropFirmExpensesPageContent.tsx` — IMP-18B gate + preview wiring
- `lib/demoExpenseTrackerDataset.ts` — deterministic demo bundle (`DEMO_USER` sentinel)

**No subscription policy or billing contract changes were made in CLOSURE-01.**

---

## Entitlement matrix

| Scenario | Authorized policy (canonical) | Pre-IMP-18B web (typical) | IMP-18B web | Native iOS (expected TraxsPro) | Discrepancy? |
|----------|------------------------------|---------------------------|-------------|-------------------------------|--------------|
| **Active Pro** | Full tracker read/write | Full UI + server writes | Full workspace; no gate | Full feature | **No** (pending iOS RTV) |
| **Trial Pro** | Trial unlock per billing flags | Same as Pro when `access === "pro"` | Same when unlocked | Trial unlock | **Unverified** runtime |
| **Free + enforcement on** | Pro feature — upsell | Full UI until write rejected server-side | **Gate + optional sample preview**; auto `presentFeature("prop_firm")` on entry | Typically paywall before edit | **Yes — presentation change**; PO should confirm free users may no longer browse full recorded expenses without preview/subscribe |
| **Expired subscription** | No Pro unless grace | UI may still load rows; writes fail | Treated as **free** when `showProLocks` | Paywall | **PO approval** if historical read/export should remain for lapsed subs |
| **Canceled with paid period left** | Pro until period end | Pro until flags say otherwise | Follows `useProGate` access | Same | **No** (if flags aligned) |
| **Entitlement loading error** | Fail safe | Prior page behavior | Gate may flash; relies on profile load | — | **D — unverified** |
| **Sign-out / user switch** | No cross-user data | Standard auth redirect | Preview disables `useWithdrawalsHistory(user)` fetch when gated preview off | — | **Source OK**; RTV recommended |

### Historical expense read / CSV export (free or expired)

| Question | Finding |
|----------|---------|
| May free users **view** previously recorded expenses? | IMP-18B: **No full workspace** when `restrictsExpenseTracker && !previewSampleActive` — upsell surface; not a loaded Supabase list |
| May free users **export** CSV of real data? | Mutations/exports go through `presentFeature("prop_firm")` / `previewReadOnly`; **export of real rows blocked** in preview mode |
| Product decision required? | **Yes** if established policy allowed read-only access to own historical expenses without Pro |

---

## Sample preview isolation

| Requirement | Mechanism | Status |
|-------------|-----------|--------|
| Clearly identified as sample | UI branch `previewReadOnly`; demo labels in bundle | **Source OK** — RTV for copy/banners |
| Separate from user records | `buildDemoExpenseTrackerBundle()` in-memory only | **Pass** |
| Cannot persist to Supabase | `reload` short-circuit; saves call `presentFeature` or return in preview | **Pass (source)** |
| Cannot trigger expense/payout mutations | `previewReadOnly` guards on persist/delete/reserve | **Pass (source)** |
| Cannot create achievements | No achievement hooks in preview path | **Pass** |
| Cannot affect Dashboard / Prop Firm metrics | Demo data not written to caches used by other routes | **Pass (source)** |
| CSV not mistaken for user data | Preview should label export — **RTV** |
| After entitlement upgrade | `previewSampleOnly` false → live `reload` | **D — unverified** |
| Bypass server auth | Server still enforces on writes; preview does not weaken API | **Pass** |

### Preview data loading

When `previewSampleOnly`, `useWithdrawalsHistory(undefined)` — **does not request** user payout history (reduces unnecessary private fetches). Live expenses not loaded when gate without preview.

### State transitions (test gaps)

| Transition | Risk | Mitigation |
|------------|------|------------|
| Free gate → sample preview | User must opt into preview sample | Existing `applyPreviewSample` |
| Preview → entitled workspace | Requires subscription change + reload | **Add RTV** |
| Entitled → expired | Gate should reappear | **PO RTV** |
| Sign-out while in preview | Redirect login | Standard auth effect |

**Regression tests:** `lib/expenseTrackerPresentation.test.ts` covers demo bundle shape + V2 marker presence. **No new preview infrastructure added.**

---

## Recommendations (approval required before policy change)

1. PO confirms whether **read-only historical expense access** for free/expired users is intentionally removed by IMP-18B.
2. If policy requires read-only retention, implement in a **separate approved package** — not in CLOSURE-01.
3. Execute entitlement matrix RTV on **staging** after WP-000.