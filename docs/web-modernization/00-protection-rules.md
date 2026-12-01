# TradeTraxs Web Modernization — Protection Rules

**Audit:** 01 — Application Inventory & Architecture  
**Date:** 2025-11-30  
**Status:** Active for all modernization work

These rules apply to every phase of the web modernization program unless explicitly superseded by a signed-off exception document in this folder.

---

## Authoritative reference

| Surface | Role |
|---------|------|
| **Native iOS V1.1** (`native-ios/` — **inspect only, never modify**) | **Web V2 product authority:** feature availability, information hierarchy, workflows, metrics, and behavior semantics; also authoritative for data loading, RPC usage, realtime ownership |
| **Supabase** (`supabase/migrations/`, RPCs, RLS) | Shared production backend — must remain compatible with the **submitted / live iOS app** |
| **Next.js Web V1** (`app/`, `lib/`) | **Engineering reference** for routes, hooks, and integrations — **not** a visual or IA constraint; Web V2 is a full UX redesign ([10-web-v2-product-direction](./10-web-v2-product-direction.md)) |

Program direction: **do not preserve legacy web presentation because it exists.** Protect backend, security, and user data; redesign presentation freely within Class D guardrails.

---

## Hard prohibitions (never violate)

1. **Do not modify native iOS.** No edits under `native-ios/` for any reason during web modernization.
2. **Do not change shared backend contracts** without a dedicated, reviewed migration program that includes iOS parity validation:
   - Existing RPCs and SQL functions (`rpc_v1_*`, `rpc_v2_*`, analytics V2/V3 contracts)
   - Database migrations, RLS policies, triggers, and verification SQL under `supabase/`
   - Production data
3. **Do not implement fixes or refactors in application code** during **audit-only** phases (inventory, parity audit, performance audit, UI audit). Audits produce documentation under `docs/web-modernization/` only.
4. **Do not run database migrations** against production (or apply new migrations locally as part of audit work) unless a later phase explicitly authorizes it with iOS sign-off.
5. **Do not treat the public marketing homepage** (`app/(marketing)/page.tsx` and related landing sections) as a redesign priority unless scope is explicitly expanded.

---

## Documentation scope

| Allowed | Not allowed (in audit phases) |
|---------|-------------------------------|
| New/updated files under `docs/web-modernization/` | Changes to `app/`, `lib/`, `supabase/`, `services/`, etc. |
| Read-only inspection of code, types, and docs | “Quick fixes” discovered during audit |
| Benchmarks/scripts only when a later phase authorizes them | Committing application code changes without user request |

---

## Backend dependencies to protect (high level)

Anything consumed by **both** web and iOS is **frozen** during parity work unless coordinated:

| Layer | Locations | Notes |
|-------|-----------|-------|
| RPC bootstrap catalog | `lib/backendV2/versioning.ts`, `native-ios/.../BackendV2Versioning.swift`, `lib/database.types.ts` | Screen bootstraps must stay contract-compatible |
| Analytics contracts | `docs/analytics/*`, `docs/trade/TRADE_SUMMARY_V2_CONTRACT.md` | Dashboard V3, calendar V2, profile analytics V2 |
| Feed / engagement | `rpc_v1_feed_bootstrap`, feed ranking verification SQL | iOS Feed is latency-sensitive |
| Messaging | `rpc_v2_messaging_bootstrap`, thread bootstrap, DM realtime topics | Shared inbox semantics |
| Trade rooms | Room bootstrap, LiveKit BFF (`app/api/livekit/*`) | iOS has deep LiveKit integration |
| Broker import | Tradovate/Rithmic routes + worker | Web administers OAuth; worker is shared infra |
| Billing / entitlements | Stripe + Apple subscription sync, `profiles` entitlement fields | iOS StoreKit vs web Stripe — same entitlement rows |
| Product analytics | `rpc_v1_product_events_ingest` | Cross-platform observability |

**BFF (Next.js API routes):** Used by iOS for Stripe, push, AI, admin aggregates, LiveKit tokens, and some broker operations. Treat `app/api/**` as a **shared contract** with iOS HTTP clients unless documented as web-only.

---

## Feature flags (Backend V2)

Web defaults (**verified** in `lib/backendV2/flags.ts`):

- `backendV2.feed` — **ON** by default  
- `backendV2.messages` — **ON** by default  
- All other `backendV2.*` flags — **OFF** by default  

Modernization must not flip flags in production or change RPC payloads without iOS dual-run validation. Rollback is flag OFF, not schema deletion.

---

## Architectural principles (guidance)

**Data Efficiency Roadmap:** No file with that exact title was found in the repository (verified via search). Use these **in-repo equivalents** as guiding principles:

| Source | Principles to follow |
|--------|------------------------|
| [`docs/backend-v2/README.md`](../backend-v2/README.md) | One bootstrap per screen; feature flags; dual REST/RPC adapters; contract tests |
| [`docs/backend-v2/ARCHITECTURE.md`](../backend-v2/ARCHITECTURE.md) | Realtime patches caches; stable JSON contracts; telemetry for cutovers |
| [`native-ios/ARCHITECTURE.md`](../../native-ios/ARCHITECTURE.md) | Stale-while-revalidate; disk-first paint; single RealtimeHub; repository boundaries |

---

## Investigation vs implementation phases

| Phase type | Deliverable | Code changes |
|------------|-------------|--------------|
| **Audit** (e.g. Audit 01) | Markdown in `docs/web-modernization/` | None |
| **Parity / performance / UI audit** (future) | Markdown + checklists | None unless user explicitly requests |
| **Implementation** (future) | PRs with tests | Allowed per scoped plan |

Mark **verified** vs **assumption** in audit docs. Follow-up audits (parity, performance, UI) are out of scope for Audit 01.

---

## Contacts & escalation

When an audit finding requires a backend or iOS change:

1. Document the finding in `docs/web-modernization/` with file paths and RPC names.  
2. Do **not** implement the change in the same audit pass.  
3. Require explicit iOS + backend review before any shared contract change.