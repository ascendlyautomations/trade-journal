# 144 — P3-000 Phase 3 Visual Modernization Preparation

**Date:** 2026-12-07  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase3`  
**Branch:** `phase3/visual-refinement`  
**Starting commit:** **`b7452ac8`** (matches Phase 2 integration checkpoint; Phase 2 worktree unchanged)  
**Authority:** [141](./141-i2-007-phase-2-closure-report.md) §19, [143](./143-i2-008-correction-report.md), [10-web-v2-product-direction](./10-web-v2-product-direction.md), [00-protection-rules](./00-protection-rules.md)

**Scope:** Preparation and visual assessment only — **no page redesigns** in this package.

---

## 1. Executive summary

Phase 3 work is authorized on a **dedicated worktree** at the Phase 2 closure SHA. Staging **Backend V2 ladder** and **wp000e** financial anchors are verified. **58 representative screenshots** establish the current UI baseline (light / dark / OG; expanded / collapsed sidebar on core routes; five viewports on dashboard and key surfaces).

Residual **Audit 05** token debt is **partially retired** (IMP-01 shell + many IMP page canvases) but **competing theme layers** and **page-scoped glass CSS** remain on several routes. Native iOS remains the **product reference** for hierarchy and P/L semantics; desktop web should use width intentionally.

**Stop here for product-owner review** before **Phase 3 Batch 1** implementation.

---

## 2. Checkpoint and worktree

| Item | Value |
|------|--------|
| Source branch | `phase2/backend-integration` @ `b7452ac8` |
| Phase 3 worktree | `/Users/TradeTraxs/Developer/trade-journal-phase3` |
| Phase 3 branch | `phase3/visual-refinement` |
| `phase2/backend-integration` worktree | Unchanged @ `b7452ac8` |
| Push / deploy | **Not performed** |
| Native iOS in other worktrees | **Not merged** into this branch |

---

## 3. Documentation reviewed (no backend re-audit)

| Doc | Use in P3-000 |
|-----|----------------|
| [00-protection-rules](./00-protection-rules.md) | Boundaries for Class D work |
| [01-application-inventory](./01-application-inventory.md) | Route/surface list vs batches |
| [02-native-web-parity-audit](./02-native-web-parity-audit.md) | Parity candidates — verify at implementation |
| [05-design-system](./05-design-system.md) / [11-web-v2-design-system](./11-web-v2-design-system.md) | Historical vs authoritative V2 tokens |
| [05-component-inventory](./05-component-inventory.md) | Shared UI map |
| [08-master-findings-register](./08-master-findings-register.md) | MF-* themes (verify, not assume open) |
| [10-web-v2-product-direction](./10-web-v2-product-direction.md) | Creative mandate |
| [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md) | P2/P3 pass items |
| [141](./141-i2-007-phase-2-closure-report.md) §18–19 | Backlog excerpt + **backend protection** |
| [142](./142-batch5-independent-integration-audit.md) | Release gaps (unchanged) |
| [143](./143-i2-008-correction-report.md) | Staging flags, partial browser RTV |

---

## 4. Phase 3 staging configuration

**Template:** `supabase/staging/phase3-backend-v2-flags.env.example` (merged into local root `.env.local`; **not committed**).

| Check | Result (2026-12-07) |
|-------|---------------------|
| Staging project | `vasclfbyzwlhngbiwiaq` via `supabase/staging/.env.local` |
| Production isolation | `TRADETRAXS_ENV=staging`; probe scripts block prod ref |
| wp000e anchors | **87** trades, **6769.73** P&L — **PASS** (`wp000e-verify.mjs`) |
| Build | `TRADETRAXS_ENV=staging npm run build` — **PASS** (Phase 3 flags) |
| Runtime | `rpc_v1_analytics_dashboard_bootstrap_v3` observed on dashboard in I2-008 |

**Intentionally OFF (unchanged):** `feedRotatingRank`, `profileInsights`, `roomPresence`, `settings` bootstrap — per **143** §5.

---

## 5. Current visual baseline

**Evidence:** [`visual-baseline/p3-000/`](./visual-baseline/p3-000/) + [`manifest.json`](./visual-baseline/p3-000/manifest.json)  
**Automation:** `npm run staging:p3-000-baseline` (`supabase/staging/scripts/p3-000-visual-baseline.mjs`)

| Viewport | Coverage |
|----------|----------|
| 1440×900 | Full **light/dark/og** × **expanded/collapsed** for dashboard, trades, feed, messages, settings; dark expanded for all 21 routed captures |
| 1920×1080 | Dashboard dark expanded (ultrawide sample) |
| 1024×768 | Dashboard, feed, messages (tablet) |
| 390×844 | Dashboard, trades, feed, messages, settings, calendar, community |
| 360×800 | Dashboard compact mobile |

**Appearances:** `localStorage` key `tt-web-appearance` → `html[data-tt-appearance]` (`lib/webAppearance.ts`).

**Sidebar:** `tt-desktop-sidebar-collapsed` = `1` | `0`; layout tokens in `desktopShell.css` (15.5rem / 4.25rem).

**States:** Populated staging fixtures dominate; **loading/empty/error** matrices deferred to per-batch acceptance (see §13). **Backtest Lab:** automated wait timed out; **manual** dark 1440 frame captured after `networkidle` (pro/skeleton hydrate).

---

## 6. Design system assessment (post Phase 1/2)

### Authoritative stack (keep)

| Layer | Role |
|-------|------|
| `app/web-v2-appearance.css` | Canonical `--tt-*` + Tailwind bridge |
| `html[data-tt-appearance]` | light \| dark \| og |
| `lib/uiPrimitiveStyles.ts` | Buttons, inputs, cards, modals |
| `app/components/ui/*` | Primitives (incremental adoption) |
| Shell | `DesktopAppSidebar`, `DesktopAppTopBar`, `desktopShell.css` |

### Remaining issues (from Audit 05 — spot-verified)

| Theme | Status | Notes |
|-------|--------|-------|
| Competing theme systems | **Partial** | Marketing `data-theme="tradetraxs"` still on `html`; authenticated uses `data-tt-appearance`; some routes use raw `border-white/10` |
| Hardcoded dark glass | **Open** on legacy pockets | `*DesktopTheme.css`, `communityGlassTheme.css`, pre-V2 dashboard chart chrome |
| Semantic P/L colors | **Mostly aligned** | `--tt-positive` / `--tt-negative`; occasional emerald/rose utilities on trade cards |
| Typography scale | **Mixed** | `.tt-v2-*` on shell; legacy `text-blue-200` headings on older psychology/copy |
| Card padding / radius | **Mixed** | V2 canvases (`data-tt-*-v2`) vs legacy cards |
| Duplicate button styles | **Mixed** | `.tt-v2-btn-*` vs legacy `Button.tsx` variants |
| Charts | **Partial** | Chart CSS vars bridged; dashboard IMP-02 chart skin still hybrid |
| Skeletons / empty / error | **Per-page** | `app/components/ui/skeletons` + route-specific empty states — inconsistent density |
| Focus / disabled | **Improved on V2** | Verify on portaled modals each batch |

**Recommendation:** Consolidate **into existing V2 tokens** and `uiPrimitiveStyles` — **no new framework**, **no replacement** of `webAppearance` mechanism.

---

## 7. Native iOS reference (read-only)

**Use for:** section order, metric emphasis, P/L coloring (`SemanticColors.profit` / `loss`), grouped settings (`ExperienceButton` roles), sheet actions, loading feedback — **not** pixel parity on desktop.

| Area | iOS | Web Phase 3 intent |
|------|-----|-------------------|
| P/L display | Semantic profit/loss | Keep `--tt-positive` / `--tt-negative`; tabular nums |
| Dashboard | Grouped rows, metric strips | Multi-column desktop; same KPI priority |
| Settings | Grouped lists | Hash tabs + mobile home — align grouping labels |
| Trade detail | Owner journal sections | Respect `tradeDetail` V2 layout ownership |
| Social | Feed card density | Desktop width (see **PD-FEED-WIDTH**) |

---

## 8. Proposed visual direction (PO review)

Align with [10-web-v2-product-direction](./10-web-v2-product-direction.md):

- Premium trading terminal + clean social feed  
- Neutral surfaces, **restrained cyan** accent (dark), readable tables  
- Dense analytics on desktop; intentional single-column on phone web  
- **Avoid:** extra glass, gradient stacks, card-in-card nesting, decorative motion  

Preserve **three appearances** as distinct products (not token-collapsed).

---

## 9. Global shell assessment (no redesign yet)

| Area | Observation | Batch |
|------|-------------|-------|
| Sidebar expanded/collapsed | IMP-13B shipped; tooltips when collapsed — **P2-NAV-001** RTV | 1 |
| Nav grouping | Journal / Social / Tools clusters — icon duplication (Wallet/Trophy) **P2-NAV-003** | 1 |
| Active indicators | V2 sidebar — verify OG contrast **P2-NAV-002** | 1 |
| Top bar | Title resolution gaps **P3-NAV-001** | 1 |
| Mobile bottom nav | `MobileWebTabBar` — safe-area covered in mobile tests | 1 |
| Breakpoints | **768px** shell vs phone web; **1200px** desktop density themes | 1, 6 |
| Scroll ownership | Mixed page vs shell scroll — document per route in Batch 6 | 6 |

---

## 10. Page-by-page visual findings (by batch)

Cross-checked against [01-application-inventory](./01-application-inventory.md). **V2** = has `data-tt-*-v2` canvas or IMP pass. **Legacy** = material pre-V2 CSS.

### Batch 1 — Global design system & shared components

Shell, sidebar, tokens, primitives, modals, tabs, feedback, responsive layouts. **Backlog:** P2-NAV-*, P2-SET portaled modal tokens.

### Batch 2 — Trading journal & analytics

| Route | V2 | Focus |
|-------|----|-------|
| `/dashboard` | Partial | Chart chrome, toolbar density **IMP-02** |
| `/trades`, `/trade/[id]`, `/calendar` | V2 canvases | MobileWeb parity **IMP-03** |
| `/input`, edit flows | V2 entry | Form field consistency |
| `/scorecard` | V2 | Scope picker + tables |
| `/psychology/*` | V2 | Pro gate presentation |
| Copy trading UI | Mixed | Presentation only — **no rollup logic changes** |

**Backend:** Keep `dashboardAnalyticsV3`, `tradesList`, `calendarAnalyticsV2` consumers intact (**141 §19**).

### Batch 3 — Social & discovery

| Route | V2 | Focus |
|-------|----|-------|
| `/feed` | V2 | Width **PD-FEED-WIDTH**, clip cards **P2-FEED** |
| `/profile/[id]` | V2 | **P2-PR-001–010** integrated RTV |
| `/explore`, `/leaderboard` | V2 | Live traders row errors in console — visual only unless new functional defect filed |
| `/story/[id]`, `/reel/[id]` | Mixed | Viewer chrome |
| Post create | Modals | Portaled menu contrast |

### Batch 4 — Communication & livestreaming

| Route | Focus |
|-------|-------|
| `/messages`, `/messages/[id]` | Column layout **PD-MSG-COLS**; thread chrome |
| `/community`, `/room/[id]` | Room workspace **IMP-10**; glass theme debt |
| LiveKit broadcast/OBS | Lifecycle UI — **hotfix integrated**; live env still **BLOCKED** |
| `/notifications` | Activity V2 bootstrap UI |

**Realtime ownership:** Do not duplicate subscriptions when splitting presentation components (`UserProfileProvider`, messaging shells).

### Batch 5 — Extended tools & account

| Route | V2 | Focus |
|-------|----|-------|
| `/analytics/propfirm` | V2 | Desktop hero + rules cards |
| `/prop-firm-expenses`, `/withdrawals` | V2 | Ledger readability |
| `/analyst`, `/psychology/coach` | Partial | BFF/mock boundaries unchanged |
| `/backtest` | V2 | Slow hydrate — baseline capture workaround |
| `/vault`, `/settings` | V2 | **P2-SET-*** hash tabs |
| `/achievements`, onboarding, billing | Mixed | IMP-12 presentation |

### Batch 6 — Integrated polish & acceptance

Cross-page consistency, 768/1200/ultrawide, three appearances, a11y, **143** release gates, doc **138** matrix completion.

### Surfaces easy to overlook

`/search`, `/import`, `/csv-support`, `/help`, `/support`, `/whats-new`, `/affiliate/dashboard`, `/demo/*`, gate shells (onboarding, choose-plan), create FAB flows, portaled dropdowns, `DetailModalShell` at 768px.

---

## 11. Backend & interaction preservation

Phase 3 **must not** regress Phase 2 (**141 §19**, **143**):

- RPC consumers in `lib/backendV2/*` and page guards  
- Mutation invalidation matrices  
- Logout / account-switch cleanup  
- Entitlement gates  
- LiveKit broadcast session guards (**6cf23ee7**)

**Presentation components that own sensitive logic today (restructure only with care):**

| Area | Risk |
|------|------|
| `UserProfileProvider` | Session, profile hydrate, cache clear |
| `MessagesShell` / thread pages | Realtime + pagination |
| `dashboard/page.tsx` | V3 eligibility + chart data source |
| Trade room live hooks | Subscription refcount |
| Settings workspaces | Mutation guards (`settingsProfileSaveGuard`, trading rules) |

Separate **visual** findings from **functional** — file new defects with IDs; do not reopen Batch 1–4 backend audits.

---

## 12. Outstanding production acceptance (unchanged)

Carried from **142** / **143** — **not resolved** by Phase 3 prep:

| Requirement | Owner |
|-------------|--------|
| Dual-session messaging / realtime RTV | PO + staging fixtures |
| Full doc **138** browser matrix | PO |
| Extended-tool functional acceptance | PO |
| Authorized LiveKit broadcast | External |
| Native TestFlight parity | Native QA |
| Production migrations (I2-003 B01/B02, …) | DBA / PO |
| PD-FLAGS-PROD + MF-001 analytics ON | PO |
| Merge hotfix to **release** branch | Eng |

---

## 13. Phase 3 visual acceptance checklist (per batch)

Each implementation batch must include:

- [ ] Before/after screenshots (this baseline + delta folder)  
- [ ] Light, dark, OG on affected routes  
- [ ] Sidebar expanded + collapsed (desktop)  
- [ ] Mobile 390 (and tablet if layout changes)  
- [ ] Loading / empty / error where applicable  
- [ ] Keyboard focus on primary actions  
- [ ] No new Supabase calls / subscriptions (spot-check network)  
- [ ] `npm run test:backend-v2` + relevant route tests (clean env)  
- [ ] `npx tsc --noEmit`  
- [ ] `TRADETRAXS_ENV=staging npm run build`  
- [ ] PO sign-off before next batch  

---

## 14. Six-batch roadmap & execution order

```mermaid
flowchart LR
  B1[Batch 1 Shell and tokens]
  B2[Batch 2 Journal]
  B3[Batch 3 Social]
  B4[Batch 4 Comms Live]
  B5[Batch 5 Tools Account]
  B6[Batch 6 Polish RTV]
  B1 --> B2
  B1 --> B3
  B2 --> B6
  B3 --> B6
  B4 --> B6
  B5 --> B6
```

| Order | Batch | Depends on | Primary IMP / backlog |
|-------|-------|------------|------------------------|
| 1 | Global DS & shell | — | IMP-01.x, IMP-13B, P2-NAV |
| 2 | Journal | Batch 1 | IMP-02, IMP-03, IMP-03E |
| 3 | Social | Batch 1 | IMP-14, S2 pages |
| 4 | Comms / live | Batch 1 | IMP-10, messages PD-MSG |
| 5 | Tools / account | Batch 1 | IMP-12, IMP-16, E2 presentation |
| 6 | Polish & acceptance | 2–5 | **138**, cross-route, a11y |

**Parallel track:** production migration / flag rollout (**not** Phase 3 visual team unless PO directs).

---

## 15. Proposed shared-component standards

| Primitive | Standard |
|-----------|----------|
| Buttons | `.tt-v2-btn-primary` / `secondary` / `ghost` or `uiPrimitiveStyles` |
| Cards | `.tt-v2-card` / page `data-tt-*-v2` scope |
| Inputs | `.tt-v2-input`; no raw `bg-white/5` on new work |
| Modals | Token surfaces via appearance bridge; test portaled content in **light** |
| Metrics | `.tt-v2-metric` + `--tt-positive` / `--tt-negative` |
| Tables | Tabular nums, sticky headers on desktop only |
| Spacing | 4px grid from V2 spacing tokens |

---

## 16. Product decisions requiring approval

| ID | Topic |
|----|--------|
| **PD-NAV** | Sidebar information architecture (already shipped — confirm) |
| **PD-FEED-WIDTH** | Max content width on feed |
| **PD-MSG-COLS** | Inbox + thread column layout |
| **PD-FLAGS-PROD** | Production Backend V2 rollout (backend) |
| **PD-RITHMIC** | Web Rithmic scope (MF-019) |
| Appearance default | Dark default remains — confirm for new users |

---

## 17. Deliverables index (P3-000)

| # | Deliverable | Location |
|---|-------------|----------|
| 1 | Preparation report | **This doc (144)** |
| 2 | Checkpoint / worktree | §2 |
| 3 | Staging config | §4 + `phase3-backend-v2-flags.env.example` |
| 4 | Visual baseline | [`visual-baseline/p3-000/`](./visual-baseline/p3-000/) |
| 5 | Design-system findings | §6 |
| 6 | Shell assessment | §9 |
| 7 | Page findings | §10 |
| 8 | Visual direction | §8 |
| 9 | Component standards | §15 |
| 10 | Six-batch roadmap | §14 |
| 11 | Dependencies / order | §14 diagram |
| 12 | PO decisions | §16 |
| 13 | Acceptance checklist | §13 |
| 14 | Production acceptance register | §12 |

---

## 18. Next step

**Product-owner review** of baseline screenshots and §8 direction → authorize **Phase 3 Batch 1** (global design system & shell) on `phase3/visual-refinement`.

**Do not implement Batch 1 until approved.**

---

## 19. Checkpoint (P3-000)

| Field | Value |
|-------|-------|
| Branch | `phase3/visual-refinement` |
| Commit | *(after P3-000 doc commit — see `git log -1`)* |
| Phase 2 worktree | Untouched |
| Push | **Not performed** |