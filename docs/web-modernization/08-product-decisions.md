# Audit 08 — Product Decision Register

**Date:** 2025-11-30

Unresolved decisions **block only** the listed work packages. Foundational work may proceed elsewhere.

**Web V2 doctrine (authoritative):** [10-web-v2-product-direction](./10-web-v2-product-direction.md) — complete UX redesign; iOS V1.1 product reference; Web V1 engineering-only.

---

| PD ID | Topic | Current | Alternatives | Recommend | Latest approval needed |
|-------|-------|---------|--------------|-----------|------------------------|
| **PD-NAV** | Desktop navigation | ~~Top nav + overflow~~ **C approved** | A status quo · B persistent sidebar · **C collapsible** · D hybrid | **C** collapsible left sidebar (IMP-01) | **Approved 2025-11-30** — IMP-01 |
| **PD-FEED-WIDTH** | Ultrawide feed | 720px center | Keep · optional side rails | Keep 720 until RTV ultrawide pain | Before **WP-064** |
| **PD-MSG-COLS** | Messages desktop | Single column **M** | 2-col · 3-col inbox\|thread\|detail | 3-col ≥1280 **optional** | Before **WP-051** layout |
| **PD-RITHMIC** | Rithmic on web | Dev-gated **S** | Web parity with iOS test env | Staging test env only first; no prod without confirm flags | Before **WP-102** |
| **PD-OG-THEME** | OG appearance polish | Tokens exist | Full desktop parity vs dark/light only | Defer OG after light mode fix | **WP-010**+ |
| **PD-BP-1200** | Formal 768 vs 1200 | Ad hoc CSS | Document only · Tailwind `xl` custom | Document as `--tt-layout-desktop-min` | **WP-010** |
| **PD-ROOM-IA** | Community vs routes | Monolith page | Split discovery/chat routes | Incremental decompose **WP-082** | Before **WP-082** phase 2 |
| **PD-FLAGS-PROD** | Prod flag rollout | feed+messages ON | Staged journal flags | session→dashboard V3→calendar→trades→threads | Before **WP-120** |
| **PD-WEB-V2** | Program scope | Incremental restyle | **Full Web V2 redesign** | **Full redesign** — iOS V1.1 IA, desktop space-aware layouts | **Approved 2025-11-30** |

### PD-WEB-V2

- **Not** a theme pass on Web V1.  
- **Mandatory** iOS V1.1 read-only preflight per page IMP (hierarchy + workflows).  
- Desktop: use width with iOS priorities; mobile web: align with native iOS patterns.  
- IMP-01 shell is transitional chrome; page IMPs may replace all interior layout.

### PD-NAV detail

| Alt | Pros | Cons |
|-----|------|------|
| A Top nav | Shipped | Discoverability |
| C Collapsible sidebar | Journal efficiency | Capacitor width; demo routes |

**Screens:** All authenticated  
**Decision (2025-11-30):** **C** — collapsible left desktop sidebar for authenticated `md+` web; mobile retains bottom tabs. Implemented under **IMP-01** / **WP-040** (verification pending).

### PD-NAV-13B — Sidebar information architecture (approved IMP-13A → IMP-13B)

| Topic | Decision |
|-------|----------|
| Section order | Journal → Community → Analytics & Tools → Prop & Finances → Progress & Data |
| Trading Payouts | Label **Payouts** → route **`/withdrawals`**; affiliate remains **`/payouts`** (not primary sidebar) |
| Expense Tracker | Sidebar item → **`/prop-firm-expenses`** |
| Profile | **Two entry points:** Community row (generic User icon) + footer (avatar); both → owner's `profilePath` |
| Import label | **Import Trades** |
| Mobile | Unchanged five-tab bar; desktop-only reorganization |