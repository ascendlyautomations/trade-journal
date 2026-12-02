# Master Implementation Completion Matrix

**Audit:** MASTER-AUDIT-01 + CLOSURE-01 · **Date:** 2025-12-02 · **Committed HEAD:** `ca91778e` (+ IMP-03C/18A/18B WIP)  
**Classification key:** NS · AC · IP · IC · ICRP · BLK · INC · SUP · DEF

| ID | Feature area | Scope (summary) | Report | Source V2 marker | tsc/build | Unit tests | Browser RTV | iOS RTV | PO | Class |
|----|--------------|-----------------|--------|------------------|-----------|------------|-------------|---------|-----|-------|
| IMP-01 | Shell | Desktop sidebar + top bar | 09-progress | `useDesktopAppShell` | build blocked* | partial | NS | NS | PD-NAV ✓ | ICRP |
| IMP-01.1–1.1d | Design tokens | Appearance + tokens | 11-ds | `/dev/web-v2-design-system` | blocked* | partial | NS | — | pending | ICRP |
| IMP-02A | Dashboard | Preflight | 12/19 | — | AC | — | — | — | pending layout | AC |
| IMP-02B–02J | Dashboard | V2 layout/charts | 27–28 | `data-tt-dashboard-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-02G | Dashboard | Pass 1 audit | 19 | — | AC | — | — | — | ✓ | AC |
| IMP-03A | Trades | Preflight | 23 | — | AC | — | — | — | awaiting | AC |
| IMP-03B | Trades list | Pass 1 | 24 | `data-tt-trades-v2` | blocked* | yes | NS | NS | pending | ICRP |
| **IMP-03C** | **Trade detail** | **Pass 1** | 79 | `data-tt-trade-detail-v2` | **pass** | yes | NS | NS | pending | ICRP |
| IMP-03D / 03D.1 | Add/Edit trade | V2 entry | 39–40 | modal scoped | blocked* | partial | NS | NS | pending | ICRP |
| IMP-03E / E.1 / E.2 | Calendar | Pass 1 | 29–31 | `data-tt-calendar-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-04A / 04B | Scorecard & rules | Pass 1 | 31–32 | `data-tt-scorecard-v2` | blocked*† | yes | NS | NS | pending | ICRP |
| IMP-05A / 05B | Psychology | Analytics + coach | 33–34 | psych v2 attrs | blocked*† | partial | NS | NS | pending | ICRP |
| IMP-06A–06A.7 | Messages | V2 + refinements | 35–47 | `data-tt-messages-v2` | blocked* | yes | NS‡ | NS | pending | ICRP |
| IMP-07A / 07A.1 | Prop firm analytics | V2 | 35–36 | `data-tt-propfirm-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-08A / 08A.1 | Explore | V2 + runtime fix | 37–38 | `data-tt-explore-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-08B | Leaderboard | V2 | 38 | `data-tt-leaderboard-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-09A | Create ecosystem | Post/clip/achieve/withdrawal | 41 | `data-tt-create-v2` | blocked* | partial | NS | NS | pending | ICRP |
| IMP-10A–10H | Trade Rooms | Full stack | 48–56 | `data-tt-trade-rooms-v2` | blocked* | yes | NS | NS | 10H closure pending | ICRP |
| IMP-11A | Vault | Pass 1 | 50 | `data-tt-vault-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-12A | AI Analyst | Pass 1 | 57 | `data-tt-analyst-v2` | blocked* | partial | NS | NS | pending | ICRP |
| IMP-12B | Backtesting | Pass 1 | 57 | `data-tt-backtest-v2` | blocked* | partial | NS | NS | pending | ICRP |
| IMP-12C | Achievements | Pass 1 | 58 | `data-tt-achievements-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-12D | Streaks | Pass 1 | 59 | `data-tt-streaks-v2` | blocked* | yes | NS | NS | pending | ICRP |
| IMP-12E | Import | Pass 1 | 60 | `data-tt-import-v2` | **blocked**‡ | partial | NS | NS | pending | INC‡ |
| IMP-13A | Sidebar | Nav audit | 59 | config | AC | tests | NS | — | structure ✓ | AC |
| IMP-13B | Sidebar | Reorganization | 64 | `desktopAppNavConfig` | blocked* | yes | NS | — | pending | ICRP |
| IMP-14A–14G | Profile | Full Pass 1 | 61–70 | `data-tt-profile-v2` | blocked* | yes | NS | NS | 14G closure | ICRP |
| IMP-15A–15K | Feed | Full Pass 1 | 62–73 | `data-tt-feed-v2` | blocked* | yes | NS | NS | 15K closed† | ICRP |
| IMP-16A–16I | Settings | Full Pass 1 | 63–71 | `data-tt-settings-v2` | blocked*† | yes | NS | NS | 16I closure | ICRP |
| IMP-17A–17E | Activity | Full Pass 1 | 68–72 | `data-tt-activity-v2` | blocked* | yes | NS | NS | 17E pending PO | ICRP |
| **IMP-18A** | **Trading payouts** | `/withdrawals` V2 | 78 | `data-tt-withdrawals-v2` | pass | yes | NS | NS | pending | ICRP |
| **IMP-18B** | **Expense tracker** | `/prop-firm-expenses` V2 | 80 | `data-tt-expense-tracker-v2` | pass | yes | NS | NS | pending | ICRP |
| **CLOSURE-01** | **Integrated regression** | 03C+18A+18B | 81 | — | pass | yes | NS | NS | pending | AC |
| IMP-05 (legacy row) | Feed | Old tracker id | — | — | SUP | — | — | — | — | SUP |
| IMP-06/07/09/10 (legacy) | Misc | Old tracker ids | — | — | SUP | — | — | — | split to 06A/15/16 | SUP |
| IMP-11 (verify) | Holistic RTV | Not started as IMP | — | — | NS | — | NS | NS | — | NS |
| IMP-12 (infra) | Performance | Deferred WP | roadmap | — | DEF | — | — | — | — | DEF |

\* `npm run build` / `tsc` **pass** on CLOSURE-01 inspected tree (2025-12-02); CHECKPOINT-02 commits pending.  
† Package touches files with additional `tsc` errors (settings, scorecard toolbar, psychology coach).  
‡ IMP-12E is the **primary** build failure site (`ImportPageContent.tsx:260`).  
† Uncommitted WIP on feed/activity at audit time — reconcile before release SHA.

## Verification summary

| Gate | Pass 1 packages | Met |
|------|-----------------|-----|
| Source implementation | 55+ sub-packages | ~95% |
| `npm run build` | All | **Met** (CLOSURE-01 tree) |
| Browser RTV | All major IMPs | **Not met** |
| iOS device RTV | Journal + social critical paths | **Not met** |
| PO sign-off | Integrated closures (14G, 15K, 16I, 17E) | **Pending** |