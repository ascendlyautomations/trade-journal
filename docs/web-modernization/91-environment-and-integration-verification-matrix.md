# Environment & Integration Verification Matrix

**Package:** WP-000 / WP-000D / **WP-000D.2** · **Date:** 2025-12-03  
**Classification key:** **A** isolated staging/sandbox · **B** shared infra, safe logical isolation · **C** production-connected — testing prohibited · **D** unknown — testing prohibited  

---

## Environment map (post WP-000D.2)

| Environment | Web origin | Supabase project | Status |
|-------------|------------|------------------|--------|
| **Production web** | `https://www.tradetraxs.com` | `fobudrkniacatvilbofw` | Unchanged |
| **Preview `web-modernization`** | `https://tradetraxs-git-web-modernization-ascendlyautomations-projects.vercel.app` | `vasclfbyzwlhngbiwiaq` | **Branch env applied** — staging Supabase + guards; integration vars branch-overridden |
| **Staging DB (verified)** | N/A | `vasclfbyzwlhngbiwiaq` | WP-000B/C baseline + `run-verify.sh baseline` PASS (2025-12-03) |
| **Native iOS prod** | BFF `https://www.tradetraxs.com` | Secrets.plist | Unchanged |

---

## Effective preview identity (verified 2025-12-03)

| Check | Expected | Result |
|-------|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` host | `vasclfbyzwlhngbiwiaq.supabase.co` | **PASS** (`vercel env pull` non-sensitive + `vercel env ls`) |
| `NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF` | `vasclfbyzwlhngbiwiaq` | **PASS** |
| `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE` | `1` | **PASS** |
| `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS` | `disabled` | **PASS** |
| Integration secrets on branch | Branch override → `TRADETRAXS_STAGING_NEUTRALIZED` (or `0` for flags) | **PASS** (`vercel env ls` shows `Preview (web-modernization)` rows for all integration names; sensitive values **Hidden**) |
| Shared Preview / Production | Prod values remain for other targets | **Unchanged** (by design) |

**Scripts (operator, already run for D.2):**

- `supabase/staging/scripts/apply-web-modernization-vercel-env.sh` — staging Supabase + guard flags  
- `supabase/staging/scripts/apply-web-modernization-vercel-neutralize-integrations.sh` — neutralize inherited integration env  

**Limitation:** `vercel env pull` substitutes `[SENSITIVE]` for secret values locally; confirm branch overrides via `vercel env ls` (branch column) + runtime guards, not pull file contents.

Template: `supabase/staging/preview/web-modernization-vercel-env.example`

---

## Runtime enforcement (defense in depth)

| Layer | Mechanism |
|-------|-----------|
| Supabase ref lock | `lib/env/tradetraxsRuntimeIsolation.ts` |
| Integration env reads | `readStagingSafeIntegrationEnv()` — strips when `disabled` **or** value is `TRADETRAXS_STAGING_NEUTRALIZED` |
| HTTP entry points | `guardStagingExternalRoute()` → **503** `staging_integration_disabled` |
| Stripe SDK | Lazy `getStripeServer()` (no module-load Stripe client) |
| Sentry | `getSentryDsn()` → undefined when disabled |
| LiveKit | `readLiveKitServerConfig()` → null + route guards |
| Apple App Store Server API | `appleCredentialsConfigured()` + route guards on sync/notifications |
| Affiliates | `approve` + `provision-connect` guarded |
| Crons | `CRON_SECRET` via safe env read + per-route guard |

Automated tests: `npm run test:wp000d-isolation` (16 tests — runtime, neutralization, contracts).

---

## External integrations (staging preview effective behavior)

| Integration | Class | Staging enforcement |
|-------------|-------|---------------------|
| Supabase DB/Auth/Storage/RT | **A** | Branch staging keys + ref guards |
| Stripe checkout/portal/webhook/affiliate | **B** | 503 + no usable keys |
| Apple subscriptions API | **B** | 503 routes; safe env reads |
| Tradovate / Rithmic | **B** | 503 connect/authorize; DB flags off (WP-000C) |
| LiveKit / OBS BFF | **B** | 503 + null config |
| OpenAI / AI Analyst | **B** | No API key at runtime |
| Resend | **B** | Skipped admin emails |
| APNS | **B** | Safe key reads + push route guard |
| Vercel crons | **B** | 503 on gated routes |
| Sentry | **B** | DSN stripped (`NEXT_PUBLIC_SENTRY_DSN` neutralized) |
| Vercel Web Analytics | **B** | Disabled on staging preview runtime (`isTradetraxsStagingPreviewRuntime`) |
| Edge Function `guest-session` | **B** | **ACTIVE** on `vasclfbyzwlhngbiwiaq`, `verify_jwt: true` — optional for web guest flows; **does not** call external paid APIs; showcase user must exist on staging before use |
| pg_net / DB cron (staging) | **B** | Unscheduled / empty private config |

**Showcase media:** `resolveShowcaseAvatarUrl()` uses `NEXT_PUBLIC_SUPABASE_URL` + runtime ref lock (CHECKPOINT-03C); no production storage host in app source paths.

---

## Dashboard configuration (WP-000 pre-deploy)

| Setting | Source | Status |
|---------|--------|--------|
| Vercel Standard Protection (Preview), no bypass secrets / shareable links / exceptions | **PO confirmed** | Recorded 2025-12-03 |
| Staging Site URL = `web-modernization` preview alias | **PO confirmed** | Not independently re-checked in this session |
| Redirect allowlist = preview alias `/**` | **PO confirmed** | — |
| Public signup disabled | **PO confirmed** | Aligns with WP-000E-before-auth RTV |
| Apple + Google auth disabled on staging | **PO confirmed** | — |
| Email auth retained | **PO confirmed** | — |
| Production custom SMTP disabled on staging | **PO confirmed** | Synthetic users: confirm Auth “secure email change” + no custom SMTP before WP-000E (`92`) |
| No dashboard database webhooks | **PO confirmed** | Does not rule out `pg_net` SQL paths — see DB isolation row below |
| Only `guest-session` Edge Function on staging | **PO confirmed** | MCP: `verify_jwt: true`; uses project `SUPABASE_*` secrets (staging-injected); **0** `auth.users` → returns `showcase_unavailable` until fixture |

**DB outbound (agent verified, read-only):** `pg_net` extension present; `pg_cron` **not** installed; `private.livekit_outbox_processor_config` **0** rows; `private.weekly_report_push_config` **0** rows; WP-000C revokes private config DML.

**guest-session disable (if needed before deploy):** Supabase → Edge Functions → `guest-session` → **Disable**; or set function secret `SHOWCASE_USER_ID` only after WP-000E showcase user exists.

---

## Feature flags (preview vs production)

| Flag family | Production | `web-modernization` branch | Policy |
|-------------|------------|----------------------------|--------|
| `NEXT_PUBLIC_BACKEND_V2_*` | ON (embedded) | Branch overrides **0** | Do not mirror prod embed until PO approves |
| `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS` | unset | `disabled` | Preview branch only |

---

## Manual dashboard gates

**PO completed (2025-12-03)** — see table above. Re-verify Site URL/host after first protected preview deploy (network tab only).

---

## Proposed checkpoint & protected preview deploy (PO approval — **not executed**)

1. **Git checkpoint (proposed message):**  
   `WP-000D.2: staging preview isolation hardening (Vercel branch env, integration guards, tests)`  
   **Include:** `lib/env/*`, API guards, `supabase/staging/scripts/*`, `supabase/staging/bootstrap/*`, `docs/web-modernization/9*`, `package.json` (`test:wp000d-isolation`).  
   **Exclude:** `supabase/staging/.env.local`, `supabase/staging/.env.vercel.*`, `supabase/staging/artifacts/*.sql`, dumps, any credential files.

2. **Pre-deploy:** Re-run `npm run test:wp000d-isolation`, `npx tsc --noEmit`, `npm run build` (staging env), `bash supabase/staging/scripts/run-verify.sh baseline`.

3. **Deploy:** Push approved commit to `web-modernization`; trigger **Preview** only; confirm deployment env shows branch overrides.

4. **Post-deploy smoke:** Network tab — Supabase host `vasclfbyzwlhngbiwiaq`; hit gated route (e.g. Stripe webhook) → **503** `staging_integration_disabled`; unauthenticated marketing only until fixtures.

5. **Do not** promote to Production or alter Production env scope.

---

## References

- [93 RTV authorization](./93-runtime-verification-authorization-matrix.md)
- [96 parity](./96-staging-schema-parity-verification.md)
- [97 side effects](./97-staging-side-effect-isolation-assessment.md)
- `supabase/staging/docs/SIDE_EFFECT_GATES.md`