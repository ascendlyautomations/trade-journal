# Audit 07 — Implementation Guardrails & Approval Gates

**Date:** 2025-11-30  
**Status:** Design only — **no CI/hooks modified in Audit 07**

**Implementation workflow (Pass 1–3):** [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) — mandatory for IMP-03+ page work.

---

## 1. Path-based classification registry

### Class A — Absolutely protected

| Path pattern | Notes |
|--------------|-------|
| `native-ios/**` | Entire tree |
| `supabase/migrations/**` | Unless separate authorized migration program |
| `supabase/seed.sql`, verification SQL tied to prod | |
| Production env / Vercel prod config | Not in repo |

### Class B — Shared infrastructure (default deny)

| Path pattern | Notes |
|--------------|-------|
| `app/api/integrations/**` | Broker |
| `app/api/livekit/**` | Streaming |
| `app/api/ai/**`, `app/api/analyze-trade/**`, `app/api/psychology-coach/**` | AI |
| `app/api/push/**`, `app/api/notifications/**`, `app/api/messaging/**` | Push + activity |
| `app/api/stripe/**`, `app/api/apple/subscription/**` | Billing |
| `app/api/delete-account/**`, `app/api/export-data/**` | Account lifecycle |
| `app/api/_lib/getRouteUser.ts` | Auth helper |
| `lib/livekit/**`, `lib/integrations/**`, `lib/server/**` | Server-shared |
| `lib/publicAccountPrivacy.ts`, `lib/tradeOwnerRead.ts` | Data contracts |
| `lib/subscription.ts`, `lib/freePlanAccountSlots.ts` | Entitlements |

### Class C — Web data layer (change with contract discipline)

| Path pattern | Notes |
|--------------|-------|
| `lib/backendV2/**` | Repos, caches, flags |
| `lib/appDataCache.ts`, `lib/*SessionCache.ts` | |
| `lib/notificationRealtime.ts`, `lib/communityRoomLiveChannel.ts` | RT helpers |
| `lib/saveManualTrade.ts`, `lib/deleteTrade.ts`, engagement libs | Mutation propagation |

**Ambiguous (manual review each PR):**

| Path | Why |
|------|-----|
| `lib/UserProfileProvider.tsx` | Auth + sign-out cascade + profile RT |
| `lib/database.types.ts` | Generated — regen from schema |
| `app/(app)/feed/page.tsx` | Presentation + 5 RT channels |
| `app/community/page.tsx` | Presentation + room RT |
| `proxy.ts` | Edge redirects only today — still Class B if auth added |

### Class D — Web-exclusive presentation

| Path pattern | Notes |
|--------------|-------|
| `app/**/*.css`, `app/authenticatedAppearance.css` | Audit 05 |
| `app/components/mobile/MobileWeb*.tsx` | Verify no new Supabase calls |
| `app/components/ui/**` | Primitives |
| `app/components/platform/web/**` | Chrome |

**Web V2 page redesign gate (PD-WEB-V2):** Before large Class D changes to a route, complete read-only **iOS V1.1** hierarchy review and record it in the IMP report. Web V1 layout is not a design constraint; shared hooks and business logic may be reused.
| `app/(marketing)/**` | Out of redesign scope |
| `docs/web-modernization/**` | Audits |

---

## 2. Proposed CI safeguards (documentation only)

**Current state:** No `.github/workflows` found in workspace **S** — guardrails are **proposals**.

### 2.1 Required checks (implementation phase)

```bash
# Example pre-merge script (proposed — not committed)
#!/usr/bin/env bash
set -euo pipefail
ROOT="$(git rev-parse --show-toplevel)"
PROTECTED=(
  "native-ios"
  "supabase/migrations"
)
while IFS= read -r f; do
  for p in "${PROTECTED[@]}"; do
  if [[ "$f" == "$p"* ]]; then
    echo "BLOCKED: change to protected path $f"
    exit 1
  fi
  done
done < <(git diff --name-only origin/main...HEAD)

npm run build
npm test --if-present
```

### 2.2 Recommended GitHub Actions jobs

| Job | Purpose |
|-----|---------|
| `protect-native-ios` | Fail if `native-ios/` diff |
| `protect-migrations` | Fail if `supabase/migrations` without label `approved-migration` |
| `web-build` | `next build` |
| `contract-tests` | `lib/backendV2/*.test.ts`, `rpcContract*.test.ts` |
| `typecheck` | `tsc --noEmit` if configured |
| Optional `bff-smoke` | Hit health routes with test JWT |

### 2.3 Branch strategy (proposed)

- Long-lived `web-modernization` branch or PR stack per bundle.
- Baseline tag `web-mod-baseline` before first implementation merge.
- **CODEOWNERS** (proposed): `@ios-lead` on `app/api/integrations/*`, `app/api/livekit/*`, migrations.

### 2.4 Limitations

Path-based CI **does not** catch: RPC behavior change inside allowed C files that alters server calls; env var pointed at prod; flag localStorage in prod browsers.

---

## 3. Approval gates (Audit 08+)

### Gate 1 — Scope approval

- [ ] Bundle ID (e.g. UX-B1, SR-B2) listed
- [ ] File list ⊆ allowed classes
- [ ] No Class A/B without ticket link

**Fail:** Any `supabase/migrations` hunk without migration program ID.

### Gate 2 — Protection review

- [ ] Diff scanned for BFF/RPC strings
- [ ] iOS `Default*Repository` path cross-check for edited BFF routes
- [ ] No `SUPABASE_SERVICE_ROLE` in client bundle (grep artifact)

### Gate 3 — Implementation verification

- [ ] `npm run build` green
- [ ] Relevant `*.test.ts` for touched contracts
- [ ] No new secrets in git

### Gate 4 — Controlled runtime (web)

- [ ] Staging project URL ≠ prod **M**
- [ ] Auth flows smoke (login, logout)
- [ ] Bundle acceptance from Audit 03–06

### Gate 5 — Cross-platform (risk-based)

| Change type | iOS test |
|-------------|----------|
| Class D CSS only | None |
| Class C journal flags | Dashboard + trades smoke |
| Class B touch | **Required** iOS smoke on affected BFF |

### Gate 6 — Production deploy

- [ ] Explicit approver
- [ ] `NEXT_PUBLIC_*` flag values documented
- [ ] Rollback env vars prepared

### Gate 7 — Post-deploy

- [ ] Web spot check
- [ ] Error rate / Supabase health **M**
- [ ] Rollback within 15 min if P0

---

## 4. Feature flag rollback (from Audit 03 + `flags.ts`)

| Flag | Rollback mechanism | iOS impact |
|------|---------------------|------------|
| `feed`, `messages` | `NEXT_PUBLIC_*=0` + redeploy | None (web-only path) |
| Others default OFF | Env or localStorage | None if stays OFF |
| localStorage `backendV2.*` | User-specific; support doc | None |

**SEC-FLAG-002:** localStorage override can enable experimental paths in prod for that browser — document for internal QA only.

---

## 5. Rollback strategies by bundle class

| Class | Rollback |
|-------|----------|
| D | Revert PR |
| C | Revert PR + clear bootstrap caches (sign-out) |
| B | Revert PR + **iOS verification** + possible data repair |
| A | Forward-fix migration only — **no** silent revert |

---

## 6. Product approval triggers

- Any Class B file change
- Enabling `messageThreads`, `dashboard`, `calendar` in production build env
- Rithmic web UI beyond dev gate
- New browser persistence for PII
- Realtime publication expansion