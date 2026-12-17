# Environment & Feature Flag Matrix

**No secret values.** Names and semantics only.  
**Do not change** production or staging env in Phase 2.

---

## Project identity

| Environment | Supabase project ref | Verified in Phase 2 |
|-------------|---------------------|---------------------|
| Production | `fobudrkniacatvilbofw` | Docs + MCP catalog (not queried for mutations) |
| Staging | `vasclfbyzwlhngbiwiaq` | `assertStagingSupabaseUrl()` + read-only psql |
| Local dev | User `.env.local` / `supabase/staging/.env.local` | Must match intended target via guards |

**Guards:** `load-staging-env.mjs` refuses `fobudrkniacatvilbofw` when loading staging env. `TRADETRAXS_STAGING_PROJECT_REF=vasclfbyzwlhngbiwiaq` in `supabase/staging/.env.local.example`.

---

## Matrix (web)

| Setting | Local dev | Staging (documented) | Vercel preview | Production (documented) |
|---------|-----------|-------------------|----------------|-------------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Staging or local stack | Staging ref | Usually staging per-branch | Production ref |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Matching anon key | Staging | Staging/prod per project link | Production |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Staging | CI/preview secret | Production secret |
| Release B: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA` | Off unless testing B1 | **1** when testing private uploads | Off unless explicit | **Off** |
| Release B: `TRADETRAXS_PRIVATE_DM_MEDIA` | Off unless server upload tests | Optional **1** | Off | **Off** |
| Release B: `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` | Off until P4-17 manual | **1** after manual P4-17 (not yet on staging DB) | Off | **Off** |
| `TRADETRAXS_STAGING_APP_LOCAL_URL` | `http://127.0.0.1:3001` for HTTP regressions | For sign BFF tests | N/A | N/A |
| Stripe / Apple / OpenAI keys | Staging/sandbox | Staging | Preview secrets | Production |
| Entitlement enforcement (DB) | Per connected DB | **On** (staging) | Per DB | **On** (documented) |

---

## Backend V2 flags (`lib/backendV2/flags.ts`)

**Resolution order:** test override → `localStorage` (`backendV2.<flag>`) → `NEXT_PUBLIC_BACKEND_V2_*` → default.

| Flag key | Env var(s) | Default | Typical staging | Typical production |
|----------|------------|---------|-----------------|-------------------|
| `feed` | `NEXT_PUBLIC_BACKEND_V2_FEED` | **ON** | ON | ON (unless env `0`) |
| `messages` | `NEXT_PUBLIC_BACKEND_V2_MESSAGES` / `_MESSAGING` | **ON** | ON | ON |
| `session` | `NEXT_PUBLIC_BACKEND_V2_SESSION` | OFF | Per rollout | OFF unless set |
| `messageThreads` | `NEXT_PUBLIC_BACKEND_V2_MESSAGE_THREADS` | OFF | Often ON in tests | TBD (`BL-P1-10`) |
| `dashboardAnalyticsV3` | `NEXT_PUBLIC_BACKEND_V2_DASHBOARD_ANALYTICS_V3` | OFF | Per QA | TBD |
| `tradesList` | `NEXT_PUBLIC_BACKEND_V2_TRADES_LIST` | OFF | Per QA | TBD |
| `propFirm` | `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM` | OFF | Per QA | TBD |
| `rooms` | `NEXT_PUBLIC_BACKEND_V2_ROOMS` | OFF | Per QA | TBD |
| (others) | `NEXT_PUBLIC_BACKEND_V2_<SNAKE>` | OFF | Incremental enable | Conservative |

**iOS:** Native app uses RPC/bootstrap contracts; Backend V2 web flags do not apply directly — parity via server schema + app version.

---

## iOS

| Surface | Development | Production (App Store) |
|---------|-------------|------------------------|
| Supabase URL | Staging in dev schemes | Production project |
| StoreKit | Sandbox | Production |
| Private media columns | Requires B1 schema + app build per handoff | Off until Release B + min version |
| Push / deep links | Entitlements in Xcode project | Production APNs |

---

## Deployment prerequisites (summary)

| Track | Prerequisites |
|-------|----------------|
| Release A web only | Migrations 1–8 on prod **done**; flags Release B **off** |
| + P4-17 typing | `17120002` helpers on prod + manual Realtime + typing flag |
| + Release B media | B1+B2 on target DB + private media flags + iOS handoff |
| RC1 web to prod | **Not approved** — modernization + B1 skew risk (`AUD-SEC-001`) |
| Staging QA | Manual P4-17 on `vasclfbyzwlhngbiwiaq` then enable typing flag |

---

## Phase 2 actions prohibited

- Enabling production flags
- Changing Vercel env
- Pointing local `.env.local` at production without explicit approval