# TradeTraxs — current status (living document)

**Last updated:** 2026-12-30 (comprehensive reconciliation audit)  
**Maintainer:** Update this file whenever development work is completed, deployed, or intentionally paused.

---

## Baselines (source of truth)

| Layer | SHA / reference | As of | Confidence |
|-------|-----------------|-------|------------|
| **Production web** | `d40b07ee` — *Production web: unified feedback, social trade parity, and live room polish.* | Vercel production deploy **2026-12-24 ~13:38 EST**; aliases include `tradetraxs.com` | **High** (deploy timestamp matches commit; `main` unchanged since) |
| **GitHub `main`** | `d40b07ee` (same as production) | Fetched 2026-12-30 | **Confirmed** — in sync with local `main` |
| **Local `main` HEAD** | `d40b07ee` | 2026-12-30 | **Confirmed** |
| **Active development tree** | `main` + **uncommitted** working tree (34 tracked deltas + untracked admin/lib modules) | 2026-12-30 | **Confirmed** |
| **Native iOS (source)** | `ios-app` branch tip `a6c3402c` (**414 commits behind** `main`); Xcode `MARKETING_VERSION` **1.1** in project files | Static inspection only | **Code version known**; App Store live binary **not verified** in this audit |

---

## What is deployed vs not

| Change bucket | On production? | On GitHub `main`? | Local only? |
|---------------|----------------|-------------------|-------------|
| Dec 18–24 web RC / appearance / mobile shell / walkthrough / affiliate / Release B messaging compat (`d40b07ee` stack) | **Yes** | **Yes** | No |
| Post–Dec 24 work (Dec 25–30) | **No** | **No commits** on `origin/main` after `d40b07ee` | N/A |
| Admin modernization Phases 1–6 (shell, nav, queues, dashboard) | **No** | **No** | **Yes** (uncommitted) |
| Dashboard / appearance / settings polish in working tree | **No** | **No** | **Yes** (uncommitted) |
| Atlas Dec 29 mobile dashboard zip / patches | **Unknown** | **Not found** | **Not found** on disk |
| `hotfix/browser-broadcast-source-switch` (`70adea02`) | **No** | **No** (local branch only) | Branch exists |

---

## Active work (in progress, not integrated)

1. **Admin system modernization** — `app/admin/*`, `app/components/admin/*`, `lib/admin*.ts` (untracked + large diffs). Goal: operational admin shell aligned with web V2 tokens.
2. **Dashboard / appearance touch-ups** — equity chart extensions, session chart, symbol performance CSS, showcase preview (uncommitted).
3. **Stale local branches** — many preservation/RC branches; none ahead of `main` except small WIP tips (see reconciliation doc).

**Do not deploy or merge** until reconciliation plan is approved.

---

## Completed since last production deploy (already on `main` / production)

- Unified web release candidate integration (mobile shell ≤1023px, presentation layer Phases A–D).
- Web appearance lifecycle (built-in presets, custom editor, semantic `--tt-*` tokens).
- Onboarding walkthrough v3 (17-step sidebar-first).
- Affiliate financial fixes + Stripe commission eligibility.
- Release B **client** messaging schema compatibility (private media columns gated by env).
- Production polish: feedback toasts, social trade parity, live room/broadcast UX.

---

## Outstanding issues (confirmed or strongly suspected)

| Priority | Issue | Evidence |
|----------|-------|----------|
| P0 | **No single “dev HEAD”** — material uncommitted admin/dashboard work | `git status` 34 modified + untracked admin libs |
| P0 | **Atlas Dec 29 mobile dashboard deliverable missing** from git and local filesystem | No `TradeTraxs-Mobile-Dashboard-Fix-20261229.zip`; no GitHub commits after Dec 24 |
| P1 | **Mobile equity curve “blank”** — not reproduced in audit; likely runtime (gear `showEquity`, empty data, or `ChartWhenSized` zero box) | Static: `DashboardCharts` + `ChartWhenSized` + `showEquity` gate |
| P1 | **`test:backend-v2` failure** — `lib/roomMessageSelect.test.ts` module resolution | 375/376 pass |
| P2 | **`.next` artifact ~19 GiB** | Exceeds 3 GiB worktree warning threshold |
| P2 | **Docs outdated** — e.g. `docs/audit/RELEASE_READINESS.md` still cites `8a680853` | Superseded by `d40b07ee` deploy |
| P2 | **iOS repo drift** — `ios-app` branch far behind web `main` | 414 commits behind |

---

## Next steps (awaiting approval)

1. **Stage A reconciliation** — commit or stash admin WIP intentionally; tag `d40b07ee` as `prod-baseline-2026-12-24`; archive Atlas zip if user provides it.
2. **Decide Atlas outcome** — integrate zip manually or re-do mobile dashboard fixes in Cursor against `main`.
3. **Manual RTV** — mobile dashboard equity on production with real account; admin flows after admin merge.
4. **Production promotion criteria** — one branch (`main`), one Vercel production target, changelog + `CURRENT_STATUS.md` update per release.

See **`TRADETRAXS_PROJECT_RECONCILIATION.md`** for full audit, architecture map, feature matrix, and roadmap.