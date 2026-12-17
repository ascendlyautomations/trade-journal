# Security Status Matrix

**Scope:** Phases documented in `docs/security/*`, Release A deployment report, contract tests on `backup/dec-14-2026`.  
**Production state:** Taken from `docs/security/PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md` unless marked **UNVERIFIED**.

| Control | Implemented (repo) | Tested (automated) | Deployed prod (documented) | Independently verified (this audit) | Status |
|---------|-------------------|--------------------|----------------------------|-------------------------------------|--------|
| Entitlement Phase 1 (creator redeem, profile INSERT guards) | Yes — `20261213120000_*` | `entitlementPhase1Migration.contract.test.ts`; staging script exists | Yes | NOT VERIFIED live | IMPLEMENTED — NOT VERIFIED |
| TraxPro server enforcement (AI, premium RPCs) | Yes | `requireAIFeatureEntitlement.test.ts`, monetization tests | Partial — enforcement flag **true** on prod | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Admin Phase 2 RPC isolation | Yes — `admin_list_admin_user_ids` etc. | `adminPhase2Migration.contract.test.ts` | Yes | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Broker Phase 3 credential isolation | Yes | `brokerPhase3Migration.contract.test.ts`, ownership tests | Yes — table privileges revoked | NOT VERIFIED HTTP | IMPLEMENTED — NOT VERIFIED |
| Messaging Social Phase 4A | Yes | `messagingSocialPhase4Migration.contract.test.ts`, staging script | Yes — with SQL reorder fix noted | NOT VERIFIED HTTP | IMPLEMENTED — NOT VERIFIED |
| DM push notify idempotency ledger | Yes — `dm_push_notify_ledger` | `dmNotify.ts` insert; migration contract | Yes (table exists per report) | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Storage B0 legacy policy cleanup | Yes | `storagePhase4bMigration.contract.test.ts` | Yes | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| P4-11 room invite lookup narrow SELECT | Yes — **split file on `main`** | Contract + staging | Yes (`20261217120001`) | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Storage B1 private media infra | Yes — migrations in backup | `storage-phase4b-regression` (staging) | **No** on prod | NOT VERIFIED | PARTIALLY IMPLEMENTED |
| P4-17 realtime.messages RLS | Manual SQL + combined migration on backup | Staging manual script | **No** (Release B) | NOT VERIFIED | NOT IMPLEMENTED (prod) |
| Private media sign BFF | Yes on backup | Unit cache tests | **No** on prod env listing | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED (staging only) |
| Webhook verification (Stripe/Apple/LiveKit) | Routes present | Partial unit tests | **UNVERIFIED** | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Rate limiting (broker, durable user) | `brokerApiRateLimit.ts`, `durableUserRateLimit.ts` | Broker regression scripts | **UNVERIFIED** prod | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| RLS (general) | Hundreds of migrations | Contract tests per phase | Prod baseline pre-Release A documented | NOT VERIFIED exhaustive | PARTIALLY IMPLEMENTED |
| Account deletion | API routes | Privacy contract tests | **UNVERIFIED** | NOT VERIFIED | IMPLEMENTED — NOT VERIFIED |
| Dependency CVEs | — | `npm audit` | — | Yes (static) | PARTIALLY IMPLEMENTED |

---

## Findings

### AUD-SEC-001 — Production on Release A only; backup contains Release B attack surface

- **Severity:** P0  
- **Platform:** Web, Supabase  
- **Evidence:** Deployment report excludes B1/B2; backup includes `privateMediaSign.ts` + B1 migrations  
- **Impact:** Deploy mismatch → authz bypass or broken media flows  
- **Remediation:** Flag-gate + migration manifest; never deploy backup without SQL parity  
- **Acceptance:** Prod env lacks `TRADETRAXS_PRIVATE_*` until signed off; DB has no private_media tables until B1 applied  

### AUD-SEC-002 — Phase 4A SQL ordering fix may be repo-divergent

- **Severity:** P1  
- **Platform:** Supabase  
- **Evidence:** `PRODUCTION_RELEASE_A_DEPLOYMENT_REPORT.md` §4 — reorder applied in prod; fix **uncommitted** on `trade-journal-main-deploy`  
- **Impact:** Fresh apply from repo file order could fail PostgreSQL create function order  
- **Remediation:** Cherry-pick DDL order fix to `main` and backup  
- **Effort:** S  

### AUD-SEC-003 — Staging HTTP security regressions not re-run in audit

- **Severity:** P1  
- **Platform:** Web  
- **Evidence:** Scripts `test:entitlement-phase1-regression`, `test:messaging-social-phase4-regression`, etc. require staging DB credentials  
- **Impact:** Undetected regressions on integrated branch  
- **Remediation:** Run full harness post-merge on staging  
- **Effort:** M  

### AUD-SEC-004 — Prelaunch adversarial contract tests pass (static)

- **Severity:** P3 (positive)  
- **Platform:** Web  
- **Evidence:** `test:prelaunch-adversarial` — 10 pass, 1 skip  
- **Impact:** Documents expected defensive patterns  
- **Status:** VERIFIED COMPLETE (static contracts only)  

### AUD-SEC-005 — npm audit critical: Next.js, Sentry, cross-spawn

- **Severity:** P1  
- **Platform:** Web  
- **Evidence:** `npm audit` 2026-12-15 on backup branch  
- **Impact:** DoS / middleware bypass classes per advisories — **applicability** depends on config (tunnel route, Windows-only cross-spawn)  
- **Remediation:** Advisory-by-advisory triage; upgrade `next` within supported 16.x line  
- **Effort:** M  

### AUD-SEC-006 — ESLint errors in vendor Rithmic samples

- **Severity:** P3  
- **Platform:** Web  
- **Evidence:** `third_party/rithmic` — not production bundle but pollutes CI  
- **Remediation:** `.eslintignore` for vendor tree  

### AUD-SEC-007 — Entitlement enforcement enabled on production

- **Severity:** P2 (operational)  
- **Platform:** Supabase  
- **Evidence:** Deployment report SQL spot check `entitlement_enforcement_enabled = true`  
- **Status:** IMPLEMENTED — NOT VERIFIED (this audit)  
- **Impact:** Free-tier bypass requires server collaboration; misconfigured RPC grants break features  

### AUD-SEC-008 — Private typing realtime (P4-17)

- **Severity:** P1  
- **Platform:** Web, iOS, Supabase Realtime  
- **Evidence:** Manifest §D manual apply; flag `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME`  
- **Status:** NOT IMPLEMENTED on prod  
- **Impact:** Legacy typing channel exposure until upgraded  

---

## Defensive test summary (executed)

| Suite | Result |
|-------|--------|
| `test:messaging-social-phase4-units` | 6/6 pass |
| `test:broker-phase3-units` | 5/5 pass |
| `test:storage-phase4b-units` | 2/2 pass |
| `test:prelaunch-adversarial` | 10 pass, 1 skip |
| `test:e2-005-settings` (includes billing entitlement) | 18/18 pass |

Staging DB regressions: **not run** (requires credentials; no prod/staging mutation).