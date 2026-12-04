# Final Remaining Closure Requirements

**Package:** CLOSURE-01 · **Date:** 2025-12-02  
**Formal Pass 1 closure:** **Not declared**

---

## Release gates (ordered)

| # | Requirement | Owner | Blocker? |
|---|-------------|-------|----------|
| G1 | PO review CLOSURE-01 deliverables (81–88) | PO | Yes |
| G2 | **CHECKPOINT-02** local commits — [89](./89-checkpoint-02-web-modernization-report.md) | PO | **Done** — push to `origin` pending |
| G3 | **WP-000** verification — [90](./90-wp-000-staging-isolation-report.md) + matrices 91–93 | Ops/PO | **Docs done** — **remediation + sign-off** still required for mutation RTV |
| G4 | Integrated **browser RTV** per [86](./86-integrated-po-runtime-walkthrough.md) | PO | Yes |
| G5 | **MF-001** numeric scenarios per [84](./84-consolidated-financial-correctness-inventory.md) | PO/Eng | Yes for financial sign-off |
| G6 | **IMP-18B entitlement** product decision (free historical read/export) | PO | Conditional |
| G7 | **FIND-03A-013** private trade link / visibility policy | PO | Conditional |
| G8 | **FIND-03A-010** comparison analytics — accept deferral or schedule Pass 2/3 | PO | No (documented gap) |
| G9 | Native iOS merge-scope resolution (marketing UITest) | PO/iOS | Yes for monorepo merge |
| G10 | ESLint cleanup on `TradeDetailPageClient` `any` types | Eng | No (non-blocking build) |
| G11 | Authenticated perf HAR (Audit 04) | Eng | No for Pass 1 source closure |
| G12 | Formal **Pass 1 sign-off** + tag `pass-1-closure-candidate` | PO | Final |

---

## Explicitly out of scope until new authorization

- Pass 2 visual/interaction refinements ([22](./22-web-v2-refinement-backlog.md))
- Pass 3 architecture / RPC activation ([74-revised-pass3-roadmap](./74-revised-pass3-roadmap.md))
- Production deploy / feature flag activation
- Backend migration execution
- CHECKPOINT-02 git operations (until G2)

---

## Automated verification maintenance

Maintain CHECKPOINT-01 green status:

- `tsc`, `build`, `test:lib-units`, `test:settings-nav`, `test:propfirm`
- Include `tradeDetailJournalPresentation`, `withdrawalsPresentation`, `expenseTrackerPresentation` in lib-units manifest when committing

---

## Stop condition acknowledgment

CLOSURE-01 complete when this document and companion reports are published and trackers updated. **Await PO review** — no further implementation authorized in this package.