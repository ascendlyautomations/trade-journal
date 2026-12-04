# Runtime Verification Authorization Matrix

**Package:** WP-000 / WP-000D / **WP-000D.2** · **Date:** 2025-12-03  
**Walkthrough source:** [86-integrated-po-runtime-walkthrough.md](./86-integrated-po-runtime-walkthrough.md)  

| Code | Meaning |
|------|---------|
| **RO-S** | Safe read-only on **verified isolated staging** |
| **RO-P** | Read-only on **production** (PO only; no mutations) |
| **SM-S** | Staging mutation after isolation + fixtures |
| **EXT** | External integration — separate approval |
| **iOS** | Native device vs staging/production BFF |
| **BLK-ISO** | Blocked — isolation unknown |
| **BLK-ENV** | Blocked — missing staging env |
| **BLK-FEAT** | Blocked — missing functionality |

---

## Preview (`web-modernization`) authorization — WP-000D

| State | Authorization |
|-------|----------------|
| **Branch env + guards (code on `web-modernization`, not deployed)** | **RO-S** after protected preview deploy + dashboard gates; **BLK-ENV** authenticated flows until fixtures (`92`) |
| **Authenticated journal/social SM** | **BLK-ENV** until synthetic users approved |
| **Current production preview URL (last deploy)** | **BLK-ISO** if deployment predates branch env — redeploy required |

**Database baseline:** staging schema verified (`96`, 2025-12-03). **Hosting baseline:** Vercel branch env + neutralization **applied**; deployment protection + Supabase Auth/SMTP/webhooks **manual** (`91`).

---

## Authorization matrix (Pass 1 workflows)

| # | Workflow | WP-000D (preview not rewired) | After Vercel branch env + deployment protection |
|---|----------|-------------------------------|------------------------------------------------|
| 1 | Auth & onboarding | **BLK-ISO** | **BLK-ENV** (no public signup until fixtures) |
| 2 | Dashboard & accounts | **BLK-ISO** | **RO-S** then **SM-S** with fixtures |
| 3–16 | Journal / social / rooms | **BLK-ISO** | **RO-S** / **SM-S** per workflow |
| 17 | Subscription & entitlement | **BLK-ISO** + **EXT** | **EXT** blocked (Stripe disabled on staging preview) |
| 8 | AI Analyst | **BLK-ISO** + **EXT** | **EXT** — OpenAI disabled via integration flag |
| 12 | Trade Rooms / voice / broadcast | **BLK-ISO** + **EXT** | **EXT** — LiveKit omitted |
| 15 | Settings & brokers | **BLK-ISO** + **EXT** | **EXT** — broker env omitted |
| 18 | Navigation & appearances | **RO-P** public shell only | **RO-S** on isolated DB |
| — | MF-001 numeric parity | **BLK-ENV** | **SM-S** + **iOS** staging BFF (separate build) |

---

## What can proceed now (WP-000D)

| Activity | Allowed? |
|----------|----------|
| Local `npm run build` with staging guard env | **Yes** (2025-12-03) |
| `npm run test:wp000d-isolation` | **Yes** (16 PASS) |
| Unauthenticated marketing on **last** preview deploy | **Assume BLK-ISO** until redeploy with branch env |
| Authenticated preview login | **No** (fixtures) |
| Production deploy / env change | **No** |
| Preview deploy | **No** — procedure in `91`; pending PO + dashboard gates |

---

## Approvals required before integrated RTV

1. Operator completes Vercel branch env + Supabase dashboard gates (`91`, `SIDE_EFFECT_GATES.md`).
2. PO approves preview **deploy** (procedure in `91`).
3. Fixture plan `92` + synthetic users.
4. Stripe test mode only if billing RTV explicitly authorized.
5. Formal Pass 1 sign-off separate from WP-000D.

**Blanket approval:** **Not granted.**