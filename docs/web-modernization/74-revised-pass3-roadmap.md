# Revised Pass 3 Roadmap (Architecture & Release)

**Prerequisite:** Formal Pass 1 sign-off ([88-final-remaining-closure-requirements](./88-final-remaining-closure-requirements.md)); Pass 2 RTV complete on journal numbers **expectations** documented; WP-000 done.

| Order | Package | Objective | Native risk | Activation gate |
|-------|---------|-----------|-------------|-----------------|
| 1 | **P3-ENV** | Staging isolation + flag inventory RTV-01 | Low | Ops sign-off |
| 2 | **WP-020** | Session bootstrap single writer | Medium | Staging `session=1`; iOS smoke |
| 3 | **WP-030** | Analytics loader module | Low | Decoder tests |
| 4 | **WP-031** | Dashboard V3 UI consumes loader | **High** | RTV-05 numeric parity |
| 5 | **WP-032** | Calendar V2 RPC | High | RTV-06 |
| 6 | **WP-033** | Trades list V2 pagination | High | Request count RTV |
| 7 | **WP-034** | Trade mutation invalidation | Medium | SM-001 scenarios |
| 8 | **WP-052** | Messaging unread single path | Medium | Cross-tab RTV |
| 9 | **WP-061 + WP-060** | Feed engagement + rotating rank | Medium | Staging feed rank only |
| 10 | **P3-Feed-007/008** | Cursor persistence; story duration contract | Low | Product decision on 7s vs 10s |
| 11 | **WP-071** | Profile tab trades V2 / summary | Medium | iOS profile smoke |
| 12 | **WP-080** | Rooms bootstrap | Medium | Trade Rooms regression |
| 13 | **P3-Activity-001** | Activity bootstrap + pagination | Low | Staging |
| 14 | **P3-PR-003** | Unified profile pin persistence | Medium | PO + iOS |
| 15 | **WP-120** | Prod flag matrix + rollback playbook | **Critical** | No big-bang flag ON |

**Rollback rule:** Each cutover keeps legacy path until staging RTV pass; env flag OFF = revert without SQL.

**Do not:** Enable `dashboard`/`calendar` prod flags without WP-030–032 parity gate ([08-implementation-roadmap](./08-implementation-roadmap.md) §3).