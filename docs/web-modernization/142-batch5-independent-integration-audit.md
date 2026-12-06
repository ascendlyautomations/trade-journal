# 142 — Batch 5 Independent Integration and Acceptance Audit

**Date:** 2026-12-06  
**Auditor:** Independent audit (no implementation changes)  
**Worktree:** `/Users/TradeTraxs/Developer/trade-journal-phase2-integration`  
**Branch:** `phase2/backend-integration` @ **`6cd60ea6`**  
**Scope:** I2-001 through I2-007 (Batch 5) and integrated backend modernization claims

**Evidence legend:** **S** source · **G** git · **DB** staging read-only · **RPC** authenticated probe · **T** automated test · **B** browser · **N** native runtime · **D** documentation only · **—** none

---

## 1. Executive verdict

**Phase 2 integrated implementation is real and largely survives independent checks**, but **program objectives for security acceptance, web functional acceptance, native functional parity, realtime acceptance, and production readiness are not fully met**. Closure report **141** is **mostly accurate** where it marks gates **NOT VERIFIED** or **FAIL**; it is **optimistic** where it treats “backend program conditionally complete” as equivalent to meeting **performance** and **native parity** goals under **default web configuration** (only `feed` + `messages` ON).

**Independent Batch 5 audit result:** **PASS WITH CONDITIONS** for checkpoint + integration + staging DB corrections applied; **FAIL** as proof of end-to-end modernization success; **NOT VERIFIED** for browser, native runtime, and cross-platform behavior.

**Answers (§19):**

| Question | Answer |
|----------|--------|
| Is Phase 2 genuinely complete? | **Partially** — code/integration yes; acceptance objectives **no**. |
| Web functionally up to par with native iOS? | **No** — not demonstrated; flag plane diverges sharply from iOS Release. |
| Measurably more efficient than pre-modernization? | **Yes on V2 RPC paths** (reproduced byte reduction); **not proven** for default-flag browser builds. |
| Major backend gaps still present? | **Prod migrations, forward SQL, hotfix merge, flag rollout, MF-001 client path when flags OFF.** |
| Phase 3 without further backend work? | **Presentation-heavy yes**; **prod deploy requires** DB migrations, hotfix, flags, RTV. |
| Another backend correction package? | **Yes for production** (promote I2-003 B01/B02 + preflight); **not** a full re-audit of Batches 1–4. |

---

## 2. Audit scope and methodology

Reviewed authoritative docs under `docs/web-modernization/` including **00, 01, 02, 03-***, **04-*** (note: `04-performance-baseline.md` redirects to **107**), **06-***, **07-***, **08-***, **99**, **129**, **135–141**, and Batch 1–4 implementation reports referenced in **99**.

**Not located / superseded paths:** Original `04-performance-baseline.md` content lives in **107**; parity static audit **02** defers runtime status to **140**.

**Missing evidence (not reconstructed):** Authenticated browser matrix (I2-005), dual-session realtime, native TestFlight staging, cross-platform mutable scenarios, production schema preflight, full legacy-vs-V2 browser HAR with flag ladder.

**Independent reproduction (this audit):** Git ancestry; merge parents; staging read-only probes; sample I2-006 RPC performance (`I2_006_REPS=3`); `test:backend-v2`, `test:phase2-integration`, `npx tsc`; source inspection of flags, dashboard V3 wiring, `UserProfileProvider` teardown, activity consumer.

---

## 3. Branch and checkpoint status (I2-001)

| Ref | Expected | Observed | Evidence |
|-----|----------|----------|----------|
| Main checkpoint | `276a744a…` | `276a744a9abbb3c4bbff840f62fd0ccbebca4fad` on `web-modernization` | **G** |
| Batch 3 checkpoint | `bfa038b3…` | `bfa038b3e032983683fb6e6210032804a783672a` | **G** |
| Merge commit | `09ec0a2f…` | Parents **`276a744a` + `bfa038b3`** | **G** |
| Integration HEAD | — | `6cd60ea6` (closure `1e3570a2`) | **G** |
| `native-ios/` since main checkpoint | Unchanged | **0 commits** touching `native-ios/` in `276a744a..HEAD` | **G** |
| Ancestor | `c368caba…` | Not re-verified byte-for-byte; merge-base with main is `276a744a` | **G** partial |

**Sensitive artifacts:**

| Item | Current index | History | Severity |
|------|---------------|---------|----------|
| `fixtures/.credentials.local.json` | **Not tracked** (gitignore) | Not audited via `git log` (credentials) | — |
| `wp000e/.last-apply.sql` | **Not tracked** at HEAD | **Present** in reachable history (7 object refs); blob at main checkpoint | **P2 B5-AUD-001** |
| `wp000f/manifest.json` | Untracked (gitignored) | — | OK |

**B5-AUD-001:** Fixture apply SQL existed in **git history** at checkpoint `276a744a`. Removing from index does **not** purge history. **Recommend** PO security review (rotate staging fixture passwords if SQL ever contained secrets; consider `git filter-repo` only if warranted). **Does not block Phase 3**; **blocks careless public fork** of integration history.

---

## 4. Batch 5 package acceptance matrix

| Package | Impl | Verification | Independent result | Confirmed defects | Missing evidence |
|---------|------|--------------|-------------------|-------------------|------------------|
| **I2-001** Checkpoints | ✓ **G** | **D** | **PASS** | B5-AUD-001 history | Common-ancestor SHA spot-check |
| **I2-002** Integration | ✓ **S/G** | **T** | **PASS** | None critical | Full 92-file semantic review not line-by-line |
| **I2-003** DB corrections | ✓ **DB** | **RPC/DB** | **PASS WITH CONDITIONS** | Prod not applied | Prod effective grants |
| **I2-004** Fixtures | ✓ **S** | **RPC** | **PASS WITH CONDITIONS** | Coverage gaps (§8) | No seed run (audit restriction) |
| **I2-005** Functional | ✓ **S/T** | **D** | **NOT VERIFIED** | — | Entire browser matrix |
| **I2-006** Performance | ✓ **S** | **RPC/B partial** | **PASS WITH CONDITIONS** | Calendar RPC ~106 KB | Browser Supabase dedupe; flag ladder |
| **I2-007** Closure | ✓ **D** | **T/G** | **PASS WITH CONDITIONS** | Wording optimism (§15) | — |

---

## 5. I2-002 — Integration integrity

**Verified:**

- Merge **`09ec0a2f`** has correct parents (**G**).
- `UserProfileProvider.clearAuthState` clears messaging RT, Batch 4, room/activity/home caches (**S** — lines 468–519).
- Dashboard wires V3 eligibility and skips analytics history when `dashboardAnalyticsV3` ON (**S** — `dashboard/page.tsx`, `useDashboardAnalyticsSource.ts`).
- Activity page gates bootstrap on `isBackendV2Enabled("activity")` (**S** — `app/notifications/page.tsx`).
- Flag test isolation: `flags.testIsolation.ts` + `BackendV2FlagKeys.length` assertion (**T** — 6/6 phase2 integration).
- `roomRpcCompat` union auth tokens preserved per **135** (**S** — spot-check via `test:batch3-c2-fallback-safety` **35/35**).

**Test isolation failures (I2-001):** **Corrected**, not suppressed (**T**).

**Documentation renumbering:** Batch 3 reports **130–134** referenced in **99** — **D**, not re-audited file-by-file.

---

## 6. I2-003 — Database correction audit (staging read-only)

**Project:** Staging URL resolves to `vasclfbyzwlhngbiwiaq`; production ref **blocked** in probe scripts (**RPC**).

| Correction | Proposed | Applied (staging) | Independent check | Prod need |
|------------|----------|-------------------|-------------------|-----------|
| **P1-ROOM-001** B01 | ✓ **136** | ✓ **139** | `verify:c2-room-message-row` **ok**; `i2-003-verify` `can_read_trade_room_messages` in def **true** | **Yes** — promote migration |
| **P1-PROP-001** B02 | ✓ | ✓ | `e2-001-verify` **ok**; prop bootstrap **ok** | **Yes** |
| **P1-PROF-001** A02 | ✓ | ✓ | `has_table_privilege(authenticated, trades_public_read, SELECT)` via `i2-003-verify` | Review vs prod |
| **P2-RT-001** A03 | ✓ | ✓ | `conversation_member_preferences` on `supabase_realtime` **true** | If missing on prod |
| Grants A01/A02 | Staging | ✓ | Probes pass | Staging-only vs shared — classify per PO |

**P1-ROOM-001:** Uses **real** wp000f private anchor (not bogus IDs) per **c2-room-message-row-probe** (**RPC**). **Does not** substitute for full browser RTV.

**P2-RT-001:** Publication membership verified; **RLS narrowing** and cross-user preference reads **not** independently probed with mutations (audit restriction).

**Forward migrations / feed rank / AI coach:** **Not applied** on staging — consistent with **98** and **wp000f/scenario-matrix.json** `deferred_without_forward_migrations`.

---

## 7. I2-004 — Fixture integrity

**Anchors (independent RPC/SQL probes):** **87** trades, **6769.73** P&L, MF1-01 **250.50** — **PASS** (`staging:wp000e-verify` **2026-12-06 audit**).

**wp000f:** Seeded state verified via `staging:i2-004-verify` (**RPC**); manifest **generated locally** (gitignored).

**Coverage gaps (explicit, not populated):** Per **wp000f/scenario-matrix.json** and **wp000e/manifest** `unsupported_fixture_surfaces`:

- Feed rotating rank impressions
- AI coach persistence tables
- Stories TTL relative to “now”
- Broker OAuth connections
- Backtesting persisted runs
- Dedicated `trading_rules` table
- LiveKit sessions, Stripe webhooks, etc.

**Copy-trading / 18:00 ET / DST:** **Not** independently fixture-verified end-to-end (**—**).

---

## 8. I2-005 — Functional acceptance evidence

| Domain | Impl | Wired | Browser | Persist | RT | Auth |
|--------|------|-------|---------|---------|----|------|
| Auth/session | ✓ | ✓ | **—** | RPC | — | partial **T** |
| Dashboard | ✓ | ✓* | **—** | V3 when flag | — | **RPC** |
| Calendar/trades | ✓ | ✓* | **—** | staging | — | **T** |
| Prop firm | ✓ | ✓* | **—** | **RPC** | — | **RPC** |
| Feed/messages | ✓ | ✓ | **—** | default ON | partial | **T** |
| Rooms/activity | ✓ | ✓* | **—** | wp000f | partial | **RPC** |
| AI/broker/billing | ✓ | BFF/mock | **—** | partial | — | **T** mock |
| Extended tools | ✓ | ✓ | **—** | tests | — | **T** |

\*Flag OFF unless env/localStorage override — **default prod web behavior not acceptance-tested**.

**I2-005 claim “CONDITIONAL PASS”:** **Supported** — security/RPC/automation pass; browser **NOT VERIFIED** matches **139** and independent audit.

**No authenticated browser reproduction** performed in this audit (read-only policy; no new HAR).

---

## 9. I2-006 — Performance evidence

**Reproduced (audit, n=3):**

- Legacy modeled startup bytes **~144,023** vs V2 **~16,525** (**~127,498** byte reduction) — **RPC**.
- Financial parity on V3 path **6769.73 / 87 / 250.50** — **RPC**.

**Prior harness (140):** Browser heading-ready medians **~74–105 ms** warm; **Supabase request counts 0** in headless observer — **inadequate** for duplicate-request claims.

**Unsupported claims:** Overall % improvement; legacy-vs-V2 **browser** comparison with single default build; realtime subscription counts.

**Bottleneck confirmed:** `calendar_bootstrap` **~106 KB** month payload (prior I2-006 medians) — still **P2**.

**Default flags:** Dashboard may still use **client trade cache** for charts — **full-history risk remains** for default configuration (**S** + **MF-001**).

---

## 10. Native iOS parity

**Contract:** Web **35** RPC names ⊆ iOS **51** (**T** `i2-006.rpcContractParity`).

**Runtime:** **No** native TestFlight/staging app run (**—**).

**Flag plane (material):** iOS `productionShippedFlags` includes **session, dashboard, dashboardAnalyticsV3, calendarAnalyticsV2, tradesList, messageThreads, rooms, activity, …** (**S** Swift). Web defaults **only feed + messages ON** (**S** `flags.ts`).

**Classification:** **Shared contract compatibility** for wired RPCs; **partial parity** functionally; **runtime verification missing**; many differences **product/flag** not Phase 3 presentation.

**Web missing vs iOS (backend-relevant examples):** Full flag-enabled behavior under default web config; feed rotating rank when migration absent; several iOS-only RPC consumers (insights, psychology window, viewer sync) without web wiring.

---

## 11. Financial consistency (MF-001)

**Anchors:** **PASS** on staging RPC (**RPC**, reproduced).

**Risk:** With `dashboardAnalyticsV3` **OFF**, dashboard KPIs still derive from **client cached trades** (**S**) — same **MF-001** class **B→A risk** documented in **106**. Matching **one** aggregate total on V3 path **does not** prove calendar, psychology, scorecard, leaderboard, or copy-trading parity.

**Release blocker:** **Yes** if production ships with analytics flags OFF and client rollups remain authoritative.

---

## 12. State ownership and realtime

**Logout:** Comprehensive cache + RT reset in `UserProfileProvider` (**S**, **T** `phase2Integration.logout`).

**Room live hub:** Refcount tests pass (**T** batch3).

**Gap:** **No** measured subscription counts at runtime (**—**). Dual-device DM read reconciliation **NOT VERIFIED**.

**Reintroduction of Batch 1–4 lifecycle bugs:** **No evidence** in targeted integration tests; **not** exhaustively proven for rapid navigation.

---

## 13. Feature flags

| Issue | Severity | Evidence |
|-------|----------|----------|
| Web defaults ≠ iOS Release defaults | **P1** | **S** Swift vs `flags.ts` |
| `activity`/`rooms` wired but OFF default | **P2** | **S** notifications/community |
| `feedRotatingRank` needs forward SQL | **BLOCKED** | **98**, scenario-matrix |
| Redundant legacy when V2 ON | Mitigated by guards | **T** fallback-safety |

**No production flag changes** during audit.

---

## 14. External integrations

All listed integrations: **mock/unit tests only** except staging Supabase (**T** LiveKit **153/153** lifecycle). **BLOCKED** for production acceptance.

---

## 15. Streaming hotfix (`hotfix/browser-broadcast-source-switch`)

| Check | Result |
|-------|--------|
| Committed on hotfix branch | **Yes** `70adea02` | **G** |
| Merged to `phase2/backend-integration` | **No** | **G** |
| Diff vs integration | **6 files**, incl. `tradeRoomBroadcastScreenSourceSwitch.test.ts` | **G** |
| Browser/iOS continuity verified in audit | **—** | Not run |
| Modernization deploy could revert fix | **Yes** if hotfix not merged before prod reconciliation | **P1 B5-AUD-002** |

---

## 16. I2-007 closure report integrity (141)

| Claim in 141 | Independent |
|--------------|-------------|
| Prod deploy **FAIL** | **Agree** |
| Browser/native **NOT VERIFIED** | **Agree** |
| Staging I2-003 applied | **Agree** (probes) |
| “Conditionally complete” backend program | **Agree** for **implementation**; **disagree** if read as parity/performance goals met |
| Phase 3 authorized with protection rules | **Agree** with **B5-AUD-002** hotfix caveat |
| Performance **PASS WITH CONDITIONS** | **Agree** — conditions are substantial |

**Contradictions:** Minor optimism in executive summary vs gate table; **not** a falsified closure.

---

## 17. Independent regression (2026-12-06)

| Command | Result |
|---------|--------|
| `staging:wp000e-verify` | **PASS** |
| `staging:i2-003-verify` | **PASS** |
| `verify:c2-room-message-row` | **PASS** |
| `e2-001-verify` | **PASS** |
| `I2_006_REPS=3` performance probes | **PASS** (financial) |
| `test:phase2-integration` | **6/6** |
| `test:backend-v2` | **379/379** |
| `npx tsc --noEmit` | **PASS** |
| Full `npm run build` | **Not re-run** this audit (passed in I2-007) |
| `test:livekit-phase0` | **Not re-run** (153/153 in I2-007) |
| Browser Pass 1 | **Not executed** |

---

## 18. Prioritized findings register

| ID | Sev | Package | Finding | Blocks P2 close | Blocks P3 | Blocks prod |
|----|-----|---------|---------|-----------------|-----------|-------------|
| B5-AUD-002 | P1 | I2-002/14 | Change Share hotfix **not** on integration branch | No | Risk | **Yes** |
| B5-AUD-003 | P1 | Flags | Web default flag plane far below iOS Release | No | No* | **Yes** |
| B5-AUD-004 | P1 | I2-005 | No authenticated browser acceptance | No | RTV | **Yes** |
| B5-AUD-005 | P1 | MF-001 | Client financial rollups when analytics flags OFF | No | If unfixed | **Yes** |
| B5-AUD-006 | P1 | RT | Realtime/dual-session not verified | No | Partial | **Yes** |
| B5-AUD-001 | P2 | I2-001 | `.last-apply.sql` in git history | No | No | Hygiene |
| B5-AUD-007 | P2 | I2-004 | Fixture gaps (forward deps, broker, rules, DST) | No | Partial | Partial |
| B5-AUD-008 | P2 | I2-006 | Calendar bootstrap large payload | No | No | Perf |
| B5-AUD-009 | P2 | I2-006 | Browser perf missing network attribution | No | No | RTV |
| B5-AUD-010 | P2 | DB | Production migrations not executed | No | No | **Yes** |
| B5-AUD-011 | P3 | Docs | `04-performance-baseline` vs **107** | No | No | No |

\*Phase 3 **visual** may proceed; **flag rollout** is backend/release work.

---

## 19. Remaining backend correction backlog (consolidated)

1. **Merge or explicitly waive** `hotfix/browser-broadcast-source-switch` (`70adea02`) before production media reconciliation.  
2. **Production migration package:** Promote I2-003 **B01/B02** (+ A03 if needed) with fresh prod preflight (**98** forward set separately).  
3. **PO browser RTV** per **138** (no writes during audit; full matrix with flag ladder).  
4. **PD-FLAGS-PROD** rollout plan — web cannot claim iOS parity until aligned.  
5. **MF-001:** Enforce V3/daily-range paths or accept client rollup risk explicitly.  
6. **Realtime acceptance:** subscription counts + dual-session DM.  
7. **History hygiene:** assess `wp000e/.last-apply.sql` in git history (B5-AUD-001).

**No fourth broad implementation audit recommended.**

---

## 20. Phase 3 and production readiness

| Verdict | Status |
|---------|--------|
| Phase 3 presentation start | **Allowed** with **141 §19** + hotfix awareness |
| Phase 3 without any backend touch | **No** — flags, migrations, hotfix intersect release |
| Production deployment | **FAIL** / **BLOCKED** |

---

## 21. Recommended next action

1. **PO decision:** Merge Change Share hotfix into integration (or documented waiver).  
2. **Execute** doc **138** browser Pass 1 on staging with approved flag ladder.  
3. **Authorize** production migration preflight (no apply until reviewed).  
4. **Begin Phase 3** visual work on `6cd60ea6` without altering protected contracts.

**Audit complete — no source, test, or database modifications performed.**