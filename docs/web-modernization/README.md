# TradeTraxs Web Modernization — Program Index

**Investigation program:** Audits 00–08 — **complete** (2025-11-30)  
**Implementation:** Pass 1 **conditionally complete** — CLOSURE-01 reconciled; track in [09-implementation-progress](./09-implementation-progress.md); gates in [88-final-remaining-closure-requirements](./88-final-remaining-closure-requirements.md)  
**Latest audit:** [74-master-audit-01](./74-master-audit-01-pass1-reconciliation-report.md) (2025-12-01)  
**Product direction:** [Web V2 — full UX redesign, iOS V1.1 reference](./10-web-v2-product-direction.md) (**PD-WEB-V2**)

**Master roadmap:** [08-implementation-roadmap](./08-implementation-roadmap.md)  
**Current focus:** **Phase 2** — backend architecture, RPC adoption, iOS functional parity ([99–108](./99-phase-2-program-reconciliation.md)); Phase 1 visuals preserved unless data plumbing requires rebind. Staging WP-000E fixtures operational on `vasclfbyzwlhngbiwiaq`.

Program rules: [00-protection-rules](./00-protection-rules.md).

| Audit | Document | Status |
|-------|----------|--------|
| **01** | [01-application-inventory](./01-application-inventory.md) | Complete — routes, architecture, F-01–F-12 |
| **02** | [02-ios-web-parity](./02-ios-web-parity.md) | Complete — feature matrix, gaps, P-01–P-18 |
| **03** | [03-data-architecture](./03-data-architecture.md) | Complete — loading model, cache, target arch, bundles, RTV |
| **03** | [03-rpc-inventory](./03-rpc-inventory.md) | Complete — RPC catalog + consumption matrix |
| **03** | [03-flag-readiness](./03-flag-readiness.md) | Complete — per-flag wiring and readiness |
| **04** | [04-performance](./04-performance.md), [04-performance-baseline](./04-performance-baseline.md), [04-runtime-verification](./04-runtime-verification.md) | Complete — build measured; browser HAR blocked |
| **05** | [05-ui-ux-responsive](./05-ui-ux-responsive.md), [05-design-system](./05-design-system.md), [05-component-inventory](./05-component-inventory.md) | Complete — source-verified; browser RTV manual |
| **06** | [06-state-realtime](./06-state-realtime.md), [06-state-ownership](./06-state-ownership.md), [06-realtime-inventory](./06-realtime-inventory.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) | Complete — source-verified; runtime RTV manual |
| **07** | [07-security-isolation](./07-security-isolation.md), [07-protected-dependency-registry](./07-protected-dependency-registry.md), [07-implementation-guardrails](./07-implementation-guardrails.md), [07-ios-regression-checklist](./07-ios-regression-checklist.md) | Complete — no prod testing |
| **08** | [08-implementation-roadmap](./08-implementation-roadmap.md), [08-master-findings-register](./08-master-findings-register.md), [08-implementation-work-packages](./08-implementation-work-packages.md), [08-product-decisions](./08-product-decisions.md), [08-verification-release-plan](./08-verification-release-plan.md), [08-implementation-prompt-template](./08-implementation-prompt-template.md) | Complete — planning only |
| **09** | [09-implementation-progress](./09-implementation-progress.md) | Tracker initialized — IMP-01 pending RTV |
| **10** | [10-web-v2-product-direction](./10-web-v2-product-direction.md) | **Authoritative** Web V2 / iOS V1.1 product doctrine |
| **11** | [11-web-v2-design-system](./11-web-v2-design-system.md) | Web V2 tokens, shell, preview (IMP-01.1) |
| **12** | [12-imp-02a-dashboard-preflight](./12-imp-02a-dashboard-preflight.md) | Dashboard IMP-02A — iOS hierarchy & layout concepts |
| **19–22** | [19 dashboard audit](./19-imp-02g-dashboard-final-audit.md), [20 retrospective](./20-dashboard-implementation-retrospective.md), [**21 playbook**](./21-web-v2-implementation-playbook.md), [22 refinement backlog](./22-web-v2-refinement-backlog.md) | IMP-02G — Pass 1 closure + canonical IMP methodology |
| **74** | [**MASTER-AUDIT-01**](./74-master-audit-01-pass1-reconciliation-report.md) (+ matrices, Pass 1/2/3 plans, PO checklist) | **Pass 1 reconciliation** — audit-only, 2025-12-01 |
| **75** | [**BUILD-01**](./75-build-01-stabilization-report.md) + MF-001/MF-016 clarifications + IMP-03C/18A/18B scopes | **Build stabilization + closure prep** — 2025-12-01 |
| **76** | [**HYGIENE-01**](./76-hygiene-01-repository-reconciliation-report.md) + [**TEST-01**](./76-test-01-automated-test-stabilization-report.md) | Repo reconciliation + `test:lib-units` fix — 2025-12-01 |
| **77** | [**CHECKPOINT-01**](./77-checkpoint-01-web-modernization-report.md) | Six implementation commits + clean tree at `ca91778e` |
| **78–80** | [**IMP-18A**](./78-imp-18a-withdrawals-web-v2-report.md) · [**IMP-03C**](./79-imp-03c-trade-detail-implementation-report.md) · [**IMP-18B**](./80-imp-18b-expense-tracker-web-v2-report.md) | Final Pass 1 implementation packages (WIP uncommitted until CHECKPOINT-02) |
| **81–88** | [**CLOSURE-01**](./81-closure-01-integrated-regression-report.md) + companions (82–88) | Integrated regression — **formal Pass 1 not closed** |
| **89** | [**CHECKPOINT-02**](./89-checkpoint-02-web-modernization-report.md) | Pass 1 source baseline — pushed `web-modernization` |
| **90–93** | [**WP-000**](./90-wp-000-staging-isolation-report.md) · [env matrix](./91-environment-and-integration-verification-matrix.md) · [fixtures](./92-staging-test-account-and-fixture-plan.md) · [RTV auth](./93-runtime-verification-authorization-matrix.md) | Staging isolation + WP-000E fixtures — **operational** on preview |
| **94–98** | [WP-000A](./94-wp-000a-staging-branch-schema-recovery-investigation.md) · [**WP-000B**](./95-wp-000b-staging-schema-restoration-report.md) · [parity](./96-staging-schema-parity-verification.md) · [side effects](./97-staging-side-effect-isolation-assessment.md) · [forward manifest](./98-proposed-staging-forward-migration-manifest.md) | Baseline restored; forward apply **PO-approved only** |
| **99–116** | [Phase 2 index](./99-phase-2-program-reconciliation.md) · [**Batch 2 social report**](./116-s2-batch2-implementation-report.md) · [packages](./108-phase-2-implementation-packages.md) | P2-001–P2-005 + **S2-001–S2-005 complete** |

### Unresolved before implementation

| Item | Doc |
|------|-----|
| Staging ≠ prod Supabase (**SEC-ENV-001**) | Preview ref lock + WP-000E — **mitigated on preview**; re-verify each release |
| Phase 2 implementation sequence | [108-packages](./108-phase-2-implementation-packages.md) — **awaiting PO approval** |
| Effective prod feature flags (**RTV-01**) | [08-verification-release-plan](./08-verification-release-plan.md) |
| Analytics numeric parity (**RTV-05/06**) | Same |
| Product: desktop nav (**PD-NAV**) | **Approved** — collapsible sidebar — [08-product-decisions](./08-product-decisions.md) |
| Authenticated browser perf baseline | WP-002 (Audit 04 did **not** capture current HAR) |

## Cross-references

- Backend V2 program: [`docs/backend-v2/README.md`](../backend-v2/README.md)
- Analytics contracts: [`docs/analytics/`](../analytics/)
- iOS architecture: [`native-ios/ARCHITECTURE.md`](../../native-ios/ARCHITECTURE.md)
- Trade Summary V2: [`docs/trade/TRADE_SUMMARY_V2_CONTRACT.md`](../trade/TRADE_SUMMARY_V2_CONTRACT.md)

## Audit 03 headline (read [`03-data-architecture.md`](./03-data-architecture.md#executive-summary) for detail)

1. **Reuse:** Web already has `lib/backendV2/*` repositories, contracts, caches, and single-flight patterns aligned with iOS; gap is **wiring + analytics UI**, not greenfield infrastructure.
2. **Closest flags:** `feed`, `messages` (already ON); **`messageThreads`**, **`session`**, **`leaderboard`** (RPC wired, minor gating); **`propFirm`** (repository exists).
3. **Foundational first:** Shared **analytics loader module** (V3 + calendar V2) + **`session`/`dashboard` bootstrap** ownership; unblocks dashboard, calendar, navbar, getting started.
4. **Widest benefit:** Analytics V3 + Calendar V2 pack + enabling `session`/`dashboard` reduces duplicate REST and fixes P0 semantics across most journal screens.
5. **iOS risk:** BFF routes under `app/api/integrations/*`, `app/api/livekit/*`, `app/api/ai/*`, `app/api/push/*` — do not change contracts without iOS review.
6. **RTV:** Effective prod flags, dashboard metric numbers vs iOS, duplicate network on navigation — see [04-runtime-verification](./04-runtime-verification.md).

## Audit 04 headline

1. **Build:** **BUILD-01 (2025-12-01)** — `npm run build` and `tsc` **pass** on `web-modernization` ([75-build-01](./75-build-01-stabilization-report.md)). RPC benchmark scripts **blocked** without staging JWT.
2. **Worst screens (source + archived HAR):** Trades (`fullHistory`), Dashboard (analytics history), Community, Feed, DM thread.
3. **Top fix leverage:** Trades list V2 RPC, Analytics V3, session/dashboard bootstrap, messageThreads.
4. **Browser perf:** Not captured — manual playbook in 04-runtime-verification; Playwright not configured.
5. **Next step:** Staging HAR at **1440×900** and **390×844** + `benchmark-rpc-bootstrap.mjs` with short-lived JWT.

## Audit 05 headline

1. **Highest leverage:** Migrate authenticated UI from hardcoded dark-glass CSS to `--tt-*` tokens (dashboard, trades, social desktop themes) — likely fixes light mode and iOS visual parity.
2. **Breakpoints:** Mobile chrome at **768px**; journal/social density at **1200px** — validate tablet landscape manually.
3. **Redesign depth:** Community, DM thread, feed, dashboard layout, settings structure (not just tokens).
4. **Shell:** Top nav + mobile tabs today; sidebar/hybrid options documented — **product approval** before UX-B2.
5. **Coordinate implementation:** Pair UX-B3/B4 with Audit 03 analytics and Audit 04 trades performance bundles.
6. **RTV:** No screenshots; use [05-ui-ux-responsive §16](./05-ui-ux-responsive.md#16-manual-verification-checklist).

## Audit 06 headline

1. **Core infrastructure is solid:** `appDataCache`, backend V2 bootstrap caches, notification realtime ref-count, broker trade RT, sign-out cascade.
2. **Top gaps:** Dual journal truth (trades cache vs dashboard bootstrap), feed engagement fragmentation, messaging unread dual paths.
3. **Realtime:** 17 postgres_changes sites — recommend **coordinators + ref-count**, not a full iOS RealtimeHub clone.
4. **Mutations:** See [06-mutation-impact-matrix](./06-mutation-impact-matrix.md) — prioritize **SM-001**, **SM-020**, **SM-031**.
5. **Analytics invalidation:** Revision RPC + bootstrap bump; avoid `fullHistory` refresh (Audit 03/04).
6. **Bundles:** SR-B1–B10 in [06-state-realtime](./06-state-realtime.md#14-implementation-bundles); foundational **SR-B2** before engagement (**SR-B4**).

## Audit 07 headline

1. **Safe without iOS impact:** Class D presentation (UX-B1/B2 CSS/shell) and docs; verify no accidental Class B files in diff.
2. **Highest shared risk:** Broker BFF, LiveKit BFF, billing/Apple sync, RPC/RLS migrations — Class A/B.
3. **Auth model:** Client gates on routes; **RLS + RPC + BFF** are authoritative — do not treat UI gating as security boundary.
4. **Guardrails:** Seven approval gates + proposed CI (`native-ios/`, migrations fail-closed) in [07-implementation-guardrails](./07-implementation-guardrails.md).
5. **Staging:** Confirm preview ≠ prod Supabase before implementation (**SEC-ENV-001**).
6. **Audit 08 inputs:** Bundle safety table in [07-security-isolation §14](./07-security-isolation.md#14-implementation-bundle-safety-§22); iOS checklist by bundle.

## Audit 08 headline (implementation roadmap)

1. **Top problems:** Client-side journal analytics (MF-001), unbounded trades (MF-002), state/RT fragmentation (MF-007, MF-010), UI token debt (MF-008).
2. **Critical path:** WP-000 → WP-030 → WP-031/WP-033/WP-032 → parity RTV → prod flags.
3. **Phases:** 0 readiness → 1 foundation → 3 journal core (before heavy social UI) → messaging → feed → rooms.
4. **Effort (expected):** ~22–30 weeks full program; ~6–10 weeks to journal milestone M3.
5. **iOS protection:** Class A/B rules per WP; no `native-ios/` changes.
6. **First prompt:** [WP-000 draft](./08-implementation-prompt-template.md#draft-wp-000-prompt-documentation--ops--no-app-code) — staging isolation + baseline only.