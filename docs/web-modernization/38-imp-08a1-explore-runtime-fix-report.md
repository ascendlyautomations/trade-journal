# IMP-08A.1 — Explore `showDiscovery` ReferenceError

**Status:** Fixed — verification pending (PO smoke)  
**Date:** 2025-12-01

## Root cause

During IMP-08A, desktop discovery blocks were wrapped in `{showDiscovery && …}` but **only** `isSearching` was declared (`trimmedSearch.length >= SEARCH_MIN_CHARS`). `showDiscovery` was never defined in component scope → **runtime `ReferenceError`** on first render of the desktop block (~line 900).

Not a logic regression: the intended rule is **discovery when not in active search**, i.e. `showDiscovery = !isSearching` (same threshold as native).

## Fix

`app/explore/page.tsx`:

```ts
const showDiscovery = !isSearching
```

adjacent to `isSearching`. No other undefined identifiers found on inspection.

## Why prior “clean ESLint” missed it

| Check | What ran in IMP-08A | Gap |
|-------|---------------------|-----|
| Cursor `ReadLints` on `page.tsx` | Reported **no issues** | Does not replace full-project **`tsc`**; may lag or scope differently than `eslint` CLI |
| `npx eslint app/explore/page.tsx` | **Not run** before completion | Would not flag `showDiscovery` (not `no-undef` for TSX bindings — that's **TypeScript**) |
| `npx tsc --noEmit` | **Not run** on touched paths before report | Would emit `Cannot find name 'showDiscovery'` |
| `npm run build` | Failed on unrelated `PsychologyCoachChat.tsx` | Failure did not include Explore in agent-reported output; **touched-file tsc was skipped** |

**Playbook updated:** Stage 4 now requires explicit **`tsc` on touched files** and **`eslint` CLI on all touched files**; unrelated build failures do not waive per-IMP typecheck.

## Verification (agent)

| Check | Result |
|-------|--------|
| `npx eslint app/explore/page.tsx app/explore/loading.tsx lib/exploreSearchGeneration.ts` | **0 errors** (2 pre-existing warnings on `page.tsx`) |
| `npx tsc --noEmit` filtered for `explore/` | **No explore errors** |
| Authenticated browser RTV | **Not run** (browser MCP could not reach local dev URL) |

**PO smoke:** sidebar → Explore loads; discovery visible; search ≥2 chars → results, discovery hidden; clear search → discovery returns; rapid typing still guarded by `exploreSearchGeneration`.

## Protected-path confirmation

Web-only one-line binding fix; no backend, flags, iOS, or Stripe changes.