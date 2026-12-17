# Feature Status Matrix

**Branch reviewed:** `backup/dec-14-2026` @ `2c573065` (static: routes, components, tests, docs)  
**Production web:** Documented as `main` @ `8a680853` — feature parity with backup **not** assumed.

**Status legend:** VERIFIED COMPLETE · IMPLEMENTED — NOT VERIFIED · PARTIALLY IMPLEMENTED · NOT IMPLEMENTED · BLOCKED · NOT APPLICABLE

| Area | Status | Platform | Key paths | Evidence | Gaps / notes |
|------|--------|----------|-----------|----------|--------------|
| **Auth & onboarding** | IMPLEMENTED — NOT VERIFIED | Web | `app/login`, `app/onboarding`, `app/choose-plan`, `app/finish-trial`, `lib/UserProfileProvider.tsx` | Routes exist; session via Supabase; native callback route | PO/runtime RTV; iOS uses separate onboarding stores |
| **Auth & onboarding** | PARTIALLY IMPLEMENTED | iOS | `Features/Authentication/*`, matrix §Auth | Native login/onboarding; plan routes reuse `LoginView` per matrix | Dedicated choose-plan/finish-trial UI gaps noted in matrix |
| **Dashboard & analytics** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/dashboard/page.tsx`, `lib/backendV2/*`, V3 charts | IMP-02* docs; `dashboardAnalyticsV3` flag default **off** | Combined analytics depends on flags; PO visual review pending |
| **Trading journal & trades** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/trades`, `app/trade/[id]`, `app/input` | IMP-03*; `test:analytics-phase1b`, trades list V2 tests | Trades list V2 behind `tradesList` flag |
| **Trading accounts & copy trading** | IMPLEMENTED — NOT VERIFIED | Web/iOS | Settings sections, `lib/copyTrading*`, iOS `CopyTradingAccountsTests` | Account limits + TraxPro preflight in web components | `access` wiring recently fixed on backup only — prod web may differ until merged |
| **Calendar** | IMPLEMENTED — NOT VERIFIED | Web | `app/calendar/page.tsx` | IMP-03E*; `calendarAnalyticsV2` flag | Flag-default off |
| **Prop firm tracking** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/analytics/propfirm/page.tsx` | `lib/propfirmMetrics.test.ts` (48 pass); `propFirm` flag | Free tier gates; mobile + desktop surfaces |
| **Psychology analytics & coach** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/psychology/*`, `app/api/psychology-coach` | IMP-05*; entitlement gate + sample preview | Server coach BFF; TraxPro preview semantics |
| **Trading rules & scorecard** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/scorecard`, settings rules fields | IMP-04*; free-tier enforcement migration | Sample preview weekday enums fixed on backup |
| **AI Analyst** | IMPLEMENTED — NOT VERIFIED | Web | `app/analyst`, `app/api/ai/*`, `requireAIFeatureEntitlement` | IMP-12A; unit tests for guards | Entitlement fail-closed on server (Release A) |
| **Backtesting & vault** | IMPLEMENTED — NOT VERIFIED | Web | `app/backtest`, `app/(app)/vault` | IMP-11A/12B; isolation tests | TraxPro preview isolation tests |
| **CSV & screenshot import** | IMPLEMENTED — NOT VERIFIED | Web | `app/import`, `CsvImportPanel`, screenshot extract API | IMP + broker guards | Rate limits on broker routes (Release A) |
| **Broker integrations** | PARTIALLY IMPLEMENTED | Web | Tradovate/Rithmic API routes, `app/settings/integrations/tradovate` | Phase 3 security report; ownership tests | Staging regressions documented; prod HTTP regressions **UNVERIFIED** this audit |
| **Social feed** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/feed`, Backend V2 feed bootstrap | `feed` flag default **ON** | Rotating rank behind separate flag |
| **Posts, reels, stories** | IMPLEMENTED — NOT VERIFIED | Web | `app/create/*`, `app/post`, `app/reel`, `app/story` | IMP-15*; story tests `test:s2-003-stories` | Media pipeline complexity; signed URL caches |
| **Profiles & discovery** | IMPLEMENTED — NOT VERIFIED | Web | `app/profile/*`, `app/explore`, `app/search` | IMP-14/08A; profile bootstrap tests | Private profile discoverability migrations |
| **Direct messaging & groups** | IMPLEMENTED — NOT VERIFIED | Web | `app/(app)/messages/*` | IMP-06A*; Phase 4A RPC contracts | `messages`/`messageThreads` flags; private DM media **Release B** |
| **Trade rooms, voice, OBS** | IMPLEMENTED — NOT VERIFIED | Web | `app/community`, `app/room`, LiveKit API routes | IMP-10*; `test:livekit-phase0`, batch3-c2 tests | Large surface; browser broadcast hotfix on separate worktree |
| **Achievements & leaderboards** | IMPLEMENTED — NOT VERIFIED | Web | `app/achievements`, `app/leaderboard` | IMP-08B/12C; achievement tests | iOS home placeholders for achievements/streaks (matrix) |
| **Activity & notifications** | IMPLEMENTED — NOT VERIFIED | Web | `app/notifications`, push API routes | Activity bootstrap migrations | Unread reconciliation fixes on backup |
| **Settings & account management** | IMPLEMENTED — NOT VERIFIED | Web | `app/settings`, delete/export APIs | `test:settings-nav`, e2-005-settings | Profile privacy reconciliation tests |
| **Billing & affiliate** | IMPLEMENTED — NOT VERIFIED | Web | Stripe/Apple API routes, `app/(app)/affiliate` | `lib/billingEntitlement.test.ts`, entitlement phase docs | Enforcement flag on prod documented **true**; cross-client parity requires iOS StoreKit RTV |
| **Administration** | IMPLEMENTED — NOT VERIFIED | Web | `app/admin/*` | Phase 2 admin RPC; `admin_list_admin_user_ids` | Admin UI bulk-delete guards rely on RPC |

---

## Detailed findings (features)

### AUD-FTR-001 — Backend V2 flags default mostly OFF

- **Severity:** P2  
- **Platform:** Web  
- **Files:** `lib/backendV2/flags.ts`  
- **Evidence:** Only `feed` and `messages` default `true`; session, dashboard, propFirm, tradesList, etc. default `false`  
- **Impact:** Production may run legacy fetch paths unless env/localStorage enables flags  
- **Remediation:** Document production env flag matrix; align with Vercel settings  
- **Effort:** S  
- **Dependencies:** Ops access  
- **Acceptance:** Telemetry shows expected bootstrap RPC usage per route  

### AUD-FTR-002 — Release B private media on backup only

- **Severity:** P1  
- **Platform:** Web  
- **Files:** `lib/server/messaging/privateMediaSign.ts`, community/DM upload paths  
- **Evidence:** Present on backup; excluded from Release A `main` scope  
- **Impact:** Feature appears implemented in code but **blocked** on prod DB/flags  
- **Status:** BLOCKED (prod) / IMPLEMENTED — NOT VERIFIED (staging)  
- **Remediation:** Release B manifest + iOS handoff  
- **Effort:** L  

### AUD-FTR-003 — iOS navigation placeholders

- **Severity:** P2  
- **Platform:** iOS  
- **Files:** `IOS_SCREEN_MODERNIZATION_MATRIX.md` — `.tools`, `.achievements`, `.streaks` placeholders  
- **Evidence:** Matrix “Confirmed missing UI”  
- **Impact:** App Store parity vs web marketing  
- **Remediation:** Complete native routes or hide tabs  
- **Effort:** M  

### AUD-FTR-004 — Empty/loading/error patterns not systematically tested

- **Severity:** P2  
- **Platform:** Web  
- **Evidence:** Many skeleton components exist; no unified E2E suite run in audit  
- **Impact:** UX regressions at release  
- **Remediation:** IMP browser verification checklists + Playwright where missing  
- **Effort:** L  

### AUD-FTR-005 — Accessibility not audited

- **Severity:** P2  
- **Platform:** Web/iOS  
- **Evidence:** No a11y test run in this pass  
- **Status:** NOT APPLICABLE (audit scope) — treat as **NOT VERIFIED**  
- **Remediation:** axe/UITest accessibility passes on critical flows  

---

## Web route inventory (major)

120 `app/**/page.tsx` files counted — includes marketing, demo, dev, and admin surfaces. Production user journeys center on `(app)/` shell routes listed in `VALIDATION_EVIDENCE.md` build output.

---

## iOS screen inventory (summary)

| Category | Native status (per matrix) | Backend modernization |
|----------|---------------------------|------------------------|
| Tab shell & auth | Native | Session/bootstrap RPCs |
| Dashboard, trades, calendar | Native | V3 + legacy hybrid |
| Feed, explore, leaderboard | Native | Feed V2 RPCs when enabled |
| Messages, rooms, broadcast | Native | **Phase 4A** RPC family — coordinate security changes |
| Prop firm, psychology, reports | Native | Pro gates + previews |
| StoreKit / billing | Native modules + tests | Must match web entitlement snapshot |
| Placeholder tabs | **NOT IMPLEMENTED** UI | N/A |

**XCTest:** 314 Swift test files under `native-ios/TradeTraxs/Tests/` — **not executed** in this audit.