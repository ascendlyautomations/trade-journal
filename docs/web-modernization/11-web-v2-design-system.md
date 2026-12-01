# Web V2 Design System (implemented reference)

**Status:** Implemented in **IMP-01.1** — **pending product visual approval**  
**Code:** `app/web-v2-appearance.css`, shell components, dev preview  
**Doctrine:** [10-web-v2-product-direction](./10-web-v2-product-direction.md)

---

## 1. Design philosophy

Professional financial analytics + modern social product: clean, premium, information-dense without clutter, restrained cyan accent, neutral surfaces, tabular financial figures, accessible contrast in all modes.

Legacy `html[data-theme]` (marketing) and page-specific glass CSS remain for Web V1 routes until per-page IMP migration.

---

## 2. Authoritative appearance mechanism

| Mechanism | Scope |
|-----------|--------|
| **`html[data-tt-appearance]`** | Authenticated web — **dark \| light \| og** via `lib/webAppearance.ts` + `AppearanceSettingsSection` |
| **`app/web-v2-appearance.css`** | Canonical **Web V2 `--tt-*` tokens** + **bridge** to Tailwind semantic vars (`--background`, `--accent`, chart tokens, etc.) |
| **`app/authenticatedAppearance.css`** | Legacy per-component overrides — **retire per page**, not wholesale |
| **`app/web-theme-tokens.css`** | Public/marketing `data-theme` — unchanged |

No new theme provider. Preference key: `tt-web-appearance`.

---

## 3. Palettes (summary)

### Dark (**product approved — surfaces & accent unchanged**)

- Page `#0a0e13`, sidebar `#0d1116`, surfaces neutral gray-blue
- Accent cyan `#4ec4e0`, P/L `#3ddc97` / `#ff7b72` (financial semantics)
- **Text:** primary `#eef1f4`; secondary `#B4BFCC`; tertiary/supporting `#9CA8B7`; muted `#8794A5`; disabled `#566070` (controls only)
- **Categorical charts (not P/L):** series primary `#4EC4E0`, secondary `#A78BFA`

### Light (surfaces approved; text hierarchy corrected IMP-01.1b)

- **Surfaces (approved):** page `#f4f6f8`, sidebar `#ffffff`, cards `#ffffff` / nested `#f6f8fa`
- **Text hierarchy (semantic `--tt-*`):**
  - Primary: `#111827` (`--tt-text`)
  - Secondary: `#1F2937` (`--tt-text-secondary`) — table headings, emphasis labels
  - Tertiary / supporting: `#374151` (`--tt-text-tertiary`) — descriptions, metric labels
  - Muted / captions: `#4B5563` (`--tt-text-muted`) — placeholders, captions
  - Disabled: `#9CA3AF` (`--tt-text-disabled`) — disabled controls only
- **Categorical charts:** primary `#0891B2`, secondary `#7C3AED` (P/L unchanged)
- Accent `#0891b2`, on-accent foreground stays light on filled buttons
- No glass/blur on surfaces (`--surface-blur: 0`)

### TradeTraxs OG (**product approved — surfaces & accent unchanged**)

- Page `#0b1628`, sidebar `#0b1f3a`, blue surfaces `#0f2744`
- Accent `#3b82f6`, P/L `#4ade80` / `#f87171`
- **Text:** primary `#edf2f7`; secondary `#BCCDE0`; tertiary `#A0B5CC`; muted `#8CA3BC`; disabled `#64748b`
- **Categorical charts:** series primary `#3B82F6`, secondary `#2DD4BF`

Full token list: see `app/web-v2-appearance.css`.

---

## 4. Semantic tokens

Categories: surfaces (page, sidebar, topbar, nested, raised, hover, overlay), typography (primary → disabled, link, accent text), borders, interactive (accent hover/pressed, selected, ring), financial (positive/negative/neutral + soft), status (success/warning/error/info), chart series/grid/tooltip, layout (spacing, radius, control height, gutters).

Shell layout tokens remain in `desktopShell.css` (`--tt-sidebar-width-*`, `--tt-app-topbar-height`).

---

## 5. Typography scale

Utilities in `web-v2-appearance.css`:

| Class | Use |
|-------|-----|
| `.tt-v2-display` | Page / major titles |
| `.tt-v2-title` | Top bar, section headers |
| `.tt-v2-section-label` | Sidebar groups, overlines |
| `.tt-v2-body` | Body copy |
| `.tt-v2-metric` | Primary financial numbers (tabular) |
| `.tt-v2-metric-delta--pos/neg` | Signed P/L |

Do not globally override legacy page headings until that page’s IMP.

---

## 6. Shared component foundation

**Adopt now:** `.tt-v2-btn-primary/secondary/ghost`, `.tt-v2-input`, `.tt-v2-card`, `lib/uiPrimitiveStyles.ts` + Tailwind semantic colors (bridged when `data-tt-appearance` is set).

**Migrate later:** `app/components/ui/*` variants page-by-page; modals/dropdowns keep existing behavior.

**Shell:** `AppAccountDropdown`, `CreateHubMenu` (styling only), `DesktopAppSidebar`, `DesktopAppTopBar`.

---

## 7. Chart styling

Chart CSS variables bridged to `--tt-chart-*`. Dashboard chart migration deferred to **IMP-02**.

### Categorical colors (not profit/loss)

**Do not** use Tailwind `text-emerald-400`, `text-sky-400`, `text-blue-300`, etc. for analytics categories in V2 surfaces. **Do not** reuse `--tt-positive` / `--tt-negative` for non-P&L dimensions (session, long/short direction, symbols).

| Token family | Purpose |
|--------------|---------|
| `--tt-cat-session-*` | Session donut/legend **fills** (six buckets) |
| `--tt-cat-session-*-label` + `.tt-cat-session-*-label` | Readable session titles/legend text |
| `--tt-cat-session-*-swatch-inactive` | Inactive session markers (no opacity-only text) |
| `--tt-cat-long*` / `--tt-cat-short*` | Direction comparison (Long vs Short) |
| `.tt-cat-long-label`, `.tt-cat-short-label`, `.tt-cat-*-badge` | Labels and tinted badges |
| `--tt-cat-heatmap-inactive-fill` | Weekday heatmap empty cells |
| `--tt-chart-heatmap-mix-floor` | Minimum P/L tint mix on heatmaps (higher in Light) |

**Appearances:** Dark and TradeTraxs OG keep **brighter** categorical fills; **Light** uses **darker, richer** fills and label hues for WCAG AA on white cards (`app/web-v2-appearance.css`).

**Code:** `lib/categoricalAppearance.ts` maps session buckets to CSS vars/classes. `DASHBOARD_SESSION_COLORS` references `var(--tt-cat-session-*)` only.

**Financial semantics unchanged:** signed P&L, win/loss bars, and tooltips use `--tt-positive`, `--tt-negative`, and `--tt-chart-positive` / `--tt-chart-negative`.

---

## 8. Responsive shell

| Range | Behavior |
|-------|----------|
| **≥1024px** | Sidebar follows user preference (`tt-desktop-sidebar-collapsed` in localStorage) |
| **768–1023px** | **Temporary** collapse (`useEffectiveDesktopSidebar`) — does not overwrite preference |
| **&lt;768px** | Mobile chrome only (no desktop sidebar) |

Widths: expanded **15.5rem**, collapsed **4.25rem**, top bar **3.5rem**.

---

## 9. Accessibility

Focus rings via `--tt-ring`, aria labels on icon controls, notification count in `aria-label`, account menu keyboard dismiss (Escape), profit/loss also use sign in values (not color-only).

---

## 10. Legacy migration strategy

1. New work uses `web-v2-appearance.css` tokens only.
2. Page IMP replaces layout + removes page-specific `authenticatedAppearance` dependencies where safe.
3. Do not repository-wide find-replace hex colors.
4. `data-theme` marketing pages out of scope until marketing IMP.

---

## 11. Future page implementation (required)

1. Read-only iOS V1.1 counterpart — document hierarchy, metrics, actions, states.
2. Design desktop layout from scratch; mobile aligned to iOS.
3. Use Web V2 tokens and typography utilities.
4. Verify dark, light, OG.
5. Protected-path diff + product visual approval before next page.

Any IA departure from iOS requires explicit product approval.

---

## 12. Design preview (local)

**URL (development only):** [http://localhost:3000/dev/web-v2-design-system](http://localhost:3000/dev/web-v2-design-system)

- Returns **404 in production** (`NODE_ENV === 'production'`).
- Static sample content only; uses Settings appearance radiogroup for mode switching.

---

## Related

- [05-design-system.md](./05-design-system.md) — Audit 05 findings (historical Web V1)
- [09-implementation-progress.md](./09-implementation-progress.md) — IMP-01.1 status