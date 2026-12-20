# Settings visual & usability audit (web)

**Date:** 2026-12-17  
**Scope:** All panels under `/settings` (`SETTINGS_V2_NAV_SECTIONS`)  
**Method:** Source review + localhost Playwright captures (session not available in automation); manual review on your signed-in browser recommended.  
**Constraints:** Investigation only — no UI changes in this pass.

## Screenshots

Automation captured **login redirect** only (no Playwright `storageState`). Paths:

| File | Contents |
|------|----------|
| `docs/validation-screenshots/settings-audit-20261217/00-settings-default.png` | `/settings` → redirect |
| `docs/validation-screenshots/settings-audit-20261217/00-login-redirect.png` | Login gate |
| `docs/validation-screenshots/settings-audit-20261217/mobile-settings-home.png` | Mobile login gate |

**Authenticated re-capture (your machine, after sign-in):**

```bash
# Export storage once from Playwright codegen / saved session, then:
SETTINGS_AUDIT_STORAGE_STATE=/path/to/storage.json \
  node scripts/settings-audit-screenshots.mjs
```

Replace paths in the per-section tables below with `desktop-{tab}.png` after you run this.

---

## Cross-cutting findings

### Layout shell (`app/settings/page.tsx`, `settingsV2Canvas.css`)

| Topic | Current behavior | Issue |
|-------|------------------|-------|
| Workspace width | `max-width: 1280px` centered | Good SaaS frame |
| Main column | **`max-width: 52rem`** (~832px) on most tabs | Large desktop monitors leave empty right rail; content feels “striped” |
| Wide tabs | Only **Broker integrations** + **Trading accounts** drop the 52rem cap | Profile, Rules, Billing, Notifications still narrow while nav is full-width |
| Form stack | **`.tt-settings-v2-form-stack` → `max-width: 40rem`** inside main | **Double constraint** — main 52rem + inner 40rem = overly narrow forms |
| Vertical rhythm | `section-stack` gap 1–1.25rem; many panels add **`space-y-4 p-5`** on every card | **Card stacking**; few 2-column groupings |
| Headers | Page `SettingsV2SectionHeader` (desktop only) + frequent **in-card h3** | Redundant titles (Legal, Support, Affiliate, Trading Rules) |
| Primitives | `settingsV2Chrome.ts` defines cards, inputs, toggles, list rows | **Partial adoption** — Notifications toggles, Vault, Story archive, parts of Membership use legacy colors |
| Appearance | `[data-tt-settings-v2]` uses `--tt-*` tokens | **`text-white` / `text-gray-*` / `border-white/10`** in several panels break **Light**, **OG**, and **Custom** previews |
| Mobile | Section drill-in via `MobileWebSettingsSectionHeader`; desktop header hidden on small screens | Coherent; panel content still single-column stacks |
| iOS parity | iOS uses grouped lists + consistent row height; web uses variable card heights | Web feels heavier (more borders, more copy) than native Settings lists |

### Recommended shared structure (no new architecture)

Use **existing** `settingsV2Chrome.ts` + `settingsV2Canvas.css` only; extend CSS where noted.

1. **Page header (once)** — `SettingsV2SectionHeader`: title + one-line lede; **no duplicate h3** echoing the page title in the first card.
2. **Content width tiers** — Keep 1280 workspace; set main column tiers:
   - **Standard** `min(52rem, 100%)` for simple forms (Profile, Account).
   - **Wide** `min(72rem, 100%)` for Billing, Rules, Notifications, Affiliate (dense controls).
   - **Full** (current `--wide`) for broker + trading accounts tables.
3. **Card taxonomy**
   - **Surface card** — one primary card per logical group OR merged groups with `tt-settings-v2-group` dividers (reduce nested cards).
   - **List card** — Support/Legal pattern (`SETTINGS_V2_LIST` + `SettingsSupportActionRow`).
   - **Status card** — Plan & billing / affiliate status (compact row + actions on the right at `md+`).
4. **Form rows** — At `lg+`, use **`grid grid-cols-2 gap-x-6 gap-y-4`** for independent fields (e.g. name + username); keep full-width for bio, long selects.
5. **Toggle rows** — Standardize on **`SettingsV2Toggle`**; label left, control right, single min-height (match iOS switch rows).
6. **Actions** — Primary bottom-right or sticky footer on long forms (Profile save); destructive separated in **last** card with `SETTINGS_V2_BTN_DESTRUCTIVE`; never adjacent to primary without gap.
7. **Token rule** — Ban raw `text-white` / `gray-*` inside `[data-tt-settings-v2]`; use `--tt-text`, `--tt-text-muted`, `--tt-border`.

---

## Per-section audit

Complexity: **S** (&lt;1d), **M** (1–3d), **L** (3d+), per panel.

### Profile (`#profile`)

| | |
|--|--|
| **Screenshot** | `desktop-profile.png` (pending auth) |
| **Sources** | `SettingsProfileEditor.tsx`, `app/settings/page.tsx` |

**Issues:** Single 40rem stack; avatar + many fields vertical; trader type / market / date could be 2-col; save button uses mobile sticky class on desktop; long help text under username.

**Proposed layout:** One card with **2-col grid** for short fields; avatar row spanning full width; sticky **Save** bar at bottom of main column on desktop.

**Complexity:** **M**  
**Bugs:** None confirmed in code (username limit messaging is intentional).

---

### Account & Security (`#account`)

| | |
|--|--|
| **Screenshot** | `desktop-account.png` (pending) |
| **Sources** | `SettingsAccountSecurity.tsx`, `SettingsAccountDeletionDialogs.tsx` |

**Issues:** **Four separate cards** for login, password, sign-out, data — excessive vertical scroll; Sign out isolated in destructive-styled card (good intent, heavy); export + delete share footer row.

**Proposed layout:** **Two cards:** (1) Credentials + session; (2) Data & deletion with export secondary, delete destructive at bottom. Sign out as **list row** or tertiary in card 1 footer.

**Complexity:** **S**  
**Bugs:** None spotted statically.

---

### Privacy (`#privacy`)

| | |
|--|--|
| **Screenshot** | `desktop-privacy.png` (pending) |
| **Sources** | `SettingsPrivacySection.tsx` |

**Issues:** Five stacked cards (private toggle, blocked, muted, reports); each with list or toggle — repetitive chrome; blocks/mutes empty states OK.

**Proposed layout:** One card **“Privacy & safety”** with subsections and dividers; blocked/muted as expandable list rows (iOS-style).

**Complexity:** **M**  
**Bugs:** None spotted.

---

### Notifications (`#notifications`)

| | |
|--|--|
| **Screenshot** | `desktop-notifications.png` (pending) |
| **Sources** | `NotificationPreferencesSettingsSection.tsx`, `SettingsV2Toggle.tsx` |

**Issues:** **Legacy `SettingsToggle`** (`bg-blue-500`, `text-white`, `border-white/5`) per category item — **broken on light/OG/custom**; **7 category cards** + master = extreme stacking; no 2-col for dense toggles on wide screens.

**Proposed layout:** Master toggle in page lede area; **one card** with category headings; inner **`md:grid-cols-2`** for toggle rows using **`SettingsV2Toggle` only**.

**Complexity:** **M**  
**Bugs:** **Visual/functional:** category toggles may not respect `--tt-accent` / focus tokens (appearance regression).

---

### Appearance (`#appearance`)

| | |
|--|--|
| **Screenshot** | `desktop-appearance.png` (pending) |
| **Sources** | `SettingsAppearancePanel.tsx`, `AppearanceSettingsSection.tsx`, `CustomAppearanceEditor.tsx` |

**Issues:** Tour card separate from theme (OK); preset grid `xl:grid-cols-4` is good; **custom editor** expands vertically with many stacks — needs max-height + internal scroll on desktop; preserve custom flow.

**Proposed layout:** Merge tour into theme card as **secondary row** OR keep two cards but reduce tour copy; custom editor in **two-column** (controls left, `AppearanceLivePreview` right) at `lg+`.

**Complexity:** **M** (custom editor layout **L** if preview split)  
**Bugs:** None; **do not regress** custom appearance save/preview.

---

### Trading Accounts (`#trading-accounts`)

| | |
|--|--|
| **Screenshot** | `desktop-trading-accounts.png` (pending) |
| **Sources** | `SettingsTradingAccountsWorkspace.tsx`, `TradingAccountsSettingsSection.tsx`, `CopyTradingGroupsSection.tsx` |

**Issues:** Wide main works; child sections still stack; account rows may be narrow if inner 40rem applies in children — verify child uses wide stack.

**Proposed layout:** Section tabs or anchored subnav (Accounts | Copy trading); table-style rows at full wide width.

**Complexity:** **M**  
**Bugs:** None in workspace wrapper.

---

### Broker Integrations (`#broker-integrations`)

| | |
|--|--|
| **Screenshot** | `desktop-broker-integrations.png` (pending) |
| **Sources** | `SettingsBrokerIntegrationsWorkspace.tsx`, `broker/*`, Tradovate/Rithmic sections |

**Issues:** Collapsible cards good; disclaimer + 2 brokers + coming soon = long page; connection CTAs vary by broker.

**Proposed layout:** Disclaimer as **compact callout** (single line + link); broker cards **side-by-side at `xl`** when collapsed.

**Complexity:** **M**  
**Bugs:** None in shell.

---

### Trading Rules (`#trading-analytics`)

| | |
|--|--|
| **Screenshot** | `desktop-trading-analytics.png` (pending) |
| **Sources** | `SettingsTradingRulesWorkspace.tsx`, `TradingAnalyticsPreferencesSection.tsx`, `TradingRulesPremiumSettingsLockedSection.tsx` |

**Issues:** **Duplicate desktop headers** — page `SettingsV2SectionHeader` **and** workspace `SettingsV2SectionHeader` (both `max-md:hidden`); multiple inner cards + premium locked block; long vertical scroll; manual save semantics (correct but needs visible save affordance).

**Proposed layout:** Remove workspace header; single page header; **wide** main; group “Trading profile” / “Rules” / “Advanced” with **in-card tabs** or anchor chips; 2-col for compatible rule fields.

**Complexity:** **L**  
**Bugs:** **Confirmed — duplicate section title on desktop** (`SettingsTradingRulesWorkspace.tsx` line 25).

---

### Plan & Billing (`#subscription`)

| | |
|--|--|
| **Screenshot** | `desktop-subscription.png` (pending) |
| **Sources** | `SettingsMembershipWorkspace.tsx`, `membershipBillingPresentation.ts`, billing components |

**Issues:** Many small cards; **`text-white` / `text-gray-*`** status colors; upgrade + interval picker + price duplicate marketing surfaces; lifecycle UI recent improvements but still card-heavy.

**Proposed layout:** **Hero status row** (plan, renewal, provider) + **one** features list; upgrade as right column at `lg+` (picker + CTA + portal); Apple vs Stripe copy in single management card.

**Complexity:** **M** (preserve billing logic; layout only)  
**Bugs:** None functional in audit; appearance tokens need fix for light/custom.

---

### Affiliate Program (`#affiliate`)

| | |
|--|--|
| **Screenshot** | `desktop-affiliate.png` (pending) |
| **Sources** | `SettingsAffiliateWorkspace.tsx`, `AffiliatePayoutSetupCard` |

**Issues:** Title “Affiliate program” repeats page; status banners use ad-hoc colored borders; 2-col grid only on approved state.

**Proposed layout:** Status + CTA as horizontal **toolbar row**; stats in 3-col grid at `md+`.

**Complexity:** **S–M**  
**Bugs:** None spotted.

---

### Vault (`#vault`)

| | |
|--|--|
| **Screenshot** | `desktop-vault.png` (pending) |
| **Sources** | `VaultHome.tsx` embedded in `SETTINGS_V2_CARD` on page |

**Issues:** **Non-settings design system** (`tt-vault-v2-*`); double padding (settings card + vault); internal h2 competes with page title; modals use vault styling.

**Proposed layout:** Remove outer settings card wrapper OR add `presentation="settings-v2"` bridge classes; align folder grid to `--tt-surface` tokens.

**Complexity:** **L**  
**Bugs:** None; embedding causes visual inconsistency only.

---

### Story Archive (`#story-archive`)

| | |
|--|--|
| **Screenshot** | `desktop-story-archive.png` (pending) |
| **Sources** | `StoryArchiveHome.tsx` |

**Issues:** **`bg-white/10`**, **`ring-white/15`** thumbnails — **light/custom broken**; minimal settings chrome; fullscreen viewer OK.

**Proposed layout:** Tokenized thumbnail grid; optional lede only (no extra title); same card wrapper pattern as Vault fix.

**Complexity:** **M**  
**Bugs:** Appearance on non-dark themes.

---

### Help & Support (`#support`)

| | |
|--|--|
| **Screenshot** | `desktop-support.png` (pending) |
| **Sources** | `SettingsSupportWorkspace.tsx`, `SettingsSupportActionRow.tsx` |

**Issues:** In-card **“Help & support”** duplicates page title; single list card is otherwise correct (iOS-like).

**Proposed layout:** Drop in-card h3; use list only with optional icon column.

**Complexity:** **S**  
**Bugs:** None.

---

### Legal (`#legal`)

| | |
|--|--|
| **Screenshot** | `desktop-legal.png` (pending) |
| **Sources** | `SettingsLegalWorkspace.tsx` |

**Issues:** In-card **“Legal”** duplicates page title; same as Support.

**Proposed layout:** List-only card, no redundant h3.

**Complexity:** **S**  
**Bugs:** None.

---

## Functional bugs discovered (static)

| ID | Severity | Location | Description |
|----|----------|----------|-------------|
| SET-001 | Medium | `SettingsTradingRulesWorkspace.tsx` | Duplicate `SettingsV2SectionHeader` on desktop (page + workspace). |
| SET-002 | Medium | `NotificationPreferencesSettingsSection.tsx` | Legacy toggle styling ignores settings appearance tokens. |
| SET-003 | Low | `StoryArchiveHome.tsx` | Hard-coded light-on-dark thumbnail styles in Settings context. |
| SET-004 | Low | `SettingsMembershipWorkspace.tsx` | Hard-coded gray/white text for status rows. |
| SET-005 | Low | Multiple | Redundant h3 titles (Support, Legal, Affiliate, Vault). |

No data-loss or auth bugs identified in this pass.

---

## Prioritized implementation plan

### P0 — Quick wins (1–2 days)

1. Remove duplicate Trading Rules header (SET-001).
2. Replace notification category toggles with `SettingsV2Toggle` (SET-002).
3. Remove redundant in-card titles on Support, Legal (SET-005 subset).
4. Token sweep on Membership status lines (SET-004) — no billing behavior change.

### P1 — Layout cohesion (3–5 days)

5. Introduce **width tier** helpers in `settingsNavConfig` (extend `settingsMainPanelUsesWideLayout` for subscription, notifications, trading-analytics, affiliate).
6. Relax or scope **`40rem` form-stack** cap: apply only to simple forms, not entire workspaces.
7. Profile + Account: 2-col responsive grids; consolidate Account cards.
8. Appearance: optional tour row compaction; custom editor scroll/max-height.

### P2 — Dense panels (5–8 days)

9. Notifications: single card + 2-col toggle grid.
10. Plan & Billing: status hero + side upgrade column (preserve TraxPro/billing components).
11. Trading Rules: subsection navigation; reduce card count; wide layout.
12. Broker: xl 2-col collapsed cards; shorter disclaimer.

### P3 — Embedded experiences (8+ days)

13. Vault + Story archive: settings presentation adapter or shared surface tokens.
14. iOS row-height alignment pass on list/settings rows.
15. Authenticated visual regression pack via `scripts/settings-audit-screenshots.mjs` in CI (optional).

---

## Proposed Settings design standard (summary)

| Element | Standard |
|---------|----------|
| Page title | `SettingsV2SectionHeader` once (desktop); mobile section header on drill-in |
| Section title | `tt-settings-v2-group-title` inside card — **do not repeat page title** |
| Card | `SETTINGS_V2_CARD` — prefer **one card / multiple groups** over many cards |
| Form field | `SETTINGS_V2_LABEL` + `SETTINGS_V2_INPUT`; 2-col at `lg` where fields are independent |
| Toggle | `SettingsV2Toggle` only |
| List action | `SettingsSupportActionRow` pattern |
| Primary action | `SETTINGS_V2_BTN_PRIMARY`; right-aligned or sticky footer |
| Secondary | `SETTINGS_V2_BTN_SECONDARY` |
| Destructive | `SETTINGS_V2_BTN_DESTRUCTIVE`; isolated footer; confirm modal (existing) |
| Width | Main column tiered; **no nested 40rem inside 52rem** without reason |
| Color | `--tt-*` only under `[data-tt-settings-v2]` |

---

## Manual verification checklist (your session)

After re-capture screenshots, spot-check:

- [ ] Light, Dark, OG, **Custom** on Appearance + Notifications + Story archive + Billing
- [ ] Desktop ≥1280px and mobile 390px for Profile save, Rules unsaved dialog, Billing portal CTA
- [ ] Read-only: do not submit deletes, exports, or checkout on production localhost unless intended

**Navigation cards** (mobile home + desktop sidebar) — **preserve**; this audit targets **content panels** only.