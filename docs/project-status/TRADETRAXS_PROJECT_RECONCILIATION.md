# TradeTraxs — project reconciliation and recovery audit

**Audit date:** 2026-12-30  
**Auditor mode:** Read-only — no merges, resets, deploys, or destructive actions  
**Repository:** `/Users/TradeTraxs/Developer/trade-journal`  
**Companion:** [`CURRENT_STATUS.md`](./CURRENT_STATUS.md) (living baseline)

---

## 1. Executive summary

TradeTraxs web production is **stable and identifiable**: GitHub `main`, local `main`, and Vercel production all align on commit **`d40b07ee`** (2026-12-24). No commits have landed on `origin/main` since then. Vercel’s latest production deployment timestamp matches that commit within seconds.

The confusion comes from **three parallel realities**:

1. **A large uncommitted working tree on `main`** (admin modernization, dashboard/appearance tweaks) that is neither on GitHub nor deployed.
2. **Many stale local branches** (preservation, RC, staging) that are entirely **behind** `main` and no longer represent forward work — except four branches with 1–3 unique commits not merged to `main`.
3. **Reported ChatGPT Atlas work (Dec 29 mobile dashboard)** — **no verifiable artifact** in GitHub, this repository, or a Spotlight search for `TradeTraxs-Mobile-Dashboard-Fix-20261229.zip`.

**Recommended path forward:** Treat **`d40b07ee`** as production baseline; **`main`** as the only integration branch; run **Stage A reconciliation** to preserve uncommitted admin work in a named branch/commit before any further feature work; obtain or discard Atlas deliverables explicitly; then **Stage B** manual verification of mobile dashboard equity on production.

---

## 2. Current Git and workspace state

### 2.1 Repository location and HEAD

| Item | Value |
|------|--------|
| Repo root | `/Users/TradeTraxs/Developer/trade-journal` |
| Current branch | `main` |
| HEAD | `d40b07ee` — *Production web: unified feedback, social trade parity, and live room polish.* |
| `origin/main` | `d40b07ee` (in sync after `git fetch`) |
| Unpushed commits | **None** |
| Unpulled commits | **None** |

### 2.2 Worktrees

| Path | Branch | Commit |
|------|--------|--------|
| `/Users/TradeTraxs/Developer/trade-journal` | `main` | `d40b07ee` |

No additional git worktrees. A prior `trade-journal-phase3-data-parity` worktree path **does not exist** on disk (branch `work/phase3-data-parity` still exists locally but is **181 commits behind** `main`).

### 2.3 Other local copies

| Path | Notes |
|------|--------|
| `/Users/TradeTraxs/Developer/_checkpoints/trade-journal-main-deploy-pre-ff-5579a560-20261217T1901Z` | Checkpoint snapshot directory (not a worktree) |

### 2.4 Local branches (28)

All listed local branches except those in §2.6 are **strictly behind** `main` (0 ahead). Notable names:

- **Preservation / RC:** `backup/*`, `preserve/rc-001-*`, `release/*`, `release/web-candidate-20261218-local` (2 behind `main`)
- **Feature lanes:** `web-modernization`, `phase2/backend-integration`, `phase3/visual-refinement`, `backend-v2-rpc`, `ios-app`, `staging`
- **Work branches:** `work/web-onboarding-*`, `work/web-billing-improvements-20261217`, `work/phase3-data-parity`

### 2.5 Remote branches (not checked out locally)

`origin/checkpoint-dashboard-ui`, `origin/recovery-branch`, `origin/release/prod-20261220-candidate`, `origin/security-hardening`, `origin/stabilization-phase-1` — each **behind or divergent** from current `main`; treat as **archival** until diffed if needed.

### 2.6 Branches with commits not on `main`

| Branch | Ahead | Unique commits (summary) | Relevance |
|--------|-------|---------------------------|-----------|
| `hotfix/browser-broadcast-source-switch` | 1 | Screen share during source selection | May be worth cherry-pick; not deployed |
| `preserve/rc-001-phase3` | 3 | Phase 3 visual + staging fixture/P3 WIP | **Superseded** by `main` |
| `preserve/rc-001-web-primary` | 1 | Web modernization WIP checkpoint | **Superseded** |
| `release/finalization-rc1` | 1 | Docs: staging validation | **Superseded** |

### 2.7 Working tree

- **34 modified tracked files** (~3.3k insertions, ~4.8k deletions) — dominated by **admin pages** and supporting `lib/admin*`.
- **Untracked:** `app/components/admin/`, many `lib/admin*.ts`, validation screenshots, `docs/web-modernization/ADMIN_SYSTEM_MODERNIZATION_AUDIT.md`, analytics JSON fixture.
- **Themes:** Admin modernization; dashboard chart/appearance; minor gates (`profileOnboardingGate`, `subscriptionAccess`, `useDesktopAppShell`).

### 2.8 Stashes (3)

| Stash | Branch context | Description |
|-------|----------------|-------------|
| `stash@{0}` | `release/web-candidate-20261218-local` | validation-screenshots-pre-prod-deploy |
| `stash@{1}` | `main` | pre-ff-5579a560 preserved in `_checkpoints` |
| `stash@{2}` | `main` | Backup before dashboard rollback |

**Do not drop** without explicit approval.

---

## 3. Production deployment baseline

### 3.1 Vercel production

| Field | Value |
|-------|--------|
| Project | `ascendlyautomations-projects/tradetraxs` |
| Latest production deployment | `tradetraxs-57gyax8dp-…` — **Ready**, target **production** |
| Created | **2026-12-24 13:38:30 EST** |
| Public aliases | `tradetraxs.com`, `www.tradetraxs.com`, `tradetraxs-git-main-…` |
| Inferred git SHA | **`d40b07ee`** (commit authored 2026-12-24 13:38:22 EST) |

Vercel CLI `inspect` did not surface a `meta.githubCommitSha` field in output; correlation is by timestamp and unchanged `main`.

### 3.2 Production environment flags (names only)

The following **`NEXT_PUBLIC_BACKEND_V2_*`** keys exist on **Production** (values are configured in Vercel; not reproduced here):

`SESSION`, `DASHBOARD`, `FEED`, `MESSAGES`, `PROFILE`, `ROOMS`, `ROOM_PRESENCE`, `MESSAGE_THREADS`, `PROP_FIRM`.

This indicates production is **not** running code-default flags only — many Backend V2 paths are env-enabled on production. Exact enablement is encoded in Vercel; compare staging vs production in Stage A using the Vercel dashboard or `vercel env pull` into a **gitignored** file.

Supabase URL/anon key names are present on Production/Preview/Development. Sensitive keys (service role, APNs, Apple signing) are marked Sensitive.

### 3.3 Staging

Staging Supabase project ref documented in `.env.local.example` as `vasclfbyzwlhngbiwiaq` with `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1` for safe local dev. **Live staging schema/migrations were not queried** in this audit.

### 3.4 Native iOS

- Xcode project files report **`MARKETING_VERSION = 1.1`**.
- `ios-app` branch tip `a6c3402c` is **414 commits behind** `main` — native source in repo does **not** track web release cadence.
- **App Store live build SHA** — **not verified** in this audit.

---

## 4. Recent development timeline (2025-12-15 onward)

All commits below are on ancestral history leading to `d40b07ee` unless noted.

| Date | Author | Milestone |
|------|--------|-----------|
| 2025-12-15 | Nick Rivard-Lentz | `backup/dec-14-2026` documents comprehensive system audit |
| 2025-12-17–18 | Nick / Cursor | Web RC integration: mobile shell Phases 0–6, presentation layer A–D, billing/onboarding branches merged locally |
| 2025-12-20 | Nick | Unified RC merge to main line; TraxPro gates, walkthrough, check-in/psychology release |
| 2025-12-22–23 | Nick / Grok Build | Affiliate system, appearance phases 1–3, backtest/support/settings polish |
| 2025-12-24 07:37 | Nick | `8188d92a` — Release B messaging schema compat, analytics scope, V2 polish |
| 2025-12-24 13:38 | Nick | **`d40b07ee`** — production polish; **current production** |
| 2025-12-25 – 2025-12-30 | — | **No commits** on `origin/main` |
| 2025-12-30 | Cursor audit | Uncommitted admin + dashboard work on local `main` |

Co-authored-by `cursoragent@cursor.com` appears frequently on Dec 20–24 GitHub commits — Cursor sessions, not Atlas-specific attribution.

---

## 5. Atlas work investigation

### 5.1 Scope requested

Dec 29 mobile dashboard: equity curve blank, iOS-style consolidation, Feed/Profile/Trades consistency, zip `TradeTraxs-Mobile-Dashboard-Fix-20261229.zip`.

### 5.2 Findings (evidence-based)

| Question | Result |
|----------|--------|
| Commits to GitHub after Dec 24? | **No** — `origin/main` tip remains `d40b07ee` |
| Commits on any branch after Dec 24 exclusive of main? | **None found** in `git log --since=2025-12-24` beyond main’s own history |
| Zip on disk? | **Not found** (`find`, `mdfind`, workspace search) |
| Repo references to `20261229` or Atlas? | **None** in source/docs |
| Agent transcripts | No `20261229` / Mobile-Dashboard-Fix matches |
| Equivalent work in `main`? | **Substantial mobile dashboard** already landed Dec 18–24 (`ef2eeed6`, Phase 5 mobile dashboard, `MobileWebDashboard*` components, `DashboardCharts` mobile path) |

### 5.3 Conclusion

Atlas Dec 29 work is **unverified**. It may exist only outside this repo (Atlas chat export, Downloads on another machine, or uncommitted local edits since lost). **Do not assume** it fixes equity curve until a patch is located or behavior is reproduced on `d40b07ee` production.

### 5.4 Mobile equity curve — static analysis (production code)

Mobile equity renders when:

1. `showEquity` is true (user gear / dashboard settings),
2. `deferredSectionsReady` is true,
3. `DashboardStatsGrid` passes `mobileEquitySlot` → `DashboardEquityCurve` `variant="mobile"`.

Empty states when `data.length === 0` or non-balance mode with `totalTrades === 0`. Chart content waits for `ChartWhenSized` (`rect.width/height > 0`) — a **zero-size parent** can yield a **blank chart area** (not an error UI). Gear toggle off hides the block entirely.

**Atlas “fix” status:** Cannot confirm without artifact or deploy.

---

## 6. Branch and worktree reconciliation matrix

| Branch / artifact | vs `main` | Integrated? | Action recommendation |
|-------------------|-----------|-------------|------------------------|
| `main` @ `d40b07ee` | — | Production | **Keep** — integration branch |
| Uncommitted admin WIP | +34 files | No | **Preserve** → topic branch + commit (Stage A) |
| `release/web-candidate-20261218-local` | −2 | Merged via Dec releases | Archive label only |
| `backup/*`, `staging*` | −197 to −406 | Superseded | Keep as remote/local tags **30d** then prune after approval |
| `web-modernization`, `phase2/*` | −208 to −219 | Superseded | Archive |
| `ios-app` | −414 | Diverged native lane | Reconcile on dedicated ios release process |
| `hotfix/browser-broadcast-source-switch` | +1 | No | Review cherry-pick |
| `work/phase3-data-parity` | −181 | Partial docs/tests on branch | Merge only after diff vs current analytics |
| Stashes (3) | — | Unknown | Inspect content before drop |
| `_checkpoints/...20261217` | old | Snapshot | Keep until reconciliation done |

---

## 7. Local vs GitHub vs production comparison

| Content | Local `main` commit | GitHub | Production Vercel |
|---------|---------------------|--------|-------------------|
| Core web app through Dec 24 | `d40b07ee` | `d40b07ee` | `d40b07ee` (inferred) |
| Admin modernization | Working tree | ❌ | ❌ |
| Dashboard preference discovery removal | Working tree | ❌ | ❌ |
| Atlas Dec 29 patch | ❌ | ❌ | ❌ |
| Broadcast screen-share hotfix | branch only | ❌ | ❌ |

---

## 8. Web application architecture map

### 8.1 Entry and layouts

```
app/layout.tsx
  ├─ minimal public routes → MinimalPublicRootLayout
  └─ default → AppRootLayout.tsx
        ├─ globals + web-v2-appearance + presentation-layer CSS
        ├─ Providers: UserProfile, BillingEntitlement, TraxPro, GettingStarted, Vault
        ├─ WebAppearanceController + PreferencesSync
        ├─ ContextualTourRoot, ProductAnalyticsBridge
        └─ AppChrome → platform/PlatformChrome.tsx
              ├─ Native iOS → NativeIosAppChrome (no web navbar on tab roots)
              └─ Web → WebAppChrome (desktop sidebar @1024px+ OR mobile navbar/tab bar)
```

### 8.2 Authentication and session

- **Supabase Auth** via `UserProfileProvider`, server routes, `app/login`, `app/auth/native-callback`.
- **Gates:** `OnboardingGateShell`, `SubscriptionGateShell`, `BannedAccountShell`, `FreePlanAccountSlotShell`.
- **Admin:** `lib/adminPath.ts`, `useAdminPageAccess`, server admin RPCs (not exercised in audit).

### 8.3 Responsive shells

| Viewport | Shell | Breakpoint |
|----------|-------|------------|
| Desktop authenticated | Sidebar + `PlatformNavbar` hidden when `useDesktopAppShell()` | `lg` / 1024px (`DESKTOP_APP_SHELL_MEDIA`) |
| Mobile web | Top navbar + bottom tab bar + hamburger overlay | `max-width: 1023px` |
| Native iOS | Tab roots without web navbar; separate chrome hosts | `usePlatformPresentation().isNativeIos` |

### 8.4 Routing

124 `page.tsx` routes under `app/` — trading core under `(app)/`, utilities at top level (`calendar`, `settings`, `import`), marketing under `(marketing)/`, admin under `admin/`.

### 8.5 Data loading

- **Backend V2:** `lib/backendV2/*` bootstraps per route; flags in `lib/backendV2/flags.ts` (feed + messages default **ON** in code; production overrides via env).
- **Legacy:** Direct Supabase client queries still present where flags off.
- **Caching:** Route-specific caches + invalidation helpers in `lib/backendV2/*Cache*`.

### 8.6 Appearance

- `html[data-tt-appearance]` semantic tokens (`--tt-*`).
- Boot script inline in layout; cloud sync via `WebAppearancePreferencesSync`.
- Custom presets + built-in gallery modes (Dec 23–24 migrations on main).

### 8.7 Monetization

- `BillingEntitlementProvider`, `ProUpgradeProvider`, Stripe/Apple API routes.
- `lib/subscriptionAccess.ts`, TraxPro gates and preview banners.

---

## 9. Duplicate implementation inventory

| Domain | Implementations | Active on desktop | Active on mobile web | Legacy? | Retain |
|--------|-------------------|-------------------|----------------------|---------|--------|
| App chrome | `WebAppChrome` sidebar vs mobile navbar/tab bar vs `NativeIosAppChrome` | Sidebar | Tab + hamburger | — | All three (by platform) |
| Dashboard analytics | `DashboardDesktopTerminal` + V2 hero vs `DashboardCharts` + `MobileWebDashboard*` | V2 terminal `hidden lg:flex` | `DashboardCharts` / `DashboardMobileProTabs` | Pre-V2 classes `tt-dash-hide-desktop-v1` | Consolidate mobile to single path; desktop V2 is canonical |
| Dashboard data | Backend V2 dashboard bootstrap vs legacy trade queries | Flag-dependent | Same | Legacy when `NEXT_PUBLIC_BACKEND_V2_DASHBOARD` off | Enable V2 on prod (already env-set) + remove legacy after parity RTV |
| Feed / messages | Backend V2 bootstrap vs legacy | V2 default ON | V2 default ON | Legacy fallback | Keep fallback until telemetry clean |
| Appearance | `web-v2-appearance.css` vs residual hardcoded utilities | Tokens | Tokens | Scattered legacy colors | Continue token migration |
| Admin UI | **Committed** legacy admin pages vs **local** modernized admin | Local WIP only on disk | N/A | Old production admin | Complete WIP merge |
| Trade rooms voice/broadcast | Web LiveKit hosts + mobile compact cards | Both | Mobile-specific hosts | — | Intentional layering |
| Psych / scorecard / calendar | V2 toolbars + presentation scope | Yes | `max-lg` layouts | Old modals partially removed | V2 |

---

## 10. Feature readiness matrix (summary)

**Legend:** **C** complete/stable at code level · **P** functional, needs polish · **I** incomplete · **B** broken/regressed (known) · **V** requires manual verification · **L** legacy/redundant

| Area | C/P/I/B/V | Desktop | Mobile web | iOS parity | Notes |
|------|-----------|---------|------------|------------|-------|
| Auth, login, reset | V | P | P | C | OAuth + native callback |
| Onboarding, choose-plan, trial | V | P | P | V | Walkthrough v3 on main |
| Dashboard | V | P | V | V | Mobile equity issue reported; code paths exist |
| Trades, trade detail, input | V | P | P | V | Mobile filter sheet Dec 18 |
| Calendar | V | P | P | V | Native-style day cell on phone |
| Scorecard, rules | V | P | P | V | TraxPro gates |
| Psychology analytics/coach | V | P | P | V | |
| Prop firm | V | P | P | V | `propFirm` RPC flag |
| Withdrawals, expenses, payouts | V | P | P | V | |
| Backtest | V | P | P | — | Dec 23–24 compact layout |
| AI Analyst | V | P | P | V | Entitlement guards |
| CSV import, brokers | V | P | P | V | Broker security phases documented |
| Copy trading | V | P | P | V | |
| Feed, create, stories | V | P | P | V | Reels/stories tests exist |
| Profile, explore, search | V | P | P | V | |
| Messages, rooms, voice | V | P | P | V | Release B private media gated |
| Leaderboard, achievements, activity | V | P | P | V | |
| Notifications | V | P | P | V | |
| Settings, appearance | V | P | P | V | Custom editor Dec 24 |
| Billing, affiliate | V | P | P | V | Affiliate Dec 22–23 |
| Admin | I/V | L (prod) / P (local WIP) | — | — | **Large local-only modernization** |
| Marketing, legal, demo | C/V | C | C | — | Demo mode separate |

Prior matrix in `docs/audit/FEATURE_STATUS_MATRIX.md` references **`backup/dec-14-2026`** and production `8a680853` — **outdated** relative to `d40b07ee`.

---

## 11. Mobile web consistency assessment

### 11.1 What exists today (on `main`)

- **Dedicated mobile components:** `app/components/mobile/**` (dashboard, messages, trade rooms, touch/foundation CSS).
- **Shared business logic:** `lib/mobileWeb*.ts` breakpoint **`1023px`** aligned with Tailwind `max-lg`.
- **Dashboard:** Native-style KPI strip (`MobileWebDashboardHero`, metric chips), equity via shared `DashboardEquityCurve` `variant="mobile"`, Pro tabs via `DashboardMobileProTabs`.
- **Navigation:** `lib/mobileWebTabBar.ts`, hamburger bridge, in-app history back rules.

### 11.2 Competing patterns still present

- Desktop dashboard V2 columns (`tt-dash-v2-main hidden lg:flex`) coexist with mobile `DashboardCharts` — intentional split, not duplicate data pipelines.
- Some routes still use desktop-adapted layouts at tablet widths — Phase 6 reports noted Explore handoff at 1023/1024.

### 11.3 Consolidation strategy (safe, post-reconciliation)

1. Freeze desktop V2 terminal as canonical ≥1024px.
2. Route all `<1024px` dashboard analytics through `DashboardCharts` + `MobileWebDashboard*` only.
3. Delete remaining `tt-dash-hide-desktop-v1` legacy blocks only after visual RTV.
4. Do not fork equity calculations — fix presentation/sizing only.

### 11.4 Equity curve blank

See §5.4. **Production code includes mobile equity** when `showEquity` is on. Reconcile Atlas only if a patch is found; otherwise debug with device metrics, gear settings, and network trade load on production.

---

## 12. Modernization initiative status

| Initiative | Status on `d40b07ee` | Deployed? | Notes |
|------------|----------------------|-----------|-------|
| Web V2 modernization | Merged Dec 18–20 RC | Yes | Presentation phases A–D on main |
| Production Release A / B | A earlier; B client compat in `8188d92a` | Partial | Private media needs DB + flags |
| Security hardening | `origin/security-hardening` branch stale | Partial | `docs/audit/SECURITY_STATUS_MATRIX.md` Dec-era |
| Backend V2 rollout | Broad prod env flags set | Yes (web) | Native parity separate |
| Onboarding / walkthrough | 17-step catalog v3 | Yes | |
| Getting Started | Coordinated with tour | Yes | |
| Custom appearance | Built-in + custom presets | Yes | Migrations on main |
| Dashboard charts / symbol layout | V2 + mobile components | Yes | Local uncommitted tweaks |
| Admin modernization Phases 1–6 | **Local WIP only** | No | Not on GitHub |
| Mobile web Phases 0–6 | Documented Dec 18 | Yes | Acceptance report not “release ready” |
| Dec 29 Atlas mobile pass | **Not found** | No | |

---

## 13. Security and compatibility findings (static)

- **AuthZ:** Admin paths gated client-side + server RPC patterns; local admin WIP must preserve guards (`useAdminPageAccess`).
- **Entitlements:** `requireAIFeatureEntitlement` and billing providers; Release A fail-closed patterns remain in API routes (spot-checked via audit docs, not full rescan).
- **RLS / migrations:** Not executed against live DB. Migration files on `main` include Dec 2026 appearance and affiliate adjustments.
- **Messaging Release B:** Client selects columns conditional on `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA`; production flag presence **not confirmed** by name in truncated `vercel env ls` output.
- **Runtime isolation:** `.env.local.example` documents staging project ref + production block — verify local `.env.local` matches intent (values not read in audit).
- **iOS vs web:** `ios-app` branch lag risks schema/RPC mismatch for native builds against production Supabase.

No evidence in **uncommitted** diff of deliberate security **reverts**; admin diff is predominantly UI.

---

## 14. Test and build results (2026-12-30, local `main` + working tree)

| Check | Result | Notes |
|-------|--------|-------|
| `npx tsc --noEmit` | **Pass** | On current tree including uncommitted |
| `npm run build` | **Pass** | ~34s; `.next` produced **~19 GiB** ⚠️ |
| `npm run lint` | **Fail noise** | 1490 issues; many in `third_party/rithmic` samples |
| `npm run test:backend-v2` | **375/376 pass** | `lib/roomMessageSelect.test.ts` — `ERR_MODULE_NOT_FOUND` |
| `npm run test:phase-h1` | **39/39 pass** | |
| Sample tests (`admin*`, `mobileWebDashboard`) | **Pass** | |
| Playwright / E2E | **Not run** | Per audit restrictions |
| Xcode / iOS tests | **Not run** | Per project rules |

---

## 15. Recommended source of truth

| Role | Recommendation |
|------|----------------|
| Production baseline | Tag `d40b07ee` as `prod-baseline-2026-12-24` (after approval) |
| Integration branch | **`main` only** |
| Development | Short-lived `work/<topic>-YYYYMMDD` branches; merge to `main` via PR |
| Preservation | Stop creating `backup/*` branches; use tags on `main` |
| Worktrees | **One** primary; add second only for isolated experiments with user approval |
| Status docs | Update `CURRENT_STATUS.md` on every merge/deploy |
| Atlas / external AI | Require GitHub PR or committed patch zip in `docs/external-patches/` |

---

## 16. Safe reconciliation plan (do not execute until approved)

### Phase 0 — Inventory (done)

This document.

### Phase 1 — Preserve local WIP

1. Create branch `work/admin-modernization-20261230` from current `main` (includes WIP).
2. Commit admin + dashboard changes with structured message — **or** split admin vs dashboard commits.
3. Push branch to `origin` for backup (when approved).

### Phase 2 — Atlas

1. User provides zip or patch if it exists.
2. Diff against `main` / `app/components/mobile/dashboard/*`.
3. Cherry-pick applicable hunks; reject duplicate/conflicting work.

### Phase 3 — Branch hygiene

1. List branches with `git branch --merged main` — candidates to delete **after** 30-day backup.
2. Cherry-pick `70adea02` if broadcast fix still needed.
3. Document `ios-app` rebase strategy separately from web.

### Phase 4 — Deploy alignment

1. After RTV, promote `main` tip via Vercel production deploy.
2. Update `CURRENT_STATUS.md` + migration runbook if SQL changed.

### Phase 5 — Environment matrix

Export staging vs production **flag names and presence** (not secrets) into `docs/ops/ENV_MATRIX.md`.

---

## 17. Prioritized completion roadmap

### Stage A — Reconciliation

| ID | Task | Pri | Blocks release | Complexity | Acceptance |
|----|------|-----|----------------|------------|------------|
| A1 | Commit/push admin WIP branch | P0 | Yes | M | All admin files in git; CI green |
| A2 | Tag `prod-baseline-2026-12-24` @ `d40b07ee` | P0 | No | S | Tag exists on remote |
| A3 | Locate or waive Atlas Dec 29 patch | P0 | Maybe | S | Written decision + artifact or N/A |
| A4 | Refresh `docs/audit/RELEASE_READINESS.md` baseline SHA | P1 | No | S | Docs match `d40b07ee` |
| A5 | Prune/label stale branches (no delete without approval) | P2 | No | M | Matrix in CURRENT_STATUS |

### Stage B — Critical functionality

| ID | Task | Pri | Blocks release | Complexity | Acceptance |
|----|------|-----|----------------|------------|------------|
| B1 | Reproduce mobile equity blank on prod `d40b07ee` | P0 | Yes | M | Root cause doc |
| B2 | Fix `roomMessageSelect.test.ts` module error | P1 | No | S | `test:backend-v2` green |
| B3 | Cherry-pick broadcast hotfix if still broken | P1 | Maybe | S | Manual broadcast RTV |
| B4 | iOS branch lag assessment vs prod API | P1 | Yes (iOS ship) | L | TestFlight against prod |

### Stage C — Web consistency

| ID | Task | Pri | Blocks release | Complexity | Acceptance |
|----|------|-----|----------------|------------|------------|
| C1 | Merge admin modernization to `main` | P1 | For admin ops | L | Admin RTV checklist |
| C2 | Mobile dashboard RTV matrix (signed-in) | P1 | Yes | M | `MOBILE_WEB_FINAL_ACCEPTANCE` gaps closed |
| C3 | Remove legacy `tt-dash-hide-desktop-v1` after RTV | P2 | No | M | No visual regressions |

### Stage D — Customer and business readiness

| ID | Task | Pri | Blocks release | Complexity | Acceptance |
|----|------|-----|----------------|------------|------------|
| D1 | Release B DB + private media flag alignment | P1 | For feature | L | Staging soak |
| D2 | Affiliate Apple redemption gaps (per audit) | P2 | Maybe | M | Docs + RTV |
| D3 | Entitlement parity web/iOS | P1 | Yes | L | Subscription test matrix |

### Stage E — Final validation and release

| ID | Task | Pri | Blocks release | Complexity | Acceptance |
|----|------|-----|----------------|------------|------------|
| E1 | Authenticated Playwright smoke (presentation config) | P1 | Yes | M | CI artifact |
| E2 | Staging migration replay | P0 | Yes | L | Manifest match prod |
| E3 | Production deploy + smoke | P0 | Yes | S | `CURRENT_STATUS` updated |

**Post-launch deferrable:** lint cleanup in `third_party/`, placeholder iOS tabs (achievements/streaks), explore marketing glass styling.

---

## 18. Future development workflow (solo developer)

1. **`main` = shippable** — always deployable; feature flags guard risky backend switches.
2. **One active topic** — `work/<name>-YYYYMMDD` branch; delete after merge.
3. **External AI (Atlas, etc.)** — must open PR to GitHub or drop patch under `docs/external-patches/` with date; no “download only” workflow.
4. **Before coding** — read `CURRENT_STATUS.md` (production SHA, active branch).
5. **After coding** — update `CURRENT_STATUS.md`; run `tsc` + targeted tests; avoid `npm run build` unless releasing (`.next` size).
6. **Deploy** — Vercel production from `main` only; record deploy ID in `CURRENT_STATUS.md`.
7. **iOS** — release from `ios-app` or dedicated mobile branch with explicit merge from web API contracts.

---

## 19. Outstanding uncertainties

1. **Exact Vercel ↔ git SHA** — inferred by timestamp, not `meta` field in CLI output.
2. **Atlas Dec 29 deliverable** — existence and contents unknown.
3. **Mobile equity blank** — not reproduced; could be user settings, data, CSS, or device-specific.
4. **Production Backend V2 flag decode** — env values appear as bundled tokens in CLI listing; effective per-flag booleans not decoded here.
5. **Live App Store iOS build** vs `MARKETING_VERSION 1.1` source.
6. **Supabase migration state on production** vs `supabase/migrations` on `main` — not queried.
7. **Whether uncommitted admin WIP is complete** or mid-phase — requires author review.

---

## Appendix A — Uncommitted file groups (summary)

| Group | Paths |
|-------|--------|
| Admin pages | `app/admin/**/*.tsx` |
| Admin components | `app/components/admin/**` (untracked) |
| Admin libs | `lib/admin*.ts` (untracked) |
| Dashboard | `app/(app)/dashboard/page.tsx`, `DashboardAnalytics.tsx`, `DashboardSessionChart.tsx`, CSS |
| Appearance/settings | `Appearance*`, `CustomAppearanceEditor`, `settingsV2*`, chart palette derivation |
| Config | `package.json` (script tweaks) |

---

## Appendix B — Storage note

`.next` after audit build: **~19 GiB** (exceeds 3 GiB warning). Consider `rm -rf .next` when not actively building, after user approval.

---

*End of audit. Await approval before reconciliation or implementation.*