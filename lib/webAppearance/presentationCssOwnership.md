# Presentation CSS ownership (Phase A)

## Precedence (lowest → highest intent)

1. **`html[data-tt-appearance]` tokens** — `web-v2-appearance.css` defines `--tt-*` and bridges to Tailwind semantic vars.
2. **Presentation role utilities** — `lib/webAppearance/presentationRoles.ts` + `app/presentation-layer.css` under `[data-tt-presentation-migrated]`.
3. **Presentation components** — set `data-tt-pres-role` and token-based classes; layout-only `className` via `stripSemanticColorClasses`.
4. **Page layout CSS** — grid, gap, min-height only on migrated routes.
5. **Legacy bridges** — `authenticatedAppearance.css` and `*V2Canvas.css` foreground remaps apply until routes opt into migration.
6. **Legacy glass surface hierarchy** — `app/v2LegacyGlassSurfaceHierarchy.css` (imported from `web-v2-appearance.css`): L1/L2 for `bg-white/*` shells vs semantic `tt-*-card` / `[data-tt-pres-surface-level="card"]`. Route canvases must not blanket-remap all `bg-white/*` to nested.

## Migration marker

- `data-tt-presentation-root` — development showcase or migrated page shell.
- `data-tt-presentation-migrated` — enables `presentation-layer.css` role ownership.

## Removal plan

1. Mark each authenticated route container when its TSX uses presentation components for headings/financial/surfaces.
2. Add `authenticatedAppearance` selectors `:not([data-tt-presentation-migrated] …)` for foreground remaps touching that route.
3. Delete foreground rules from the route’s `*V2Canvas.css`.
4. When all authenticated routes are migrated, remove markers and shrink `presentation-layer.css` to optional guard or delete.