# Legacy color remediation — Phase 2+ plan

**Context:** Phase 1 unified `--tt-accent` / `--tt-accent-fill` and preset palette ownership. ~**1,850** `app/**/*.tsx` lines still match legacy Tailwind color heuristics (`text-white`, `bg-blue-*`, `#0f172a`, etc.). Most are **not** fixed by token unification alone.

## Classification

| Class | Description | Examples | Phase 2 action |
|-------|-------------|----------|----------------|
| **A — Broken in Custom** | Hardcoded hex/Tailwind that ignores `html[data-tt-appearance="custom"]` | `lib/accountDropdownStyles.ts` (`bg-[#0f172a]`), `lib/readableTextStyles.ts` | Replace with `UI_*` / `--tt-*` fragments |
| **B — Patched by remediation** | Legacy class neutralized only under `html[data-tt-appearance=light\|dark]` | `authenticatedAppearance.css` utility remaps | Narrow to `data-tt-presentation-migrated` or delete as TSX migrates |
| **C — Desktop-only dark bias** | `min-width: 1200px` + `dark` theme sheets | `tradesNativeTheme.css`, `dashboardCanvas.css` | Extend token scopes to `og` / `custom` or remove class usage |
| **D — Intentional exception** | Product semantics | Achievement rarity, story/clip viewers, marketing, categorical chart swatches | Document in `semanticColorContract.ts`; exclude from grep gates |
| **E — Already correct** | Uses `var(--tt-*)`, `tt-v2-*`, or presentation roles | V2 canvases post-IMP | No change; add lint/grep allowlist |

## Priority routes (PO visual matrix)

1. **Global chrome** — account dropdown, navbar overflow, mobile hamburger overlay  
2. **Dashboard / Trades** — largest legacy glass surface area  
3. **Settings** — appearance panel already tokenized; surrounding rows still mixed  
4. **Messages / Trade rooms** — portaled menus + bubbles  
5. **Utility pages** — help, support, feedback (`utilityDesktopTheme.css`)  
6. **Broker / import / analyst** — light-only CSS files (`brokerIntegrationsLight.css`, `analystTheme.css`)

## Per-page checklist (repeat per route)

1. Add/maintain `data-tt-presentation-migrated` on route root.  
2. Replace hardcoded text/background classes with semantic TS helpers or canvas scoped rules.  
3. Delete redundant `html[data-tt-appearance="light"]` overrides in `*V2Canvas.css` when TSX is clean.  
4. Run `npm run test:web-appearance` + targeted Playwright showcase/fixture for the route.  
5. Manual Custom diagnostic palette on one primary CTA per page.

## Suggested grep gates (CI, Phase 2)

- Fail new `bg-blue-` / `text-white` in `app/(app)/**` and `app/components/**` (allowlist file).  
- Assert no new `html[data-tt-appearance="light"]` blocks in `authenticatedAppearance.css`.  
- Optional: `accentContract.test.ts` pattern extended to forbid `--tt-accent-fill:` literals outside alias.

## Out of scope

- Native iOS appearance (separate Swift tokens).  
- Marketing / demo / auth pages without `data-tt-appearance`.  
- One-shot deletion of `authenticatedAppearance.css` (shrink incrementally).