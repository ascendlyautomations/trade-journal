# Prioritized Backlog

Actionable engineering work derived from audit findings. **Not** a product roadmap — items tie to `AUD-*` IDs in companion docs.

---

## P0 — Release integrity

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P0-01 | Merge `origin/main` (Release A) into `backup/dec-14-2026`; resolve conflicts | M | Git access | Clean build; manifest documents resulting SHA |
| BL-P0-02 | Align P4-11 migration with prod: use `20261217120001_*` as applied truth; re-home P4-17 from `17120000` | S | DBA review | Fresh staging apply matches prod history + forward delta |
| BL-P0-03 | Cherry-pick Phase 4A SQL DDL order fix to canonical branch | S | `PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md` §4 | `CREATE FUNCTION` order matches prod apply |
| BL-P0-04 | Block production deploy pipeline from `backup` until migration parity checklist signed | S | Ops | CI/deploy rule or runbook ack |

---

## P1 — Staging proof & types

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P1-01 | Replay full security manifest on staging `vasclfbyzwlhngbiwiaq` | M | Staging creds | Migration versions match checklist |
| BL-P1-02 | Run HTTP regressions: entitlement, broker, messaging 4A, storage B0/B1 subset | M | Staging test accounts | Logs archived in `VALIDATION_EVIDENCE` successor |
| BL-P1-03 | `supabase gen types` → replace hand edits in `lib/database.types.ts` | S | BL-P1-01 | `tsc` clean |
| BL-P1-04 | Document production vs staging Vercel env (Backend V2, private media, Stripe) | S | Ops | Matrix in `docs/security/` or ops wiki |
| BL-P1-05 | npm audit triage: `next`, `@sentry/nextjs`, `cross-spawn`, `ws`, `zod` | M | No auto major bumps without QA | Written triage per CVE |
| BL-P1-06 | Production HTTP smoke using staging script patterns (read-only accounts) | M | Approval | No entitlement mutation |

---

## P1 — Product verification (web)

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P1-07 | Close IMP-02 dashboard RTV (analytics parity vs iOS) | L | PO | Sign-off or documented waivers |
| BL-P1-08 | Close IMP-10 trade rooms integrated RTV (livestream/OBS) | L | PO + media | Checklist `114-p2-005-browser-verification` style |
| BL-P1-09 | Messaging private media E2E on staging (Release B) | M | B1 applied | Upload/sign/read with flags on |
| BL-P1-10 | Backend V2 rollout plan — which flags flip in prod when | M | Product | Env vars set intentionally |

---

## P1 — iOS

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P1-11 | Run full `TradeTraxsTests` + UI smoke on Screenshot Phone sim | M | User-approved Xcode test | CI log or report |
| BL-P1-12 | Resolve placeholder tabs (tools/achievements/streaks) or hide | M | Design | Matrix updated to native routes |
| BL-P1-13 | StoreKit + web entitlement cross-platform matrix test | M | Sandbox Apple accounts | Documented pass |

---

## P2 — Technical debt

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P2-01 | ESLint: ignore `third_party/rithmic`; fix top app violations | M | — | `npm run lint` passes or scoped |
| BL-P2-02 | Add rollback SQL for `20261212000000` trading preferences | S | DBA | File in `rollbacks/` |
| BL-P2-03 | Reconcile `09-implementation-progress.md` dates with 2026 security program | S | — | Single timeline doc |
| BL-P2-04 | E2E / Playwright for auth, journal create, DM send (critical paths) | L | — | CI job |
| BL-P2-05 | Bundle analysis baseline per route (Next 16) | S | Build | Report size top 10 routes |

---

## P2 — Data integrity hardening

| ID | Work item | Effort | Deps | Acceptance |
|----|-----------|--------|------|------------|
| BL-P2-06 | Cross-client P&L parity harness (web calculator vs iOS vs Tradovate import) | L | Fixtures | `test:tradovate-sync` extended |
| BL-P2-07 | Timezone/session boundary test suite for calendar + prop firm day | M | — | Documented futures session cases |
| BL-P2-08 | Copy-trading dedupe regression expansion | S | — | iOS + web tests aligned |

---

## P3 — Documentation hygiene

| ID | Work item | Effort |
|----|-----------|--------|
| BL-P3-01 | Archive obsolete preservation snapshots list with retention policy | S |
| BL-P3-02 | Link this audit folder from `docs/security/RELEASE_A_READINESS_REPORT.md` | S |

---

## Outstanding TODOs in repo (sample — meaningful work)

Static scan for `TODO`/`FIXME` in `app/` and `lib/` is **high volume**; prioritize:

| Theme | Representative areas | Status |
|-------|---------------------|--------|
| Backend V2 adoption | Flags off by default outside feed/messages | PARTIALLY IMPLEMENTED |
| Release B media | Private upload paths behind flags | IMPLEMENTED — NOT VERIFIED |
| iOS parity | Matrix “Confirmed issues” rows | PARTIALLY IMPLEMENTED |
| Broker historical | Tradovate/rithmic test suites extensive; prod edge cases in docs | ONGOING |

Full machine-readable TODO inventory **not** generated (would be noisy); run `rg 'TODO|FIXME' app lib native-ios` when scoping sprints.

---

## Dependency graph (simplified)

```mermaid
flowchart TD
  P0_merge[BL-P0-01 merge main into backup]
  P0_mig[BL-P0-02 migration alignment]
  P1_staging[BL-P1-01 staging replay]
  P1_http[BL-P1-02 HTTP regressions]
  P1_types[BL-P1-03 typegen]
  P1_ios[BL-P1-11 iOS tests]
  P1_releaseB[BL-P1-09 private media E2E]
  P0_merge --> P0_mig
  P0_mig --> P1_staging
  P1_staging --> P1_http
  P1_staging --> P1_types
  P1_staging --> P1_releaseB
  P1_releaseB --> P1_ios
```