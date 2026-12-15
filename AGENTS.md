# TradeTraxs — agent instructions

Instructions for Grok Build / Cursor agents in this repository. **Security, staging/production isolation, and existing User Rules in Cursor Settings remain in force.**

## Resource management (always apply)

Mac: **16 GB RAM**, **~256 GB disk**. **Finishing implementation is not permission to build, test, install, or benchmark.**

### Never do automatically (requires explicit user approval)

- Create **new git worktrees** (run `git worktree list` and reuse).
- Run **Xcode builds, archives, UI tests, or unit tests** (prefer static source inspection; label static vs compiled/runtime).
- Use **custom DerivedData** directories or rebuild unchanged iOS targets.
- Create **simulator / XCTest device clones** (reuse existing simulators).
- Start a **second Next.js dev server** without checking worktree, port, and staging vs production.
- Create **temporary PostgreSQL** or new `supabase/staging/benchmark/.pgdata-*` directories.
- **Install dependencies** without checking for existing `node_modules` and lockfile.
- **Destructive cleanup**, `git clean -fdx`, `git reset --hard`, or `git add -A` (especially secrets / `.env*`).

### Protected iOS devices

Never erase, reset, or wipe app data without explicit approval:

- **Screenshot Phone** — `A8E01FD0-2D7E-4CA0-8E0C-03B67F70F86B`
- **Nick R_l** (physical iPhone)
- All existing regular iOS simulators and user Xcode archives/settings

### Next.js

Reuse a compatible dev server when possible. Never use a production-connected server for staging work. Stop agent-started temporary servers when done. Do not kill unrelated user processes.

### Worktrees

Avoid redundant copies and preservation snapshots. Do not remove worktrees with uncommitted or unique work. At task end, only **list** worktrees that might be removable; user approves.

### Supabase

Benchmark DBs are disposable **only** when authorized and postgres is stopped. Never delete migrations, rollback SQL, security evidence, or production infrastructure as part of maintenance.

### Storage warnings (report only — not auto-delete)

| Area | Warn at |
|------|---------|
| Xcode DerivedData | 10 GiB |
| XCTestDevices | 5 GiB |
| `.next` per worktree | 3 GiB |
| Cursor app data under `~/Library/Application Support/Cursor` | 2 GiB |
| Grok sessions `~/.grok/agent-host-daemon/sessions` | 2 GiB |
| Combined `benchmark/.pgdata-*` per worktree | 1 GiB |

### Checks for resource-intensive tasks

At **start** and **end** of authorized builds, tests, benchmarks, installs, or simulator use, run read-only:

`df -h /System/Volumes/Data`, `memory_pressure`, `sysctl vm.swapusage`, and `du` on DerivedData, XCTestDevices, `.next`, combined `.pgdata-*`, Cursor app data, and Grok sessions. Compare to warning thresholds; note available space (**< 30 GiB** → ask before heavy work; **< 15 GiB** → lightweight only). Swap **> 4 GiB** → avoid new heavy processes.

### Disk actions (authorized heavy work only)

| Free on Data volume | Behavior |
|---------------------|----------|
| > 50 GiB | Normal (still need build/test OK) |
| 30–50 GiB | Minimize temp artifacts |
| < 30 GiB | Stop and ask |
| < 15 GiB | Lightweight only |

Full detail: `.cursor/rules/development-resource-management.mdc` (`alwaysApply: true`).

## Other project rules

- **`supabase-migrations.mdc`** — migration filenames must use valid calendar dates (`supabase/migrations/**/*.sql`).

## Indexing

`.cursorignore` excludes generated artifacts (`node_modules`, `.next`, `.pgdata-*`, secrets). Respect `.gitignore` for commits.