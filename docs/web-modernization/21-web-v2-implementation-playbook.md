# Web V2 Implementation Playbook

**Status:** **Canonical methodology** for all authenticated page modernizations (IMP-03+)  
**Supersedes:** Ad-hoc per-IMP instructions only where this document is more specific; [00-protection-rules](./00-protection-rules.md) and [07-implementation-guardrails](./07-implementation-guardrails.md) remain authoritative for paths and approvals.

---

## Three-pass program strategy (approved 2025-11-30)

| Pass | Goal | Exit criteria |
|------|------|---------------|
| **Pass 1** | Redesign + functionality | Substantially improved layout; essential features work; native parity **or** explicit deferrals documented; appearance system applied |
| **Pass 2** | Consistency + refinement | Cross-page spacing, component dimensions, motion, responsive polish, three appearances |
| **Pass 3** | Performance + release | Numeric RTV, data-path modernization, caching/RT, security/entitlement regression, release gates |

**Do not defer:** correctness, security, broken navigation, entitlement mistakes, inaccessible controls. **May defer:** minor spacing, chart height polish, animation (document in [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md)).

**Product doctrine:** [10-web-v2-product-direction](./10-web-v2-product-direction.md) — iOS V1.1 is the **floor**, desktop improvement is the **objective**.

---

## Mandatory workflow

### Stage 1 — Component-level preflight

**Before implementation:**

1. Read native iOS page (views, view models, section builders, coordinators).
2. Build a **component inventory** (not feature titles): each chart, KPI, control, empty state, sheet, browse/drilldown destination.
3. Record per component: metrics, data source, scope filters, timestamp semantics, interactions, entitlement, empty/insufficient states.
4. Inspect current web: routes, hooks, entitlements, web-only features worth keeping.
5. List protected dependencies ([07-protected-dependency-registry](./07-protected-dependency-registry.md)).
6. File preflight doc: `docs/web-modernization/{NN}-imp-{id}-{page}-preflight.md`.

**Rule:** Same chart title ≠ parity. Compare aggregation, buckets, gates, and browse behavior.

### Stage 2 — Layout and architecture planning

**Before layout code:**

1. Measure **content width** with sidebar expanded **and** collapsed (not raw viewport).
2. Define responsive grid/flex, `min-width: 0`, chart container height strategy (`ChartWhenSized`, fixed hero embeds, mosaic min/max).
3. Identify conflicting legacy CSS (global canvas rules, `h-36`, hardcoded surfaces).
4. Choose reuse vs replace per component; define desktop enhancements that preserve iOS hierarchy.
5. Plan shared data shapes for desktop + mobile presenters.

**Avoid** new preview routes unless PO requests.

### Stage 3 — Implementation

- Use [11-web-v2-design-system](./11-web-v2-design-system.md) semantic tokens only; no new hardcoded theme colors.
- Minimal diff; no unrelated refactors; no shell/sidebar/header changes without explicit IMP.
- Preserve data contracts, entitlements, and workflows outside scope.
- Extract chart-specific aggregation when shared timestamp helpers would break unrelated analytics (dashboard lesson: `dashboardChartBuckets.ts`).
- Wire **all viewports** when adding interactions (desktop + mobile wrappers).

### Stage 4 — Verification

| Layer | Required |
|-------|----------|
| Build | `npm run build` (report pass/fail; unrelated failures do not excuse skipping per-file checks below) |
| **TypeScript** | `npx tsc --noEmit` — **must** show **no errors** in touched `.ts`/`.tsx` paths for the IMP (grep `tsc` output or run project check before marking complete) |
| Lint | `npx eslint` on **every** touched file (not IDE-only / `ReadLints` alone — see IMP-08A.1) |
| Tests | Focused unit tests for new aggregation/logic |
| CSS | Confirm V2 scope selectors compile and do not leak globally |
| Browser | Authenticated layout + interactions when credentials available |
| Entitlements | Free **and** TraxPro compositions |
| Appearances | Dark, Light, TradeTraxs OG |
| Protection | Diff excludes Class A/B paths |

**Report explicitly:** what was source-only, tested, built, and **actually rendered**.

### Stage 5 — Pass 1 completion

A page may advance when:

- Layout substantially improved and functionally sound.
- Native parity achieved **or** gaps logged with classification (A–D) in backlog.
- No known **A** blockers open without PO acceptance.
- Pass 2/3 items recorded in [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md).
- Implementation report + progress tracker updated.

Pixel-perfect visual approval is **not** required to start the next page.

---

## Checklists

### Native component parity

- [ ] Component exists on web
- [ ] Correct data path / hook output
- [ ] Metric definitions match native (or documented exception)
- [ ] Scope: account, copy group, mode, date, visibility
- [ ] Timestamp semantics (entry vs exit vs trading day)
- [ ] Supporting stats (counts, win rate, best/worst)
- [ ] Visual information hierarchy
- [ ] Hover / touch inspection
- [ ] Drilldown / browse navigation
- [ ] Empty / insufficient-data states
- [ ] Entitlement (Free vs TraxPro)
- [ ] Meaningful desktop improvement noted (if any)

### Layout prevention

- [ ] Flex/grid children can shrink (`min-w-0`, `overflow-hidden` where needed)
- [ ] Chart containers have explicit or bounded height
- [ ] Toolbar controls sized consistently (no slot vs child width fight)
- [ ] Tooltips not clipped by `overflow-hidden` parents
- [ ] Legacy global CSS scoped or neutralized under page attribute (e.g. `data-tt-dashboard-v2`)
- [ ] Sidebar width accounted for in desktop breakpoints
- [ ] Mobile stacking order matches iOS priority
- [ ] No accidental horizontal scroll at target widths
- [ ] Semantic tokens in all three appearances

### Implementation completion

- [ ] Production build pass
- [ ] Lint pass (touched files)
- [ ] New/updated tests pass
- [ ] Browser verification (or documented unavailable)
- [ ] Parity matrix updated
- [ ] Protection check
- [ ] Findings classified (A–D)
- [ ] Pass 2 backlog entries
- [ ] Pass 3 backlog entries

---

## Chart sizing rule (canonical — IMP-02J)

**Root cause pattern:** A chart container observed by `ResizeObserver` (or Recharts `ResponsiveContainer`) measures its **own** box while that box uses `flex: 1 1 auto`, `height: auto`, and/or `min-height` from **legacy canvas CSS** — the chart’s pixel height becomes the parent’s height, which re-triggers observation → **unbounded page growth**.

**Permanent pattern for flex/grid cards:**

1. **Parent owns height** — card column uses `display: flex; flex-direction: column`; plot region uses `flex: 1 1 0; height: 0; min-height: <floor>px` (not `height: auto` + grow from content).
2. **Chart fills parent** — plot shell `height: 100%; min-height: 0; max-height: 100%`; `ResponsiveContainer` `height="100%"` only when the chain above is satisfied.
3. **No self-measure loops** — do not set chart pixel height from `ResizeObserver` on the same element that wraps the chart in V2 hero paths.
4. **Neutralize legacy** — scope overrides under `[data-tt-dashboard-v2]` for `.tt-dash-equity-plot--hero` (`min-height: 0`, `height: 100%`).
5. **Bounded embeds** — fixed square boxes (session donut) use explicit `width`/`height` + `ChartWhenSized`, not flex stretch.
6. **Verify** — after render, confirm card/plot `getBoundingClientRect()` stable for 3s; `document.documentElement.scrollHeight` unchanged; re-check after sidebar toggle.

## Dashboard spacing & mosaic layout (IMP-02J follow-up)

**Excessive vertical whitespace:** Compounded `gap: var(--tt-space-5)` on `.tt-dash-v2-main`, **plus** `margin-top: var(--tt-space-5)` on `.tt-dash-v2-section-gap`, **plus** `margin-bottom` on quick-actions, **plus** large mosaic `margin-top` between blocks — visually ~32–40px between major sections. Prefer **one rhythm** (~18px) on `.tt-dash-v2-main` and **zero** extra section margins inside that stack.

**Clipped session legend:** `max-height` + `overflow-y: auto` on the legend and `max-height` on the session panel (IMP-02I) hid inactive sessions behind scroll/`<details>`. All categories belong in a **single compact list**; donut stays **fixed square** (`12rem`) and **centered** independently of legend height.

## Leaderboard presentation (IMP-08B)

- **Podium vs table:** Use a shared helper to take ranks 1–3 for podium and **drop** them from the desktop table (native `listRows` parity).
- **Personal rank:** Never label page-index rank as global rank; pin strip only when viewer row is in the loaded set and rank &gt; 6 (or legacy BFF `yourRank`).
- **Filter churn:** Bump a load generation ref before await; discard responses when generation !== current (same pattern as Messages/Feed).

## Layout lessons (IMP-02I)

- **V2 hero equity** must use **flex-grow + ResizeObserver** (`HeroEquityPlot`) with scoped `min-height` and `overflow: hidden` — fixed pixel heights leave dead card space and invite IMP-02D-style overflow if caps are removed without a floor.
- **Session performance (native)** weights donut segments by **trade count**, not signed P&amp;L — verify `sessionPieData` before swapping bar charts for pie.
- **Mosaic pairs** (session/hour, hold/symbol) need `align-items: stretch` and `height: 100%` on grid children; embed full widget bodies (`DashboardHoldTime`, symbol table) instead of lossy HBar summaries.
- **Weekday heatmap** needs **explicit equal columns** (`grid-cols-7` + fixed cell min-height), not `flex-1` bars, so inactive days do not shrink/grow vs active days.
- **Light Mode** card/toolbar contrast: scoped `html[data-tt-appearance="light"] [data-tt-dashboard-v2]` white surfaces + `var(--tt-border)` without editing global palettes.

## Layout lessons (IMP-02H)

- **Desktop overlays** must not reuse full-width mobile bottom sheets — use anchored popovers (~300–380px) on `md+`; keep sheets on mobile web only.
- **Reused components** (gear, share, quick-action cards) need an explicit **V2 presentation** audit for hardcoded gray/blue glass (`bg-white/5`, `#0f172a`).
- **Overflow menus** must not expand document layout — prefer inline toolbar actions or anchored dropdowns, not secondary rows.
- **Toolbar grouping** should be intentionally centered within dashboard content width (`max-width` + `justify-content: center`), with a visible divider between scope filters and actions.

## Appearance migration lessons (IMP-03B.1)

**Root cause:** Page-scoped legacy CSS (e.g. `tradesNativeTheme.css`) and Tailwind glass utilities (`bg-white/10`, `text-white`) only remap under narrow conditions (e.g. dark + `min-width: 1200px`). Adding `data-tt-*-v2` and semantic utility classes **without** neutralizing inherited presentation leaves **Light and TradeTraxs OG** on gray legacy chrome. Combining `.tt-v2-input` with Tailwind `pl-*` causes **padding conflicts** (icon/placeholder overlap) when the component shorthand wins the cascade.

**Required before marking appearance migration complete:**

1. **Inventory legacy page CSS** — grep page-specific stylesheets and `body:has(.page-*)` rules; list breakpoint/appearance conditions.
2. **Scoped neutralization file** — like `dashboardV2Canvas.css` / `tradesV2Canvas.css`: remap legacy utility classes under `[data-tt-{page}-v2]` for **all three** `html[data-tt-appearance]` values using `var(--tt-*)` only.
3. **Computed-style verification** — DevTools on toolbar, KPI cards, trade rows, inputs (icon padding), dialogs — **per appearance** — not “class name present.”
4. **Input icon spacing** — use dedicated search classes with explicit `padding-left` (e.g. `2.5rem`); do not stack `.tt-v2-input` with conflicting `pl-*` unless padding is reset.
5. **Toolbar width allocation** — define flex slots before implementation (search `flex: 1`, sort fixed width, actions `flex: 0`); one row on desktop unless intentional wrap.
6. **Desktop overlays** — portal dialogs carry `data-tt-{page}-v2-dialog` and token styles via `body:has([data-tt-{page}-v2])`; mobile sheets stay `md:hidden`.
7. **Shared pickers still ship legacy chrome** — `SELECT_FILTER_TRIGGER_CLASS` / `ACCOUNT_DROPDOWN_*` hardcode `#0f172a` and `text-white`. Page V2 scope must set `filterLayout="v2"` on `TradeAccountPicker`, swap mode `CustomSelect` to `.tt-trades-v2-toolbar-select`, tag portaled menus `.tt-trades-v2-portaled-menu`, and restyle menu rows under `body:has([data-tt-{page}-v2])`.
8. **Light Mode contrast pass** — verify filter bar controls, copy-trade purple badges, mode badges (Funded/Eval/Live), and W/L toggle track outline/thumb **computed** in Light (not only Dark/OG).
9. **Accent badges** — scoped purple (copy trade) and semantic mode badges need appearance-specific borders and foreground mixes; do not rely on `text-violet-200` / global light overrides alone.

### Categorical color rules (all V2 pages)

1. **Never** hardcode dashboard session hex values — use `--tt-cat-session-*` on `DASHBOARD_SESSION_COLORS` and `sessionCategoricalLabelClass()` from `lib/categoricalAppearance.ts`.
2. **Long/Short** direction headers and edge verdicts use `.tt-cat-long-label` / `.tt-cat-short-label`, not `text-emerald-400` / `text-sky-400`.
3. **Light Mode** categorical **labels** use dedicated `--tt-cat-*-label` tokens (darker than dark-mode label hues); verify computed contrast on `--tt-surface` / `--tt-surface-nested`.
4. **Inactive chart cells** use `--tt-cat-heatmap-inactive-fill` or `--tt-cat-session-*-swatch-inactive` — not reduced-opacity text.
5. **P/L only** on `--tt-positive` / `--tt-negative`; chart tooltips use `--tt-chart-tooltip-*`.

Preview: `/dev/web-v2-design-system` → **Categorical analytics** section.

## Build stabilization (BUILD-01)

When multiple IMPs land on one branch, **project `tsc`** may fail outside the latest IMP’s touched files. Before Pass 1 closure or Pass 2 entry:

1. Run **`npx tsc --noEmit`** and **`npm run build`** on the integration branch (not per-IMP grep excuses).  
2. Prefer **normalization at boundaries** (`?? null`, `?? ""`) over prop type widening.  
3. Align **local types** (`AvatarCropApi`, workspace props) with hook return types instead of assertions.  
4. **Narrowed JSX:** when a guard is `showsStarters => phase !== "loading"`, use semantics-safe `disabled` (e.g. `false` in that branch) rather than fighting the checker.  
5. **Filter-mode pickers:** empty `accounts` must be `TradeAccountOption[]`, not `as const []`.  

Report: [75-build-01-stabilization-report.md](./75-build-01-stabilization-report.md).

## Library unit tests (TEST-01)

`npm run test:lib-units` uses **`tsx --test`** so imports that reach production modules with `@/*` (e.g. via `accountLifecycle`) resolve per `tsconfig` paths.

- Do **not** assume `node --experimental-strip-types --test` passes for tests that import deep app graphs.  
- New `lib/**/*.test.ts` files that import `@/` consumers: include in `test:lib-units` or run with `tsx --test`.  
- Report: [76-test-01-automated-test-stabilization-report.md](./76-test-01-automated-test-stabilization-report.md).

## Scorecard lessons (IMP-04A)

1. **Ring progress is eligibility UX** — port `scorecardVisualSupport.ts` from iOS `ScorecardVisualSupport` before styling; building fill must use tag gates after history gates pass.
2. **Canvas** — `scorecardV2Canvas.css` + `[data-tt-scorecard-v2]`; drop `text-white` page shells and `MOBILE_WEB_NEUTRAL_PAGE_BG` on the dedicated route.
3. **Dashboard widget parity** — ring + adherence column on `DashboardTradingScorecardSection`, not detail-only; title **TradeTraxs Scorecard** on dashboard.
4. **No duplicate H1** — shell top bar titles `/scorecard`; detail shows scope + ring only.
5. **Category panels** — iOS `TradingScorecardCategorySection` is not on shipping detail; do not add desktop-only category grids without native wiring.
6. **Ring implementation** — CSS `stroke-dashoffset` + transition from props; avoid `useEffect` + `setState` animation (eslint).

## Scorecard & Rules hub (IMP-04B)

1. **Compose, don't recompute** — rules compliance and configured rules reuse `useTradingRulesCompliance` and settings bundle; no duplicate evaluation logic on the page.
2. **40/60 hero split** — score card left, discipline breakdown right (`grid-template-columns: 2fr 3fr`); stretch rows, bounded ring (no full-width hero).
3. **Scope copy** — state clearly that historical evaluation scope ≠ “rules were always as shown” for configured rules block.
4. **Edit Rules** — link to existing `/settings#trading-analytics` only; no inline editor in Pass 1.
5. **Compliance panel legacy CSS** — scope neutralization under `.tt-scorecard-v2-rules-panel` for Light Mode.

## Shared component integration (IMP-04B.1)

**Root cause pattern:** `TradeAccountPicker` **filter mode** is detected only when `onFilterChange != null`. Passing invented props (`value` / `onChange` / `options`) leaves submission mode active, so `buildTradeAccountPickerMenuEntries(accounts)` runs with `accounts === undefined` → **not iterable**.

**Required check before shipping a new toolbar:**

1. Compare prop names to **Dashboard** (`DashboardV2FilterBar`) or **Calendar** (`CalendarV2Toolbar`): `filterValue`, `onFilterChange`, `filterOptions`, `accounts={[]}`.
2. Unit-test the prop builder (`scorecardScopeAccountPickerProps`) — `onFilterChange` present, `accounts` is always an array.
3. Do not change `TradeAccountPicker` for a page-local wiring mistake.

## Calendar lessons (IMP-03E)

1. **One aggregation pipeline** — `prepareTradesForCalendarAggregation` must apply account scope, mode filter, backtest exclusion, and copy dedupe in one place; do not bucket trades in the page component.
2. **Copy scope ≠ list scope** — dedupe copy-traded rows for calendar P&L only when `shouldDedupeCopyTradedMetricsForAccountFilter` is true (copy-all / copy-group), not for single-account filters.
3. **Dashboard account handoff** — stage account filter on Dashboard → Calendar navigation; consume once on calendar mount (`sessionStorage`); do not persist as page default across unrelated visits.
4. **Year scope on desktop** — do not hide year view behind `md:hidden` when native supports year scope everywhere.
5. **Canvas** — `calendarV2Canvas.css` + `[data-tt-calendar-v2]`; retire page gradient and duplicate filter rows when V2 toolbar ships.
6. **Breakeven vs empty** — day cells need explicit outcome styling; zero P&L with trades is not “no activity.”
7. **Unified calendar card (IMP-03E.1)** — wrap toolbar + grid + week totals in `.tt-calendar-v2-main-card`; do not leave the grid on `--tt-page` alone. Stats panel uses `CalendarMonthlyStats variant="calendarV2"`; no desktop `max-height` scroll on monthly stats.
8. **Monetary display** — calendar P&L uses `formatSignedTradeCardPnl` (two decimal places); unavailable metrics stay `—`.
9. **IMP-03E.2 — toolbar + mode select** — Calendar mode `CustomSelect` must mirror Trades: `tt-trades-v2-toolbar-select`, `tt-trades-v2-portaled-menu`, and **canvas overrides for `CustomSelect`’s `text-white` label** (inherits `READABLE_PRIMARY_CLASS`). Without the override, Light Mode shows a blank trigger. Account picker still needs the same `.text-white` → `var(--tt-text)` rule under `[data-tt-calendar-v2]`.
10. **Year stats scope** — `collectCalendarTradesForYear` + `computePeriodTradeStats` on all in-year trades; never average monthly ratios for the yearly panel.
11. **Messages V2 (IMP-06A)** — `data-tt-messages-v2` + `messagesV2Canvas.css`; desktop split at `lg` (300–360px inbox); **do not** auto-navigate to first conversation on `/messages`; reuse `splitMobileWebMessagesInbox` for desktop sections; `messageThreads` flag — document only, do not enable.
12. **Messages refinement (IMP-06A.1)** — Unified `tt-messages-v2-workspace` desktop card (inbox divider + suppress nested thread card chrome); **never** show raw JSON in inbox previews (`sanitizeInboxLastMessagePreview` + `previewFromMessage` sanitize pass); trade send must append local `messages` + seed `tradesById`; trade picker needs loading/empty/error; compact unavailable story reply bubble; compose control = search + plus dropdown; `messagesV2Chrome` composer (Lucide attach/trade/mic on desktop).
13. **Messages composer (IMP-06A.2)** — Desktop V2 row order **Plus → input → Mic → Send** (do not mount/unmount Send/Mic by text); Plus dropdown for trade/image (mobile keeps sheet); anchor web composer with `[data-tt-dm-composer]` + `shrink-0` (no viewport-fixed); remove **Seen** UI only; DM shared trades = `tt-messages-v2-shared-trade-card` (~300px, screenshot cap ~152px, 2-decimal P&amp;L); Trade Rooms header = `tt-v2-btn-secondary` (not `text-blue-200` on light glass).
14. **Messages contrast gate (IMP-06A.3)** — Before sign-off, open a **populated thread** in **Light, Dark, and TradeTraxs OG** and verify **computed** colors: **incoming + outgoing** bubbles (not timestamps alone), **empty + filled** composer (Plus/Mic/Send icons), nested share/reply/reaction surfaces, portaled menus. **Reject** if parent uses `text-white` or `bg-white/10` on light surfaces — use `lib/messagesV2Ui` bubble classes + `var(--tt-text)`. A white workspace background does not prove Light compatibility if children retain legacy dark-glass utilities.
15. **Message reactions (IMP-06A.4)** — Use in-flow `MessageReactionBubbleStrip` (≈7px negative top overlap), not `translate-y-1/2` absolute chips. Reserve bottom space **only when reaction summaries exist**; timestamp uses `afterReactions` gap. Corner align: incoming **left**, outgoing **right**. Reuse strip for Trade Rooms modernization — do not fork positioning logic.
16. **Owner trade lists (IMP-06A.5)** — Browser must **not** `supabase.from("trades").select()` for current-user lists (42501). Use **`rpcTradesOwnerRows`** / `ensureTradesLoaded` / `loadDmTradePickerRows`. Distinguish **RPC error** from **empty eligible list** in UI. Room avatars: storage paths → **`resolveStoredRoomImageUrl`** before `<img src>`. Audit Create/Comments/Community pickers for the same anti-pattern before release.
17. **Shared trade in messages (IMP-06A.7)** — Use `SharedTradeMessageCard` with `presentation="message-attachment"` (or `layout="dm"`) so **TradeSocialLayer** never renders on DM/room bubbles. Message **reactions** stay on the bubble; trade like/comment/vault belong only on `social-embed` surfaces (Feed, etc.).
18. **Portaled modals in Messages (IMP-06A.6)** — Pickers/dialogs **`createPortal` to `document.body`** are **not** descendants of `[data-tt-messages-v2]`; style with **`body:has([data-tt-messages-v2]) .tt-messages-v2-*`** (or shared `Modal` + token classes). Never ship `text-white` / `bg-white/10` / `text-blue-300` trade-picker shells. Reuse **`DmSendTradePickerModal`** pattern for Trade Rooms send-trade dialogs.
19. **Trade Rooms workspace (IMP-10B)** — `[data-tt-trade-rooms-v2]` + `tradeRoomsV2Canvas.css`; preserve **three columns** (rooms · channels · conversation) inside `[data-tt-trade-rooms-shell]`; extract `TradeRoomsV2Workspace`, `TradeRoomsSidebar`, `TradeRoomChannelsSidebar`, `TradeRoomWorkspaceHeader` — **no** voice/broadcast store or realtime extraction. Desktop header actions = `tt-v2-btn-secondary` (`tradeRoomsV2Chrome.ts`). Broadcast region = `tt-trade-rooms-v2-broadcast-slot` (`max-height: min(40vh, 360px)`). Composer = `[data-tt-dm-composer]` + `tt-trade-rooms-v2-composer-anchor` (`shrink-0`). Legacy cached-section `fetchRoomMessages` must respect `roomLoadGenRef`. Do **not** enable `backendV2.rooms` / `roomPresence` in Pass 1.
20. **Trade Rooms messaging (IMP-10C)** — Reuse Messages building blocks: `messagesV2Chrome` composer, `loadDmTradePickerRows` + `DmSendTradePickerModal` (**never** `from("trades")` for picker), bubble-attached reactions with **compact** picker (`pickerStyle="compact"`, not permanent `MessageReactionQuickRow`). Header = Lucide bell + info + `TradeRoomConversationOverflowMenu` (native menu parity, no Favorite until 10D). Channel owner menu = `TradeRoomChannelRowMenu`; announcement channels show megaphone when `allow_members_chat === false`. Style General Voice + broadcast idle + message cards in `tradeRoomsV2Canvas.css`; portaled menus use `tt-trade-rooms-v2-portaled-dialog` / `body:has([data-tt-trade-rooms-v2])` for composer + trade picker.
21. **Trade Rooms message alignment (IMP-10C.1)** — Web V2 room threads use `TradeRoomV2ConversationMessage` + `dmMessageBubbleShellClass` (same incoming/outgoing surfaces as Messages); ownership = **`msg.user_id === viewerUserId`**, not username. Max width ~75–85%, `inline-flex` column (no `w-full` on bubble stack). Header icon buttons = `tt-trade-rooms-v2-header-icon-btn` (**zero horizontal padding**); Lucide = `tt-trade-rooms-v2-header-icon-glyph` (18px). `DropdownMenu` icon triggers must set `triggerButtonClassName`, not a nested faux-button `<span>`. Reaction overlap strip **only when reaction summaries exist**; picker-only uses in-flow row below bubble (no negative overlap).
22. **Trade Rooms message actions (IMP-10C.2)** — Use `RoomMessageOverflowMenu` + `listRoomMessageMenuActions` (never ad-hoc menu items). Pin/unpin **owner only** in overflow menu — **no in-bubble pin buttons**; keep subtle **Pinned** badge. Delete uses existing `handleDeleteMessage`; **no Delete for Me** (native `canDeleteForMe: false`). Confirm delete when removing another user's message. Overflow trigger in gutter (⋮): outgoing **left**, incoming **right**; `opacity` hover on desktop; portaled `tt-trade-rooms-v2-message-action-menu`. Do not render menu when `listRoomMessageMenuActions` is empty.
23. **Trade Rooms Room Info (IMP-10D)** — Header **Info** → `TradeRoomInfoDrawer` (desktop right overlay ~420px inside conversation column; mobile full-screen). Favorites = **`room_members.is_favorited`** only (`lib/tradeRoomFavorites.ts`, `sortMemberRoomsWithFavorites`); no new table/store. Toggle in drawer + overflow + sidebar star. Owner still uses **Manage** modal for edits (`openManageRoomPanel`). Member moderation = existing handlers + `TradeRoomMemberRowMenu` + named confirms. Channel create/edit = `TradeRoomV2ModalShell`. Opening Info must **not** reset voice, broadcast, room/channel selection, scroll, or drafts.
24. **Trade Rooms General Voice (IMP-10E)** — Single LiveKit channel per room via existing **`tradeRoomLiveVoiceStore`** (`tt/{roomId}/voice`); never second connection manager. Channel sidebar = **`TradeRoomGeneralVoiceSidebarSection`**: roster, speaking/muted, mic/leave, cross-room banner. Page/composer uses **`useTradeRoomLiveVoiceStableConnection`** only; participant subscriptions in sidebar + `TradeRoomLiveVoiceBar` only. Persistent chrome: desktop `TradeRoomLiveVoiceChromeHost`; mobile `TradeRoomMobileSessionChromeStack`. Semantic tokens: `[data-tt-trade-rooms-v2]` + global `generalVoiceV2Canvas.css`. Moderation menus require `moderationCtx.roomId === voice.session.roomId`. Do not claim browser background-audio parity with iOS.
25. **Trade Rooms livestream viewer (IMP-10F)** — **`tradeRoomBroadcastStore`** only; broadcast chat ≠ `room_messages`. Workspace bar = `TradeRoomBroadcastPanel` in bounded `tt-trade-rooms-v2-broadcast-slot`; watch opens existing studio chrome (`TradeRoomBroadcastViewerStudioChrome`). Chat = **`TradeRoomBroadcastLiveChat`** with V2 bubbles + smart scroll. Studio shell video stays **dark**; chrome uses `broadcastV2Canvas.css`. Do **not** touch OBS credential flows (10G) or `tradeRoomLiveVoiceStore`. Preserve `generalVoiceOverlapWarning`. Document browser autoplay/PiP limits.
26. **Trade Rooms OBS hosting (IMP-10G)** — Presentation only on top of **`tradeRoomBroadcastStore`** OBS paths (`ObsStudioState`, `BroadcastObsHostUiPhase`, `ensureObsIngressCredentials`, `publishTradeRoomBroadcastObs`, `stopTradeRoomBroadcast`). Setup UI = **`TradeRoomObsPrivateSetupContent`** + mobile **`MobileWebObsBroadcastSetupSheet`**; Go Live = **`TradeRoomBroadcastGoLiveDialog`** (`Set up OBS` ≠ live). Phase labels via **`tradeRoomObsHostUiLabels`** — never duplicate lifecycle in React state. Mask stream key by default; regenerate only after explicit confirm. Host studio = **`TradeRoomBroadcastGlobalChrome`** + IMP-10F shell/sidebar; show **PREPARING** when `publicLive !== true` for OBS. Do **not** modify ingress/token APIs or `tradeRoomLiveVoiceStore`.
27. **Trade Rooms Pass 1 closure (IMP-10H)** — Integrated regression, not redesign. On **room switch**: clear messages/sections synchronously, then apply bootstrap with **`roomLoadGenRef`**; legacy path must match V2 generation checks; **`loadSections`** must no-op when `selectedRoomIdRef` ≠ requested room. Desktop sidebar uses **`selectTradeRoom`** (`router.replace`), mobile keeps **`openMobileWebTradeRoom`**. Send-trade = **`loadDmTradePickerRows`** only. Mark production-ready only after RTV + MEDIA + XPLAT matrix — unit tests do not prove playback. **`backendV2.rooms` / `roomPresence`** remain OFF until Pass 3 program approval.
13. **DM story viewer** — `/story/{id}` is not `dmReferencedStory`; full parity belongs to Stories package — document dependency instead of opening feed carousel from DMs.

**Why 03E.1 playbook item #7 did not prevent the blank mode label:** that pass documented account/mode **menu** portaling and card wrapping, but did not require the Trades-parity **trigger label** CSS hook for `CustomSelect` (shared component still emits dark-surface `text-white`). Calendar also constrained mode select `max-width`, fighting the intended flex toolbar.

## Psychology Coach lessons (IMP-05B)

1. **Distinct product surface** — Coach page leads with deterministic `facts.deterministicCoach` assessment + bounded AI chat; do not duplicate full Analytics charts on coach.
2. **Canvas** — `psychologyCoachV2Canvas.css` + `[data-tt-psychology-coach-v2]`; mirror toolbar token rules under coach scope (do not require `[data-tt-psychology-v2]` on coach route).
3. **Shared scope** — Reuse `PsychologyAnalyticsV2ScopeToolbar` + `usePsychologyAnalyticsScopeHydration`; reset chat with `key={facts.factsHash}` when scope rebuilds.
4. **AI safety** — No auto POST on mount; user/starter triggers only; do not touch `/api/psychology-coach` contract.
5. **Chat bounds** — `max-height: min(70vh, 40rem)` + `flex: 1 1 0; min-height: 0` scroll region; no `ResponsiveContainer`.
6. **ProGate on coach** — Alias `.tt-psych-v2-card` under `[data-tt-psychology-coach-v2]` if reusing `PsychologyProGate variant="v2"`.

## Prop Firm Analytics lessons (IMP-07A)

1. **Native scope** — iOS `HomeRoute.propFirm` is **account detail** (rules, drawdown, payout eligibility), not Expense Tracker; business profitability (income/expense/net) lives on Settings → Expense Tracker — web desktop **All Accounts** may show a **read-only portfolio strip** using existing `summarizePropFirmExpenses` + `filterPropFirmTrackerPayouts`, with links to `/withdrawals` and `/prop-firm-expenses` (no duplicated management).
2. **Canvas** — `propfirmV2Canvas.css` + `[data-tt-propfirm-v2]`; retire duplicate `tt-propfirm-legacy` md–1199px layout; desktop uses `PropFirmDesktopView` from `768px`.
3. **Charts** — `PropFirmEquityCurveCard` + `ChartWhenSized` fixed height (`tt-propfirm-v2-equity-plot`); no flex-measure loops.
4. **Financial definitions** — Portfolio KPIs use **tracker withdrawals + prop expenses**, not trading cycle P&L; ROI = net ÷ spend when spend > 0 (else `—`).
5. **Bootstrap** — Do not enable `propFirm` flag or RPC cutover in UI IMP; legacy path + `propFirmBootstrapRepository` unchanged.
6. **Hydration (IMP-07A.1)** — When `backendV2.propFirm` is ON (env e.g. `NEXT_PUBLIC_BACKEND_V2_PROP_FIRM=1` or localStorage), bootstrap failure must call **`isPropFirmLegacyFallbackError`** (missing RPC **or** in-RPC execution errors including **`permission denied`**) → `setPropFirmUseLegacy(true)` + `sessionStorage` `backendV2.propFirm.forceLegacy` — **not** only `isPropFirmRpcUnavailable`. Do **not** set `accountsLoaded` in the V2 `finally` when falling back (legacy loaders own completion). Manual Try Again only supplements partial legacy fetch when fallback was misclassified.

## Psychology Analytics lessons (IMP-05A)

1. **Compose, don't duplicate** — report engine stays in `lib/psychology/reports/` + `hydratePsychologySession`; page only owns V2 layout + scope toolbar wiring.
2. **Canvas** — `psychologyV2Canvas.css` + `[data-tt-psychology-v2]`; retire `tt-psych-experience`, `max-w-2xl`, duplicate H1, and `MOBILE_WEB_NEUTRAL_PAGE_BG` on the analytics route.
3. **Toolbar** — `psychologyScopeAccountPickerProps` + `TradeAccountPicker` filter mode; `DashboardTimeframePicker` for custom ranges; centered `tt-psych-v2-toolbar` (scorecard/account-picker pattern from IMP-04B.1).
4. **No chart sizing loop risk** — native analytics are comparison cards/grids only; bounded CSS cards, no `ResponsiveContainer` on this page.
5. **Desktop layout** — overview split: scope trade metrics + check-in trends side-by-side; insights | behavioral patterns in two columns when both exist; advanced comparisons in 2-col grid at `1100px+`.
6. **Parity detail** — include **sleep quality** in matched-day check-in trends (`buildCheckInSummary.averageSleepQuality`); iOS overview shows it, legacy web omitted it.
7. **Coach entry** — desktop: compact button in page actions; mobile: full-width in detail stack (iOS toolbar brain icon equivalent).

---

## Settings workspace lessons (IMP-16B)

1. **Canvas** — `settingsV2Canvas.css` + `[data-tt-settings-v2]` on `/settings`; retire root `tt-phase4-dark` gradient; neutralize legacy `text-white` / `bg-white/5` **inside** canvas only (do not edit global palettes).
2. **Layout (Option A)** — sticky internal nav column (`~248px`) + main panel `max-width: 52rem`; broker + trading accounts use `tt-settings-v2-main--wide`.
3. **Hash authority** — `lib/settings/settingsHash.ts` (`resolveSettingsFromHash`); `#rules` → `trading-analytics`; `#copy-trading-*` → `trading-accounts` + scroll to `#settings-copy-trading-section`; `#dashboard-risk` / `#prop-firm` → `trading-accounts` (native parity).
4. **Nav config** — `SETTINGS_V2_NAV_SECTIONS` in `lib/settings/settingsNavConfig.ts`; desktop `SettingsV2DesktopNav`; mobile keeps grouped `MobileWebSettingsHome`.
5. **Extraction** — nav + hash + CSS only in IMP-16B; mutations, profile save, billing, broker BFF stay in `settings/page.tsx` and existing section components.
6. **Appearance section** — reuse `AppearanceSettingsSection` unchanged; do not add a second theme owner.
7. **Protected** — no `backendV2.settings`, no broker OAuth/billing contract edits; IMP-16A-003 deferred to IMP-16E.

## Settings account & preferences lessons (IMP-16C)

1. **Shared chrome** — `settingsV2Chrome.ts` class hooks + `settingsV2Canvas.css` under `[data-tt-settings-v2]`; use `SettingsV2Toggle` for immediate prefs; keep explicit Save only where mutations already require it (profile).
2. **Profile authority** — `SettingsProfileEditor` is the only profile form; mutations stay in `settings/page.tsx` (`saveProfileTab`).
3. **Private profile** — interactive toggle only in `SettingsPrivacySection` (`persistProfileIsPrivate`); do not add a second toggle on Profile; profile save may still include `is_private` from state.
4. **Notifications** — distinguish account notification prefs from browser push in copy; sidebar `layout="sidebar"` keeps legacy compact toggles.
5. **Appearance** — wrap existing `AppearanceSettingsSection`; no palette or persistence changes.
6. **Extraction boundary** — extract presentation components per tab; avoid new profile or preference stores.

## Settings trading accounts lessons (IMP-16D)

1. **Workspace** — `SettingsTradingAccountsWorkspace` owns tab stack + `#settings-copy-trading-section`; keep wide layout from IMP-16B.
2. **Rows** — `TradingAccountSettingsRow` + `tradingAccountSettingsPresentation` for status/ref display; use `safeAccountNumberLabel` (no UUID-as-ID).
3. **Lifecycle copy** — distinguish **hide from filters** from delete; web has no trading-account delete UI.
4. **Copy trading** — same mutations; group delete unlinks trades only (`deleteCopyTradingGroup`).
5. **States** — separate loading, empty, error (+ retry) for accounts and copy groups.
6. **Regression** — after privacy/profile edits, verify profile save still carries current `is_private` (IMP-16C checklist).

## Settings broker integrations lessons (IMP-16E)

1. **Workspace** — `SettingsBrokerIntegrationsWorkspace`; native-aligned disclaimer; provider cards collapsed by default.
2. **OAuth UX** — keep registered callback path; client `replace` to `/settings#broker-integrations` on success; update success copy (no “future update”).
3. **Masking** — `maskBrokerIdentifier` for broker external IDs; journal ref via `safeAccountNumberLabel` in 16D.
4. **Link existing** — `filterAccountsForTradeEntry`; distinct loading/empty/error in `BrokerLinkExistingModal`.
5. **Rithmic** — never bypass `showConnectUi`; document when hidden.
6. **Protected** — no BFF/OAuth/import contract edits in presentation packages.

## Settings trading rules lessons (IMP-16F)

1. **Workspace** — `SettingsTradingRulesWorkspace` + `presentation="settings-v2"` on `TradingAnalyticsPreferencesSection`; wide form stack.
2. **Info** — `tradingRulesFieldInfo.ts` mirrors native; `SettingsTradingRulesField` toggle (no scorecard over-claims).
3. **Save** — blur updates draft only; `saveAll` / `discardChanges` / nav guard unchanged; do not add autosave.
4. **Chrome** — `tradingRulesSettingsChrome.ts`; keep legacy presentation for non-Settings embeds.
5. **Scopes & templates** — pass `presentation` into `TradingRuleScopeField` and `TradingRuleTemplatesField`.
6. **Protected** — no `tradingPreferencesStore`, compliance, or hash changes; `#rules` alias preserved.

## Settings Pass 1 sign-off (IMP-16I)

1. **Disposition** — implementation complete; browser RTV not substitute for `test:settings-nav`.
2. **Privacy** — profile save must not stomp `profiles.is_private` after Privacy tab; sync `isPrivate` on profile row refresh.
3. **Delete copy** — Stripe cleanup in `deleteUserAdmin`; Apple subscriptions remain user-managed.
4. **Lazy tabs** — conditional render per `activeTab`; no duplicate desktop/mobile editors.
5. **Pre-release** — run §15 checklist in `71-imp-16i` before calling Settings production-ready.

## Settings support, legal & destructive UX (IMP-16H)

1. **Panels** — `support` and `legal` tabs; `#help` → support; destinations in `settingsSupportLegalDestinations.ts`.
2. **Rows** — `SettingsSupportActionRow` + list chrome; bug report via existing `BugReportModal` (no new persistence).
3. **Account** — do not duplicate IMP-16C security; export pending state on Account & Security only.
4. **Delete** — `SettingsAccountDeletionDialogs`; hold-to-delete + `/api/delete-account` unchanged; note billing not auto-cancelled.
5. **Journal vs affiliate** — withdrawals row points to `/withdrawals`; not `/payouts`.
6. **Protected** — no delete/export/bug-report API or legal content edits.

## Settings billing & affiliate lessons (IMP-16G)

1. **Workspaces** — `SettingsMembershipWorkspace`, `SettingsAffiliateWorkspace`; handlers stay in `settings/page.tsx`.
2. **Entitlement** — `useProGate` only; `membershipPlanHeadline` never maps `unknown` → Free.
3. **Provider actions** — `membershipManagementVisibility` documents Apple / Stripe / granted; no portal on mount.
4. **Affiliate payouts** — `AFFILIATE_PAYOUT_ROUTE` (`/payouts`) vs `JOURNAL_WITHDRAWAL_ROUTE` (`/withdrawals`); label “Affiliate payouts”.
5. **Referral link** — `buildAffiliateReferralLink`; copy actions only after clipboard success (page handlers).
6. **Connect** — `AffiliatePayoutSetupCard` V2 skin; same `account-link` POST; no create on mount.
7. **Protected** — no Stripe/Apple/Connect/checkout/portal/commission contract edits.

## Profile lessons (IMP-14B)

1. **Canvas** — `profileV2Canvas.css` + `[data-tt-profile-v2]`; **drop** `socialDesktopTheme.css` import on `/profile/[id]`; do not fix Profile via global social theme.
2. **Layout** — Option C: `ProfileV2Canvas` (~`80rem`) for header + stats + tabs; `ProfileV2TabPane` for tab bodies (V2 galleries in IMP-14C).
3. **Statistics** — single `tt-profile-v2-stats-band` (not `xl:grid-cols-7` glass cards); **do not** change metric definitions or eager RPC behavior in shell IMP.
4. **Pinned content (PO)** — native strip **deferred**; when implemented, pins sort **within each tab list** (trades/posts/etc.), **not** above Create/actions or tab row.
5. **Extraction** — `ProfileV2Layout.tsx` presentation only; **no** second store; handlers stay in `page.tsx`.
6. **Create menu** — Profile Create **retained** until PO approves desktop removal (global Create coexistence).

## Profile galleries lessons (IMP-14C)

1. **Tab browse vs modal** — `ProfileV2TradeGalleryCard` for tab grid; keep `ProfileTradeCard` for detail modals only.
2. **No-screenshot trades** — never `aspect-ratio: 1` empty media; compact meta card or grid footer-only row (`profileV2Galleries.css` overrides legacy `profileDesktopDensity` under `[data-tt-profile-v2]`).
3. **Clips** — thumbnail posters only (`ReelIdlePoster`); 9:16 gallery columns; no gallery autoplay.
4. **Posts** — `galleryV2` on `ProfilePostCard`: text body without `tt-profile-post-text-frame` square.
5. **Pins** — sort within tab + 📌 badge; **no** pinned strip above tabs/Create (PO).
6. **Feed boundary** — do not edit Feed cards; profile-specific gallery components only (coordinate IMP-15).

## Profile stats & calendar lessons (IMP-14D)

1. **Stats data** — tab body reads `rpc_v1_profile_statistics_bootstrap` via `mapProfileStatisticsMode`; **do not** wire Dashboard analytics hooks on profile.
2. **Overview band** — header `ProfileOverviewStats` is a separate aggregate (`public_stats` / summary); do not silently merge with Stats tab metrics (Pass 3 parity).
3. **Calendar scope** — profile uses shared `Calendar.tsx` with `dayTradePresentation="profile"` + `appearanceV2`; journal `/calendar` stays on Calendar V2 page — **no** shared CSS bleed (`profileV2StatsCalendar.css` only under `[data-tt-profile-v2]`).
4. **Trading day** — keep `getDashboardTradingDayKey` for profile calendar aggregation; DST/mismatch vs journal is Pass 3.
5. **Performance** — do not add eager fetches in presentation IMPs; gate bootstrap to Stats tab in Pass 3 (IMP-14A-F004).
6. **Charts** — bound equity with `tt-profile-v2-equity-chart-wrap` (`min-h-0`, max height); reuse `ProfileEquityLineChart`, not dashboard mosaic.

## Profile achievements & pinning lessons (IMP-14E)

1. **No pinned strip** — PO: pins sort **inside** each tab only; never a row above Create/tabs.
2. **Dual pin models (web)** — trades/posts use column `is_pinned` UPDATE; achievements showcase uses `profile_pinned_content` + `rpc_v1_profile_pin_content` (**max 3 global**). Do not assume one model without Pass 3 unification.
3. **Achievements gallery** — `AchievementCard` `profileV2`; remove **Featured** section; `sortProfileAchievementsForGallery` + showcase map.
4. **Trades order** — `sortProfileTradesPinnedFirst` on public trades list (pagination may still split pin order across pages — document).
5. **Clips** — no pinning contract on web; do not add UI.
6. **Reorder** — native reorder RPC exists; web has **no** DnD until PO approves RPC wiring.

## Profile interactions, privacy & social (IMP-14F)

1. **Edit profile** — Header **Edit** continues to `/settings#profile` (IMP-16C authoritative editor); do not add a second editor on profile.
2. **Share** — `lib/profileShare.ts` (`/@username` or `/profile/id`); Web Share API with clipboard fallback; toast only after clipboard success.
3. **Follow / request** — Reuse `FollowButton` + existing follow caches; `variant="profileV2"` for semantic tokens under `[data-tt-profile-v2]`; no new relationship store.
4. **Create** — `ProfileCreateMenu` `profileV2` for owner dropdown styling; mobile sheet unchanged in 14F.
5. **Followers / Following** — `FollowListModal` `presentation="profileV2"`; keep pagination/search contracts.
6. **Private tabs** — `ProfilePrivateTabMessage` V2 copy; do not fetch tab bodies before access gate passes.
7. **Moderation / content menus** — Behavior unchanged; post gallery overflow gets V2 menu shell only in 14F.
8. **Pinning** — **No** changes vs IMP-14E; document dual model until Pass 3.
9. **Engagement** — Coordinate with IMP-15F; no duplicate hydration in profile IMPs.
10. **RTV** — Portaled menus, follow mutations, share, appearances: mandatory before marking 14F verified.

## Profile Pass 1 closure (IMP-14G)

1. **Scope** — 14A–14F presentation complete under `[data-tt-profile-v2]`; **no** production-ready claim without P2-PR-010 browser matrix.
2. **Mobile calendar** — Mobile web picker = `MOBILE_WEB_PROFILE_TAB_ORDER` (**no Calendar**); deep-link guard redirects to trades; desktop Calendar unchanged.
3. **Pinning** — In-tab only; dual persistence; RPC **3-pin** showcase limit ≠ column pin counts until P3-PR-003.
4. **Regression tests** — Run profile test bundle + `desktopAppNavConfig.test.ts` before profile releases.
5. **Build** — Profile route compiles; monorepo `tsc` may fail on unrelated Feed/Settings agents — record exact file in IMP report.
6. **Stories** — Profile entry depends on IMP-15G viewer; coordinate integrated RTV, do not fork story UI on profile.
7. **Next** — Pass 2 refinements (P2-PR-*) and Pass 3 data (P3-PR-*) only after PO approves 14G.

---

## Feed workspace lessons (IMP-15B)

1. **Canvas** — `feedV2Canvas.css` + `[data-tt-feed-v2]` on `/feed`; web drops root `tt-phase1-dark text-white` (native iOS keeps phase-1 for WebView parity).
2. **Layout (Option C)** — `FeedV2Workspace`: primary timeline `max-width: 45rem` (~720px); discovery rail `17.5–20rem` with `1.5rem` gutter when **column** `≥ 66rem` (`@container feed-v2-column`), not raw `1280px` viewport.
3. **Rail fetch gate** — `useFeedDiscoveryRailEligible` + `discoveryActive` on all rail modules (live, traders, rooms) — no extra requests when rail hidden (sidebar expanded on narrow laptop).
4. **Legacy grid** — V2 overrides `socialDesktopTheme.css` feed grid; do not re-enable viewport-only rail without container query.
5. **Extraction** — `FeedV2Workspace` presentation only; timeline, ranking, engagement, RT stay in `feed/page.tsx`.
6. **Protected** — Do not enable `feedRotatingRank` or impression recording in shell IMP; card interiors deferred IMP-15C–F.
7. **Discovery rail content** — IMP-15I: Live Now → Suggested Traders → Popular Rooms (see Feed discovery IMP-15I).

## Feed trade cards (IMP-15C)

1. **Scope** — `feedV2Canvas.css` social blocks for trade (15C), post/achievement (15D), reel (15E).
2. **Hierarchy (native-aligned)** — Author → media (if any) → engagement → P&L/stats → caption → timing/linked embeds.
3. **No empty media** — omit screenshot region when no `image_url`; compact body padding.
4. **Linked clip** — On-screenshot overlay badge (native `FeedLinkedClipImageOverlay`); hide footer thumbnail when overlay shown.
5. **RR** — `feedTradeDisplayRr()` prefers `trades.realized_rr` over post `rr`; do not recalculate.
6. **P&L** — `feedTradePnlIsDisplayable`; show `—` when not finite (do not coerce to zero).
7. **Shared headers** — `FeedPostHeader` `tradeV2` + `feedV2Kind`; profile/post/achievement cards opt in on web.
8. **iOS WebView** — `useFeedV2 = !isNativeIos`; native in-app feed keeps legacy card chrome until product requests parity.

## Feed posts & achievements (IMP-15D)

1. **Scope** — `FeedProfilePostCard`, `FeedAchievementPostCard`, shared `feedV2Canvas.css` social blocks; **not** `FeedReelCard` (IMP-15E).
2. **Shell** — `tt-feed-v2-social-card` aliases trade shell; consistent header, engagement, borders.
3. **Posts** — No media node without image or room embed; caption via `ExpandableText` under engagement on web V2.
4. **Room share** — `FeedRoomShareCard` unchanged; stop propagation on embed; identity stays `profile_post`.
5. **Achievements** — `AchievementCard` `feedV2` nested `div`; reuse `achievementImagePublicUrl` / `ContentMediaPreview` feed preset; no new achievement types.
6. **Helpers** — `lib/feedSocialCardPresentation.ts` (caption, media presence, payout displayable, meta kind).
7. **Profile/achievements pages** — No gallery or `/achievements` layout edits; `feedV2` is feed-only.
8. **Preview consumers** — `CreatePostFeedPreview` + `screenshotFixedFrameClassName` preserved.

## Feed clips & playback (IMP-15E)

1. **Timeline cards** — `FeedReelCard` V2; **no `<video>`** in list — `FeedReelCardMedia` + `ReelIdlePoster` only.
2. **Detail** — `FeedReelDetailModal` / `ReelClipPlayback` unchanged intentional playback.
3. **Clips filter** — Mobile immersive pager; desktop **bounded pager** (`variant="desktop"`, `object-contain`) — do not stack `FeedPostList` behind pager.
4. **Active playback** — Pager mounts video only when `active`; generation guard on `play()` promises.
5. **Linked trade** — `hasResolvableLinkedTrade` + semantic `LinkedTradeBadge` on V2 cards; no extra trade queries.
6. **Profile gallery** — Do not add autoplay to `ProfileReelCard` (IMP-14C).
7. **Impressions** — Optional `observeImpression` on pager sections only when recording flag enabled — not on poster prefetch alone.
8. **No global coordinator** — Do not add a second media store without PO approval.

## Feed Stories carousel & viewer (IMP-15G)

1. **Data** — Reuse `useActiveStories` / `storiesByUser`; no duplicate discovery fetch for the strip.
2. **Rings** — `authorHasUnviewedStories` drives gradient vs muted rings; match iOS ordering (own story first).
3. **Viewer** — Bounded 9:16-style canvas; immersive backdrop scoped as `.tt-feed-v2-story-viewer`; not full feed column width.
4. **Entry** — Feed cross-author; profile single-author (`canGoPrevUser/NextUser={false}`); DM referenced story remains Messages/15G backlog.
5. **Playback** — `StoryVideoMedia` with generation guard; pause on hide/unmount; do not touch clips pager ownership (15E).
6. **Likes** — `toggleStoryLike` → `story_likes` + existing notification API; no new engagement store (15F untouched).
7. **Insights** — `rpc_v1_story_insights` only when owner opens sheet; never prefetch per carousel item.
8. **Replies** — Pause auto-advance while composing; `sendStoryReply` contract unchanged.
9. **Creation** — Do not edit `StoryComposeModal` overlay editor in 15G (IMP-15H).

## Feed Story creation & editing (IMP-15H)

1. **Single editor** — `StoryEditorPanel` + `useStoryEditorState`; entry via `StoryComposeModal` (feed/profile) and `CreateStoryComposer` (`/create/story`).
2. **Persistence** — Photo: bake text via `prepareStoryUploadFile`; video: raw upload + `text_overlays` JSON (`serializeStoryTextOverlays`). Do not change jsonb schema.
3. **Publish** — `prepareStoryForPublish` → `publishStory` (existing storage bucket + `stories` insert only).
4. **V2 chrome** — `StoryCreateWorkspace` + `storyCreateV2.css` (`[data-tt-story-create-v2]`); bounded 9:16 canvas (not full viewport width).
5. **Video** — 10s cap (`storyMediaDuration`); overlays persisted for playback in viewer (15G).
6. **Drafts** — In-memory only; `storyEditorHasUnsavedDraft` + discard confirm; no localStorage media drafts.
7. **Do not** — Post-publish edit, DM viewer, archive redesign, or viewer timing changes.

## Feed integrated regression & Pass 1 closure (IMP-15K)

1. **Scope** — Verification + localized fixes only; no Pass 2/3 activation.
2. **Closure line** — *Feed Web V2 Pass 1 implementation complete — runtime verification pending.*
3. **Tests** — `node --test` Feed bundle (116); `tsx --test` for `@/activeStories` story ring/media tests.
4. **Runner hygiene** — `feedSuggestedTradersSelection.ts` (pure); `feedLiveNowPresentation` avoids heavy import graph in unit tests.
5. **Story gap** — 10s create cap vs 7s `STORY_SLIDE_MS` viewer (P3-Feed-008); DM viewer deferred.
6. **Build** — Full `next build` blocked on unrelated Import typing until fixed elsewhere.
7. **Next** — PO sign-off; Pass 2 RTV matrix; Pass 3 rank staging (15J plan) — not in 15K.

## Feed lifecycle & ranking readiness (IMP-15J)

1. **Readiness only** — Document flags, request lifecycle, fallback, impressions (gated OFF); **do not** enable `feedRotatingRank` or production impressions in Pass 1.
2. **Authority** — `loadFeedBootstrapForUser` + `feed/page.tsx` `loadPosts`; stale work gated by `feedRequestGenerationRef`.
3. **Session** — `feedSessionCache` per `user:mode:filter`; scroll restore; pagination cursor **not** in snapshot (Pass 3 gap IMP-15J-01).
4. **Rank path** — `feedRotatingSession` + `rpc_v2_feed_bootstrap` when flag ON; fallback replaces timeline on v2 failure (never append incompatible cursors).
5. **Impressions** — `useFeedImpressionTracker` + `recordsCreatorContentViewsEnabled()`; default web **records nothing**.
6. **Tests** — `lib/feedLifecycleReadiness.test.ts` + existing bootstrap/rotating contract suites.
7. **Activation** — Separate PO + WP-060 staging; see [72-imp-15j](./72-imp-15j-feed-lifecycle-ranking-readiness-report.md).

## Feed discovery & livestreams (IMP-15I)

1. **Rail order** — `FeedLiveNow` → `FeedSuggestedTraders` → `FeedPopularRooms` inside `FeedRightRail`.
2. **Live Now** — Reuse `/api/explore/live-traders` → `fetchExploreLiveTradersNow`; **no** LiveKit connect, players, or preview streams on cards.
3. **Navigation** — `feedLiveBroadcastHref` / `buildTradeRoomHref` → existing community broadcast viewer (IMP-10).
4. **Traders** — `fetchSuggestedTraderPool` + `selectSuggestedTraders`; `FollowButton` unchanged; See All → `/explore`.
5. **Rooms** — `fetchPopularTradeRooms` + `isPublicDiscoveryRoom`; See All → `/community`.
6. **Fetch gate** — `discoveryActive` + deferred work; omit empty Live Now section (no empty panel).
7. **Mobile** — Rail hidden below container breakpoint; discovery via Explore / Community (document gap; no new mobile feed sections).
8. **No new** — ranking, polling, realtime, impression, or recommendation logic changes.

## Feed engagement & comments (IMP-15F)

1. **Presentation only** — `surface="feed-v2"` on `PostInteractionsEngagement`; do not fork like/comment mutations.
2. **Surface helper** — `feedEngagementSurfaceForWeb(isNativeIos)`; profile and non-feed callers omit `surface` (default legacy).
3. **Icons** — Lucide Heart / MessageCircle on web V2; emoji bar retained for native WebView and profile.
4. **Vault** — `tt-feed-v2-engagement-btn` on trailing vault control; prefetch unchanged.
5. **Comments** — `feedV2` on feed detail modals only: `FeedCommentsSection` + semantic composer/list classes scoped in `feedV2Canvas.css` (works in portals).
6. **Clips pager** — Immersive rail controls stay custom; not forced through `PostInteractionsEngagement`.
7. **Store** — `likesByPost` / page handlers remain authoritative; no new realtime.

## Activity workspace (IMP-17B)

1. **Canvas** — `activityV2Canvas.css` + `[data-tt-activity-v2]` on `/notifications`; drop route-root `tt-phase1-dark` / `socialDesktopTheme.css` import.
2. **Layout (Option C)** — `ActivityV2Workspace`: timeline `max-width: 45rem`; preferences rail `17.5–20rem` when column `≥ 66rem` (`@container activity-v2-column`).
3. **Prefs fetch gate** — `useActivityPreferencesRailEligible` (same 1044px threshold as Feed); mount `NotificationPreferencesSettingsSection` only when eligible.
4. **Data ownership** — Fetch, grouping, read-state, RT stay in `app/notifications/page.tsx`; no `backendV2.activity` in Pass 1.
5. **Extraction** — `ActivityV2NotificationRow`, filters, header, empty/loading presentation only.
6. **200-row limit** — Document in UI copy; filters apply to loaded slice only until Pass 3 bootstrap.
7. **Navigation** — IMP-17C owns story/comment deep links; do not fix hrefs in 17B.
8. **Badge** — Do not show authoritative unread in page header until IMP-17D.

## Activity unread reconciliation (IMP-17D)

1. **Authority** — `fetchSocialNotificationUnreadCount` (HEAD, inbox types); never derive shell badge from grouped cards or 200-row slice.
2. **Hook** — `useSocialNotificationUnreadCount` for desktop top bar, Navbar, mobile dashboard, Activity mark-all affordance.
3. **Events** — `tj-unread-notifications-refresh` and `notification-update` trigger HEAD refresh; session bootstrap used on mount only.
4. **Inbox** — Activity refetches on `notification-update` only; avoid full refetch on badge refresh.
5. **Mark-read** — `unreadNotificationIdsAmong` before optimistic update and DB write.

## Activity navigation (IMP-17C)

1. **Resolver** — `resolveActivityEngagementHref` in `lib/activityNotificationNavigation.ts`; story before reel/post/trade; recipient `owner.id` as `storyOwner`.
2. **Story** — `buildStoryFeedDeepLinkHref`; Feed effect opens existing story viewer (IMP-15G); no new routes.
3. **Comments** — `comment` query with `comments=1` for comment-likes; do not claim highlight until IMP-15F.
4. **Join modal** — `ActivityV2JoinRequestModal`; stale `joinRequest` id guard on mutations.
5. **No new stores** — href resolution only; preserve read-state and grouping contracts.

## Activity Pass 1 sign-off (IMP-17E)

1. **Disposition** — Implementation complete; browser RTV and cross-device checks required before production-ready.
2. **Badge** — HEAD `NOTIFICATION_INBOX_TYPES`; never grouped-row count.
3. **Events** — `tj-unread-notifications-refresh` = badge; `notification-update` = inbox refetch.
4. **Integrations** — Story catalog + comment highlight = Feed owners; document gaps until RTV passes.
5. **Flags** — Do not enable `backendV2.activity` in Pass 1.

## Explore lessons (IMP-08A)

1. **Native hierarchy** — Leaderboard entry → Live Traders Now → Suggested Traders → Suggested Trade Rooms; when `search` ≥ 2 chars, **discovery sections hide** (matches iOS `isSearching`).
2. **Canvas** — `exploreV2Canvas.css` + `[data-tt-explore-v2]`; retire `socialDesktopTheme.css`, `tt-phase1-dark`, duplicate page H1 (shell top bar titles `/explore`).
3. **Search** — Icon + explicit `padding-left` on `.tt-explore-v2-search-input`; clear action; filter button only in discovery mode (web-only category filters preserved).
4. **Hydration** — Wait `useUserProfile().loading === false` before `init()` / session restore (Prop Firm pattern).
5. **Stale search** — Monotonic `exploreSearchGeneration` before applying async search results.
6. **Desktop density** — `tt-explore-v2-trader-grid` up to 4 columns at `1280px+`; weekly top performers + live traders in a two-column split at `1024px+`.
7. **Bootstrap flag** — `explore` Backend V2 remains **OFF** on web; do not enable `rpc_v1_explore_bootstrap` in UI IMP — document gap in report/backlog.
8. **Completion gate (IMP-08A.1)** — JSX conditionals must be backed by in-scope bindings (e.g. `showDiscovery = !isSearching`); verify with ESLint + `tsc` on `app/explore/**` before claiming lint clean.

## Trade entry lessons (IMP-03D)

1. **Single save plane** — `InputTradeForm` and `QuickTradeModal` remain the only write UIs; layout V2 must not fork mutation builders.
2. **Copy-group parity** — Any quick-path `insertCopyTradedTrades` template must include the same columns as full-form templates: session from entry time, screenshot upload, `realized_rr`, and post-save reel sync **per sibling row**.
3. **Canvas** — `tradeEntryV2Canvas.css` + `[data-tt-trade-entry-v2]`; modal uses `tt-trade-entry-v2-modal` on `ScrollableModalShell` panel (no new shell props).
4. **Desktop hierarchy** — Primary strip (ticker, direction, P&L) before optional journaling; `xl:grid-cols-2` execution vs media/journal columns.
5. **Edit hydration** — Preserve screenshot/reel URLs when user edits unrelated fields; defer IMP-03C detail work until copy-save RTV passes on auth accounts.

## Trade detail lessons (IMP-03C)

1. **Split owner vs visitor on desktop** — `DesktopWebViewport` must branch on `isOwner`; social `max-w-xl` layout is visitor-only; owners get `JournalTradeDetailDesktop`.
2. **Canvas** — `tradeDetailV2Canvas.css` + `[data-tt-trade-detail-v2]`; neutralize legacy gradient shell on loading/error/mobile wrapper.
3. **R:R labels** — `buildJournalRrPresentation` / `tradeDetailJournalPresentation` — never label targeted `trade.rr` as realized.
4. **Comparison** — `rpc_v1_trade_detail_owner_comparison` has contract tests only; Pass 1 uses explicit placeholder (FIND-03A-010), no new RPC wiring.
5. **Overflow parity** — Reuse vault prefetch + `TradeDetailOwnerOverflowMenu`; mirror mobile demo-guard patterns for edit/share/AI.

## Create ecosystem lessons (IMP-09A)

1. **One shell** — `CreatePageLayout` + `[data-tt-create-v2]` + `createV2Canvas.css` for all `/create/*` routes; composers stay in existing modal/page dual layouts.
2. **Width** — `max-w-3xl` for single-column flows; `max-w-[1600px]` only when feed preview column exists.
3. **Light surfaces** — explicit `#ffffff` on raised controls in light mode; do not rely on `bg-white/5` gradients (`tt-phase4-dark` retired on create routes).
4. **Shell titles** — register every `/create/*` prefix in `desktopShellPageTitle.ts` (same pattern as `/app` Add Trade).
5. **Story boundary** — V2 chrome on `/create/story` only; never touch overlay editor files in a non-Stories IMP.
6. **Hub labels** — match product copy (`Create Post`, `Record Withdrawal`, …) in `CreateHubMenu` and mobile drawer links.

## Trade entry appearance lessons (IMP-03D.1)

1. **Do not use ghost blue toolbar buttons on Light** — `text-blue-100` / `bg-blue-500/10` fails on white `--tt-page`; use `tt-v2-btn-secondary` for Quick Trade and CSV actions.
2. **Submission pickers need V2 trigger classes** — Default `ACCOUNT_DROPDOWN_TRIGGER_CLASS` / `SELECT_TRIGGER_*` are navy; trade entry must use `TRADE_ENTRY_V2_*` + `portalMenuClassName` on `TradeAccountPicker`.
3. **Portaled menus** — `body:has([data-tt-trade-entry-v2])` styles for `.tt-trade-entry-v2-portaled-menu` and unclassified `fixed.z-[10070]` CustomSelect menus while Add Trade is mounted.
4. **Shell title** — Register `/app` (and related import/review routes) in `desktopShellPageTitle.ts` or top bar shows empty `h1`.
5. **Light Mode inputs** — Explicit `#ffffff` on raised controls when `html[data-tt-appearance="light"]`; borders via `--tt-border-strong`.

## Import Trades lessons (IMP-12E)

1. **Two import paths** — CSV file (`CsvImportPanel` + `csvTradeParsers`) vs broker sync (`/settings#broker-integrations`); do not embed broker management on `/import`.
2. **Account required on `/import`** — `requireSelectedAccount` + `TradeAccountPicker` (same as `PostSetupImportModal`); avoids silent `ensureImportedCsvAccountRegistered` path on the dedicated route.
3. **Parser is sacred** — Platform chips only change guidance (`csvImportPlatformGuidance.ts`); detection stays `detectCsvBrokerHint` + parsers.
4. **Dedupe** — `filterExistingCsvImportRows` / `import_fingerprint`; never add client-side dedupe heuristics.
5. **Progress truth** — `useUploadProgress` stages only; `importingRef` prevents double submit.
6. **Canvas** — `importV2Canvas.css` + `[data-tt-import-v2]`; optional `enableDragDrop` on panel.

## Streaks lessons (IMP-12D)

1. **Three streak types only** — Journal + posting = `computeWeekdayActivityStreak` (weekends free); winning = consecutive winning **trades** with break-even ignored — do not invent calendars or loss cards without product sign-off.
2. **Not calendar trading days** — Habit streaks use `toLocalDateKey` from trade/post timestamps; do **not** reuse 18:00 ET day keys from Calendar without an explicit contract change.
3. **Data path** — `useUserStreaks` / `userStreaksCache` + `user_streak_milestone_bundle` RPC; trades from `ensureAnalyticsTradesHistory` only.
4. **Dashboard is different** — `useDashboardAnalytics.calculateStreaks` treats break-even as `even` and powers dashboard/profile-style chips — not the same as `/streaks` winning card (MF-029).
5. **Canvas** — `streaksV2Canvas.css` + `[data-tt-streaks-v2]`; journal primary left, posting+winning right on `lg+`; milestones UI stays on Achievements.

## Achievements lessons (IMP-12C)

1. **Two milestone concepts** — `SystemMilestonesSection` (streak signals) vs manual `milestone` achievements in `achievements` table; filters use `achievementMatchesPageFilter`, not caption heuristics.
2. **Media** — Always resolve with `achievementImagePublicUrl`; cards use `ContentMediaPreview` preset `achievement-card` on gallery page.
3. **Payout types** — Prop/live payout achievements may trigger existing payout setup / prop-firm expense sync in `AchievementUploadModal`; do not add client-side P&L.
4. **Grid** — Responsive 1/2/3/4 columns under `[data-tt-achievements-v2]`; avoid single-card full-width stretch on desktop.
5. **Cache** — `useUserAchievements` / `patchUserAchievementsCache`; delete confirms before cache patch.

## AI Analyst lessons (IMP-12A)

1. **Not Psychology Coach** — Per-trade `POST /api/analyze-trade`, `trades.ai_feedback`, explicit **Analyze trade** CTA; no coach thread table on web Pass 1.
2. **Journal cache only** — `useCachedTrades(..., { fullHistory: true })`; do not add direct `trades` SELECT from the page (Messages/Rooms lesson).
3. **Workspace layout** — Sidebar trade list + main column with **bounded** prose width (`~52rem`); mobile bottom sheet for analysis.
4. **Request guard** — `createAnalystTradeRequestGuard()` so late responses cannot attach to a different selected trade.
5. **Markdown display** — `prepareCoachMarkdownForDisplay` + analyst-scoped prose component; no unsafe HTML.
6. **Persistence truth** — Follow-up turns update `ai_feedback` with latest assistant text; full `trade_ai_messages` history is **iOS-only** until an approved read path exists (Class B).

## Backtesting lessons (IMP-12B)

1. **Native scope** — Backtest Lab is isolated journal analytics on `mode === backtest` / Backtest accounts; parity floor is filters + equity + leaderboards + trade review — not full Dashboard mosaic on web until chart drill-down pipeline is scoped.
2. **Canvas** — `backtestV2Canvas.css` + `[data-tt-backtest-v2]`; retire `tt-phase3-dark` gradient and duplicate H1 on `/backtest`.
3. **Data** — `rpcTradesOwnerRows` + `selectBacktestTrades` only; never browser `from("trades")` reads for owner pool.
4. **Isolation** — Dashboard/calendar/scorecard/psychology already exclude backtests — do not widen account pickers on other pages when touching Backtesting.
5. **Charts** — Equity uses cumulative P&L (`buildBacktestLabEquityChartData`); bounded `tt-backtest-v2-equity-plot` + `v2HeroEmbed` — not live account balance.
6. **Account menu** — Include **Manage Accounts** in account filter (native `onManageAccounts`); create via `InputTradeForm` `backtest_only` + settings — no new account types.
7. **Desktop filters** — Account + date range on toolbar; strategy/ticker/result/review/doc in `BacktestLabDesktopFiltersDialog` (Trades dialog pattern).
8. **Stale loads** — `createBacktestLabLoadGuard()` on every `loadBacktests` completion before `setState`.

## Vault lessons (IMP-11A)

1. **Native scope** — Filters (all/trades/clips/posts/achievements), folders (expand after 5), open detail, save/unsave via `VaultStore`/`VaultProvider`; **no search/sort** on native — do not invent on web Pass 1.
2. **Canvas** — `vaultV2Canvas.css` + `[data-tt-vault-v2]`; retire `max-w-2xl`, duplicate H1, `data-tt-native-surface` glass list.
3. **Auth gate** — Wait `useUserProfile().loading === false` before `vaultListItems`; signed-out message without loading empty Vault.
4. **Stale list** — `createVaultHomeLoadGuard` on filter/folder changes before applying `vaultListItems` results.
5. **Stale previews** — Monotonic generation when `items` changes after pagination/filter.
6. **Trade hydration** — Saved **trade** rows use `rpc_v1_trade_owner_read` only (not direct `trades` select).
7. **Grid** — 2–4 columns desktop; **1 column** below `480px`; bounded `aspect-ratio` media — no reel autoplay in grid.
8. **Unsave** — `removeFromVault` from home cards with in-flight dedupe; keep `VaultProvider` as sole save state.
9. **Portaled modals** — `body:has([data-tt-vault-v2]) .fixed.z-[10050]` dialog token overrides for folder modals.
10. **Thumbnail URLs (IMP-11A.1)** — Never pass raw storage paths to cards; use `vaultPreviewMediaUrl` → `tradeScreenshotPublicUrl`, `profilePostPublicUrl`, `reelThumbnailPublicUrl`, `achievementImagePublicUrl`, and `postImageSrc` for feed posts. Render with `StorageImage` + type preset; shimmer while preview pending, hexagon only on genuine absence/failure.
11. **Presentation vs storage ref (IMP-11A.2)** — `feed_post` + trade join → presentation `trade_post` / subline “Trade”; keep vault ref for mutations. Media: `posts.image_url` first, then `resolveSharedTradeRowForViewer` for `image_url`, then attached-reel thumbnail. Pass `viewerUserId` into `hydrateVaultContentPreviews`. Use `TradeScreenshotImage` + `onError` for trade thumbnails. Surface **Linked clip** / **Linked trade** badges from `postAttachedReel` / `hasResolvableLinkedTrade`.

## Desktop sidebar navigation (IMP-13A / IMP-13B)

1. **Single config** — All desktop primary nav lives in `lib/desktopAppNavConfig.ts` (`DESKTOP_APP_NAV_SECTIONS`). UI in `DesktopAppSidebar.tsx` only; no duplicate route lists.
2. **Approved sections (IMP-13B)** — Journal · Community · Analytics & Tools · Prop & Finances · Progress & Data · Account (admin only in scroll area).
3. **Trading Payouts label, withdrawals route** — Sidebar label **Trading Payouts** → **`/withdrawals`** only (IMP-18A). **`/payouts`** remains affiliate; must **not** appear in `matchPrefixes` for trading payouts. Affiliate entry stays Settings / account dropdown (coordinate with IMP-16).
4. **Expense Tracker** — `/prop-firm-expenses` in Prop & Finances; canvas `[data-tt-expense-tracker-v2]` + `expenseTrackerV2Canvas.css`; TraxsPro gate + sample preview (IMP-18B); Prop Firm match prefixes must **not** include expenses.
5. **Dual Profile** — Community row: `id: profile-community`, `navKind: own-profile`, Lucide `User` icon, `resolveDesktopNavItemHref` + `profilePath(profile)`. Footer: avatar via `ProfileAvatarImg` + same `profileHref`; active state via `isOwnProfileNavPath` (includes `/profile/insights`). **Never** activate Profile nav on `/profile/[other]`.
6. **Tests** — `lib/desktopAppNavConfig.test.ts` (section order, hrefs, active matching, unique ids). Run in `test:lib-units`.
7. **Scope** — Nav IMPs reorder only; do not change page interiors, mobile tab bar, or affiliate calculation paths without explicit IMP.

## Dashboard-derived patterns (reuse)

See [19-imp-02g-dashboard-final-audit.md](./19-imp-02g-dashboard-final-audit.md) §Reusable components and [20-dashboard-implementation-retrospective.md](./20-dashboard-implementation-retrospective.md).

---

## Integrated closure (CLOSURE-01 pattern)

When multiple Pass 1 packages land in parallel (e.g. IMP-03C + IMP-18A + IMP-18B):

1. **Reconcile git** — map WIP to packages; never reset/stash unrelated work.
2. **Shared touchpoints** — nav config, shell titles, shared financial components (`WithdrawalsCalendar`, account selectors) get explicit compatibility notes in the closure report.
3. **Automated verification** — full `tsc`, `build`, `test:lib-units`, package-specific presentation tests; document exact pass/fail counts.
4. **Do not conflate** source complete · automated pass · runtime RTV · production readiness.
5. **Deliverables** — [81-closure-01](./81-closure-01-integrated-regression-report.md) + companion 82–88; update trackers; propose [CHECKPOINT-02](./87-proposed-checkpoint-02-manifest.md) without executing commits unless PO authorizes.

**Formal Pass 1 closure** still requires PO gates in [88-final-remaining-closure-requirements](./88-final-remaining-closure-requirements.md).

---

## IMP prompt integration

When authoring Cursor IMP prompts, include:

1. Link to this playbook (Stages 1–5).
2. Link to preflight template sections in [08-implementation-prompt-template](./08-implementation-prompt-template.md).
3. Explicit “no protected paths” list from [00-protection-rules](./00-protection-rules.md).