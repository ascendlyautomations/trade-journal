# Remaining Protected Dependency Assessment

**Package:** CLOSURE-01 · **Baseline:** `f6ecada` program commit · **Compared to:** `ca91778e` + IMP-03C/18A/18B WIP  
**Registry:** [07-protected-dependency-registry](./07-protected-dependency-registry.md)  
**Date:** 2025-12-02

---

## IMP-03C / IMP-18A / IMP-18B delta (WIP)

| Dependency | WIP change | Classification |
|------------|------------|----------------|
| Supabase migrations | **None** | No source changes |
| RLS / storage policies | **None** | No source changes |
| RPC definitions / grants | **None** | No source changes |
| Shared API contracts (BFF) | **None** in these packages | Unverified unrelated branch delta |
| Authentication | **None** | No contract change |
| Billing / Stripe | **None** | Entitlement **UI** only (IMP-18B) |
| Broker integrations | **None** | — |
| LiveKit / OBS | **None** | — |
| Production env / feature flags | **None** | — |
| Global appearance palettes | **Presentation** | V2 canvas CSS — backward compatible tokens |
| Native iOS source | **No new** in 03C/18A/18B WIP | See branch history below |

---

## Branch-level protected items (still outstanding)

| Item | Status | Action |
|------|--------|--------|
| Native iOS marketing UITest / scheme / xctestplan | Present in `web-modernization` since pre-checkpoint | **Exclude from web CHECKPOINT-02**; iOS regression checklist separate |
| Supabase files on branch vs `main` | Historical migrations exist on long-lived branch | **Not introduced** by closure trio; no new migrations in WIP |
| `database.types.ts` | Unchanged in WIP | — |
| Feature flag activation (analytics RPC) | **Not activated** | Pass 3 |

---

## Compatibility claims (honest scope)

| Claim | Allowed? |
|-------|----------|
| “Native iOS safe because iOS files unchanged in 03C/18A/18B WIP” | **No** — branch still carries iOS marketing artifacts |
| “Server contracts unchanged for payouts/expenses” | **Yes (source)** — same loaders/mutations |
| “Billing contract unchanged” | **Yes** — UI gating only; server enforcement retained |
| “Production ready” | **No** — RTV + staging isolation |

---

## iOS regression note

Preserve FINDING from CHECKPOINT-01: marketing automation is **merge-scope noise** for web release train until PO routes iOS follow-up.

---

## Release blocker summary

| Blocker | Owner |
|---------|-------|
| WP-000 staging isolation | Ops / PO |
| MF-001 numeric RTV | PO + engineering |
| Native iOS merge-scope decision | PO |
| Formal Pass 1 sign-off | PO |