# Revised Pass 2 Roadmap

**Goal:** Cohesive, usable, reliable Web V2 — **not** a second full redesign.  
**Prerequisite:** Formal Pass 1 sign-off per [88-final-remaining-closure-requirements](./88-final-remaining-closure-requirements.md) (CLOSURE-01 complete; CHECKPOINT-02 + RTV pending).

| Order | Package | Objective | Dependencies | Acceptance |
|-------|---------|-----------|--------------|------------|
| 1 | **P2-BUILD** | BUILD-01 + eslint on touched paths | — | Green build |
| 2 | **P2-SHELL** | P2-SHELL-001 + P2-NAV-001 — 3 appearances × sidebar modes | Build | Checklist signed |
| 3 | **P2-SHARED-UI** | Account picker V2, portaled menus, destructive dialogs, filter chips | Shell | Cross-route sample RTV |
| 4 | **P2-JOURNAL** | Dashboard/trades/calendar polish; trade detail post-03C; chart contrast | 03C | P2-DASH/TRD/CAL backlog cleared |
| 5 | **P2-SOCIAL** | Feed/Profile/Activity RTV matrix; P2-Feed-*, P2-PR-*, P2-Activity-* | Shared UI | PO visual sign-off |
| 6 | **P2-MESSAGES-ROOMS** | P2-TR-*, message contrast, send-trade modals | Social | 3 appearances |
| 7 | **P2-SETTINGS** | P2-SET-* portaled modals, vault/story inner chrome | Shared UI | Hash tab matrix |
| 8 | **P2-TOOLS** | Explore, leaderboard, vault, analyst, backtest P2 items | Journal stable | Per backlog IDs |
| 9 | **P2-RESPONSIVE** | 390–1920 matrix; sidebar; tables; rails | All above | No horizontal overflow P0 |
| 10 | **P2-A11Y** | Focus, contrast, touch targets (mobileWeb tests guide) | Responsive | WCAG spot check |
| 11 | **P2-INTEGRATED** | End-to-end PO checklist regression | All | No open P1 UX |

**Global vs local:** Items 2–3 are **global**; 4–8 are **feature** with shared token rules from [22-web-v2-refinement-backlog](./22-web-v2-refinement-backlog.md).