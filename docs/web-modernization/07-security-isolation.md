# Audit 07 — Security, Shared Backend Protection & Native iOS Isolation

**Date:** 2025-11-30  
**Status:** Complete (investigation-only)

| Companion | Purpose |
|-----------|---------|
| [07-protected-dependency-registry.md](./07-protected-dependency-registry.md) | RPC, BFF, DB registry |
| [07-implementation-guardrails.md](./07-implementation-guardrails.md) | Classes, CI proposals, gates |
| [07-ios-regression-checklist.md](./07-ios-regression-checklist.md) | Risk-based iOS tests |

---

## Executive summary

TradeTraxs Web Modernization can proceed **safely** on **Class D** presentation work and **Class C** web wiring **if** shared SQL, BFF handlers, RLS, and iOS-dependent routes remain untouched. The **highest-risk** shared surfaces are **broker BFF** (`/api/integrations/*`), **LiveKit** (`/api/livekit/*`), **billing/entitlement** (Stripe + Apple sync), and **RPC migrations** used by shipping iOS.

**Authorization is server-backed** for data access (RLS + SECURITY DEFINER RPC gateways **D** in migrations), but **many authenticated routes rely on client-side gates** (Audit 01) — sensitive reads still require valid JWT + policies (**SEC-001** **S**).

**Existing concerns (not introduced by modernization):** Client-only admin UI gating on `/admin/*` pages (**SEC-002** **P1** assumption); multi-tab cache after sign-out (**ST-008** from Audit 06); localStorage backend V2 flag override (**SEC-FLAG-002**); broker realtime receives all trade events (**ST-012** — perf/privacy boundary is filter, not subscription).

**Staging isolation** is **unverified** — preview deployments must not share production Supabase (**SEC-ENV-001** **M**).

**Central recommendation:** Adopt [07-implementation-guardrails.md](./07-implementation-guardrails.md) CI + seven gates before Audit 08 implementation roadmap.

---

## 1. Findings taxonomy

| Category | ID prefix |
|----------|-----------|
| Existing concern | **SEC-###** |
| Modernization risk | **MOD-###** |
| Shared blocker | **BLK-###** |
| Unverified | **U-###** |

### Severity

- **P0** Critical exposure / integrity  
- **P1** Significant authz/privacy/compatibility  
- **P2** Moderate  
- **P3** Hardening  

---

## 2. Authentication & session (§6)

| Mechanism | Source | Assessment |
|-----------|--------|------------|
| Supabase Auth (browser) | `UserProfileProvider`, `supabaseClient` | JWT in localStorage **S** |
| BFF auth | `getRouteUserAuth` Bearer + cookies | Validates with `getUser()` **S** |
| Edge | `proxy.ts` | Host redirect, security headers, native `/` → `/native` — **no route auth** **S** |
| Client gates | `OnboardingGateShell`, `SubscriptionGateShell`, `BannedAccountShell`, `marketingAccess.ts` | Presentation-only **SEC-001** |
| Capacitor | `tt_native` cookie, UA `TradeTraxsNative` | Same backend **S** |
| Sign-out | Clears caches (Audit 06) | Strong client cleanup **S** |
| Admin detection | `admin_users` + session bootstrap | UI gates; APIs use `getRouteUser` + 403 **S** sample routes |

| ID | Finding | Sev | Verify |
|----|---------|-----|--------|
| **SEC-001** | Authenticated app routes lack Next middleware auth; reliance on RLS + user not rendering without profile | P2 | **S** pattern; **M** direct URL to `/trades` without session |
| **SEC-002** | `/admin/*` pages may render shell before server admin check on APIs | P1 | **M** non-admin JWT |
| **SEC-003** | Open redirect risk limited — `proxy.ts` canonical host only **S** | P3 | **M** marketing links |
| **SEC-004** | Stale JWT client-side until refresh; server rejects revoked sessions **S** | P2 | Known Supabase model |
| **MOD-001** | Shell/nav changes could expose links to gated routes | P2 | Design review Audit 05 |

**OAuth / Stripe / Apple:** BFF routes Class **B** — no changes in modernization.

---

## 3. Database authorization & RLS (§7)

**Method:** Read migration history (`create policy` in 100+ files **S**). **Deployed** prod parity **M**.

| Domain | Representative migration | Enforcement |
|--------|---------------------------|---------------|
| Trades | `trades_secure_rls`, `trades_public_read` view | Owner vs public projection **S** |
| Messaging | `messaging_secure_rls` | Participant-scoped |
| Rooms | `room_messages_enable_rls`, moderator migrations | Membership + mod roles |
| Social | `posts_secure_rls`, `feed_rls_block_peers` | Blocks, privacy |
| Stories | `stories.sql`, private storage audit | Viewer RPCs |
| Storage | owned media delete, group avatars | Bucket policies |

| ID | Finding | Sev | Verify |
|----|---------|-----|--------|
| **SEC-010** | Public trade reads use view + column allowlists (`publicAccountPrivacy.ts` **S**) | — | Align with `trades_public_read` |
| **SEC-011** | New web RPC consumers may display extra fields still in JSON | P1 | **MOD** review per RPC |
| **SEC-012** | SECURITY DEFINER RPCs rely on `auth.uid()` gates — regression if recreated | P1 | Migration comments **D** |
| **U-010** | Full RLS diff vs production | — | Supabase advisors |

**BLK-001:** Any modernization needing **new columns exposed** without migration → blocked.

---

## 4. RPC security (§8)

Build on [03-rpc-inventory.md](./03-rpc-inventory.md). Highlights:

| RPC family | Auth | Notes |
|------------|------|-------|
| Session/dashboard bootstrap | `authenticated` grant | TraxPro enforcement in analytics SQL **D** |
| Trade owner reads | Invoker + RLS | |
| Feed/profile bootstrap | Definer subsets for linked trades **D** `feed_bootstrap_reel_trade_definer_fix` | |
| Story viewer | Viewer-scoped definer | |
| Admin bundles | Admin role checks in SQL **M** |

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-015** | Client-side stripping of fields is not authz | P1 teaching |
| **MOD-010** | Enabling dashboard V3 on web surfaces same fields iOS gets — OK if no SQL change | P2 |
| **MOD-011** | Trade Summary V2 on web must use same contracts as iOS — no alternate math | P1 |
| **BLK-002** | Changing RPC signatures used by iOS | P0 blocker |

**iOS client filter:** e.g. mappers drop fields — **SEC-015** applies if web shows more before SQL update.

---

## 5. Web API / BFF security (§9)

**~141** `app/api/**/route.ts` files **S**.

| Control | Status |
|---------|--------|
| User auth on mutating routes | Common pattern `getRouteUser` **S** |
| Service role | Server-only client in `getRouteUser.ts` **S** |
| Stripe webhook | Signature verification **S** |
| Cron | `CRON_SECRET` **S** |
| LiveKit webhook | **U-020** verify implementation **M** |
| Rate limiting | Not systematically grep'd — **U-021** **M** |
| CSRF | Bearer-heavy API; cookie routes exist — **U-022** **M** |

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-020** | Internal probe routes gated by env flags **S** `TRADOVATE_HISTORICAL_PROBE` | P2 |
| **SEC-021** | AI routes handle user content — prompt injection/abuse — existing server validation **M** |

---

## 6. Subscription & entitlements (§10)

| Source | Fields | Consumers |
|--------|--------|-----------|
| Stripe webhook | `profiles` subscription columns | Web gates, `isProActive` |
| Apple sync BFF | StoreKit → profile | iOS + shared profile |
| `isProActive`, `freePlanAccountSlots` | Client checks + server RPC gates | Trade create, analytics |

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-030** | Server TraxPro enforcement in analytics RPC **D** | P0 if bypassed — verify SQL |
| **MOD-030** | Web UI must not fake Pro — only display profile truth | P1 |
| **MOD-031** | Flag rollout must not skip server gates | P1 |
| **BLK-003** | Changing `is_pro` semantics or Stripe products | P0 |

---

## 7. Trading data privacy (§11)

| Control | Location |
|---------|----------|
| Column allowlists | `lib/publicAccountPrivacy.ts` |
| Public relation | `trades_public_read` |
| Owner reads | `rpc_v1_trade_owner_read`, `trades_owner_rows` |
| Profile account cards | `rpc_v1_profile_account_insights` definer |

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-040** | `appDataCache` holds owner-complete trades in memory — sign-out clears **S** | P2 |
| **MOD-040** | Analytics V3 must not log/export private journal fields to public UI | P1 |
| **MOD-041** | Cached profile after privacy toggle — session invalidation partial **SEC-026** **P1** **M** |

---

## 8. Social privacy & moderation (§12)

RLS migrations for blocks, follow requests, room bans, guest showcase lock **S**.

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-050** | Direct URL to `/post/[id]` redirect pattern — server still enforces **S** Audit 01 | P2 |
| **MOD-050** | Feed cache may show blocked user until refresh — RT + navigation **M** | P2 |
| **SEC-051** | Demo mode uses fixture user — `isDemoSupabaseBlocked` on RT **S** | P2 |

---

## 9. Broker isolation (§13)

| Component | Class |
|-----------|-------|
| BFF Tradovate/Rithmic routes | **B** |
| `lib/integrations/rithmic/rithmicConnectCapabilities.ts` | **B** — `RITHMIC_USER_CONNECT_ENABLED`, prod confirm flag **S** |
| iOS `DefaultBrokerIntegrationRepository` | Consumer |
| Web settings UI | **D/C** |

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-060** | Rithmic web UI gated separately from iOS — enabling web requires **env only** if APIs unchanged | P1 product |
| **BLK-004** | New broker credential storage pattern | P0 |
| **MOD-060** | Web broker UI must not call unpublished Rithmic prod without confirmation flags **S** | P1 |

---

## 10. LiveKit & streaming (§14)

| Contract | Notes |
|----------|-------|
| Room names | `lib/livekit/liveKitRoomName.ts` **B** |
| BFF token routes | iOS LiveKit clients **S** |
| `tradeRoomBroadcastStore.ts` | Web client state only **C** |
| Webhooks | Server session authority **B** |

| ID | Finding | Sev |
|----|---------|-----|
| **BLK-005** | Changing token grants or room name format | P0 |
| **MOD-070** | Web UI changes must not alter BFF payloads | P1 |
| **U-030** | Active iOS broadcast during web deploy | **M** soak test |

---

## 11. Storage & media (§15)

Buckets: avatars, reels, stories, voice, AI attachments, CSV, etc. **S** grep migrations + `storySignedMedia.ts`.

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-070** | Stories use signed URLs with TTL **S** | P2 |
| **MOD-071** | Performance caching of signed URLs must respect expiry | P2 |
| **BLK-006** | Storage policy changes | P0 |

---

## 12. Cache & Realtime security (§16)

From Audit 06:

| ID | Finding | Sev |
|----|---------|-----|
| **SEC-080** | Cache keys user-scoped in bootstrap caches **S** | — |
| **ST-008** / **SEC-081** | Multi-tab cross-user — no BroadcastChannel **P1** **M** |
| **ST-012** | Broker RT filter client-side — subscription still user-wide trades **P2** |
| **MOD-080** | Cached-first UI after block — stale content **P1** **M** |
| **SEC-082** | Do not persist trades/messages in localStorage without review | P1 policy |

---

## 13. Environment & secrets (§17)

| ID | Finding | Sev | Verify |
|----|---------|-----|--------|
| **SEC-ENV-001** | Preview vs prod Supabase not documented in repo | P1 | **M** Vercel env |
| **SEC-ENV-002** | `NEXT_PUBLIC_*` embed at build — flag rollback needs redeploy | P2 | **S** flags.ts |
| **SEC-FLAG-002** | localStorage backendV2 overrides | P2 | **S** |
| **SEC-ENV-003** | Service role only in server modules — **do not** import in client | P0 process |

**No secret values documented in this audit.**

---

## 14. Implementation bundle safety (§22)

| Bundle | Class | iOS risk | Approval |
|--------|-------|----------|----------|
| **UX-B1** tokens/CSS | D | Low | Gate 1–4 |
| **UX-B2** shell/nav | D | Low | MOD-001 |
| **UX-B3** dashboard UI | C | Med | SR-B2 + **F** dashboard |
| **SR-B2** journal invalidation | C | Med | **C** analytics |
| **SR-B4/B5** engagement/RT | C | Low | Web-only |
| **SR-B6** messaging | C | Med | **S** messaging |
| **SR-B7** rooms | C | High | **S** rooms if touch page RT |
| Audit 03 analytics flags | C | **High** | **F** iOS dashboard |
| Any `supabase/migrations` | A | **P0** | **BLK** + migration program |
| Broker/LiveKit/AI BFF | B | **P0** | Product + iOS |

**Blocked pending investigation:** Rithmic web parity (**SEC-060**), production RTV for admin URLs (**SEC-002**).

---

## 15. Approval gates

See [07-implementation-guardrails.md §3](./07-implementation-guardrails.md#3-approval-gates-audit-08).

---

## 16. Prioritized findings summary

| ID | Title | Type | Sev |
|----|-------|------|-----|
| SEC-001 | Client-side route gates; RLS is real boundary | Existing | P2 |
| SEC-002 | Admin UI client gate | Existing | P1 |
| SEC-011 | RPC field exposure on new consumers | MOD | P1 |
| SEC-030 | TraxPro server enforcement | Existing | P0 verify |
| SEC-040 | In-memory owner trade cache | Existing | P2 |
| SEC-081 | Multi-tab cache | Existing | P1 |
| SEC-ENV-001 | Staging isolation | U | P1 |
| BLK-002 | RPC contract changes | Blocker | P0 |
| BLK-005 | LiveKit contract changes | Blocker | P0 |
| MOD-011 | Trade Summary V2 parity | MOD | P1 |

---

## 17. Executive closing (audit brief)

1. **Safe without iOS impact:** Class **D** UI (Audit 05 bundles UX-B1, B2 presentation), docs, most **MobileWeb*** if no new data paths.

2. **Greatest shared risk:** Broker BFF, LiveKit BFF, Stripe/Apple billing, analytics RPC **definitions**, RLS/storage migrations.

3. **Existing security attention:** Client admin gate (**SEC-002**), staging env isolation (**SEC-ENV-001**), multi-tab cache (**SEC-081**), verify TraxPro SQL enforcement (**SEC-030**).

4. **Bundles needing extra verification:** UX-B3, SR-B2, Audit 03 analytics enablement, SR-B7 community/rooms.

5. **Automated safeguards before implementation:** Native-ios path CI fail, migration fail-closed, `npm run build`, contract tests, proposed diff scanner — [07-implementation-guardrails.md](./07-implementation-guardrails.md).

6. **Staging isolation:** **Not proven** from repository — **must confirm** Supabase URL per Vercel environment before implementation RTV (**SEC-ENV-001**).

7. **Product approval:** Any Class **B** edit; Rithmic web; production flag env changes; new persistence; publication changes.

8. **Audit 08 blockers:** Confirm staging/prod separation; resolve **SEC-002** test plan; align bundle order with **BLK** rules; iOS regression owner for Class B touches.

---

## 18. Verified vs unverified

| Verified (source) | Unverified |
|-------------------|------------|
| BFF auth helper | Production RLS == migrations |
| RLS migration corpus exists | LiveKit webhook crypto |
| iOS BFF path list | Rate limits |
| Stripe webhook signature | Admin URL direct access |
| Cron secret pattern | Preview env Supabase |
| Protection class paths | Full penetration test |