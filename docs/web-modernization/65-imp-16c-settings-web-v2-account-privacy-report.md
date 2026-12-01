# IMP-16C — Settings Web V2 Account, Privacy and Preferences

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16D  
**Date:** 2025-12-01  
**Scope:** Account, profile, privacy, notifications, appearance presentation inside the IMP-16B shell. **No** schema, auth, privacy enforcement, notification delivery, billing, broker, trading rules, vault/story domain, or delete-account contract changes.

**Prerequisites:** [63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md) · [64-imp-16b](./64-imp-16b-settings-web-v2-workspace-report.md)

---

## 1. Executive summary

Modernized **Account category** destinations under `[data-tt-settings-v2]` using shared form primitives (`settingsV2Chrome.ts`, extended `settingsV2Canvas.css`, `SettingsV2Toggle`). Extracted **Profile** (`SettingsProfileEditor`), **Account & security** (`SettingsAccountSecurity`), and **Appearance** (`SettingsAppearancePanel`) while **preserving all mutation paths** in `app/settings/page.tsx` (`saveProfileTab`, password helpers, export/delete entry points).

**Privacy** (`SettingsPrivacySection`) now uses V2 cards and lists; **private profile** remains a **single authoritative toggle** (`persistProfileIsPrivate` → `profiles.is_private`). **Notifications** settings layout uses `SettingsV2Toggle` and clarifies account-level vs browser push. **Vault** / **Story Archive** use V2 card wrappers only.

**Unchanged contracts:** profile save payload, username availability check, avatar upload/crop, Google password flows, notification preference keys/cache, appearance persistence via `AppearanceSettingsSection`.

---

## 2. Native / web preference parity (high level)

| Area | Web (post-16C) | Native (source) | Parity |
|------|----------------|-----------------|--------|
| Profile fields | Avatar, name, username, bio, trading style/model, trader type, primary market, started date | Same supported fields on iOS Settings profile | **Aligned** on exposed fields; social link fields **not present** on web editor (not added) |
| Private profile | Privacy tab toggle → `profiles.is_private` | iOS privacy / profile settings | **Single field**; profile save still carries `is_private` without duplicate UI |
| DM privacy | `persistOwnerDmPrivacy` options list | iOS messaging privacy | **Aligned** (web-only UI refresh) |
| Blocked / muted | Lists + unblock/unmute | Native blocked accounts | **Web supported**; presentation only |
| Notifications | Category toggles + master switch; immediate save | iOS notification prefs | **Keys aligned**; web copy clarifies browser vs native push |
| Appearance | Light / Dark / OG via existing section | iOS appearance | **Aligned** |
| Account email | Read-only display | Same | **Aligned** |
| Password | Google create/update vs email-password change | Provider-specific | **Aligned** (presentation only) |
| P&L / trade visibility toggles | Not in this package (analytics/rules elsewhere) | iOS may surface additional stats privacy | **Documented gap** — not invented in 16C |

Detailed field matrix remains in source: `saveProfileTab` (`profiles` update), `lib/settingsPrivacy.ts`, `lib/notificationPreferences.ts`, `lib/dmPrivacy.ts`.

---

## 3. Duplicate private-profile investigation

| Control | Field | Mutation | UI location |
|---------|-------|----------|-------------|
| Private profile toggle | `profiles.is_private` | `persistProfileIsPrivate` (immediate) | **Privacy** only |
| Profile save payload | `profiles.is_private` | Included in `saveProfileTab` update | **No toggle**; carries current React state |

**Conclusion:** Not duplicate controls — one editor, one persistence path for interactive changes. Profile tab adds cross-link copy pointing users to Privacy. **Do not merge fields.** Automated doc test: `lib/settings/settingsPrivateProfileSemantics.test.ts`.

---

## 4. Components delivered

| Component | Role |
|-----------|------|
| `SettingsProfileEditor.tsx` | Sole `/settings#profile` form surface |
| `SettingsAccountSecurity.tsx` | Email, password, sign-out, export/delete entry |
| `SettingsAppearancePanel.tsx` | Tour replay + `AppearanceSettingsSection` |
| `SettingsV2Toggle.tsx` | Switch + legacy-style button variant (privacy) |
| `settingsV2Chrome.ts` | Class name constants |
| `settingsV2Canvas.css` | IMP-16C form/list/toggle/avatar primitives |

**Refactored:** `SettingsPrivacySection.tsx`, `NotificationPreferencesSettingsSection.tsx` (layout `settings` only; sidebar layout unchanged).

---

## 5. Save and mutation behavior

| Control | Save model | Notes |
|---------|------------|-------|
| Profile | Explicit **Save Profile** | Unchanged validation, username conflict query, upload progress, `savingProfileRef` guard |
| Private profile | Immediate | Optimistic + rollback on failure |
| DM privacy | Immediate | Rollback on failure |
| Notification toggles | Immediate | Optimistic via cache; per-key `savingKey` |
| Appearance | Immediate (existing) | No second theme owner |
| Password | Explicit actions | Unchanged modals/APIs |

**No** universal Settings save button introduced.

---

## 6. Cross-surface reconciliation

Post-save profile reconciliation **unchanged** (`persistSettingsProfileEverywhere`, shared profile slice). **Pass 3:** any stale consumer not subscribing to profile patch events remains a known monolith limitation (IMP-16B-04 / MF-011).

---

## 7. Responsive / navigation

- IMP-16B workspace, hash map, lazy mounting **preserved**.
- Forms remain within `tt-settings-v2-main` max width.
- `data-testid`: `settings.profile`, `settings.account`, `settings.privacy`, `settings.notifications`, `settings.appearance`.

**Authenticated viewport RTV:** Not run (agent).

---

## 8. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **13 tests pass** (hash, nav, private-profile semantics) |
| ESLint (touched components) | **No issues** reported |
| `npm run build` / full `tsc` | **Not re-run this session**; prior unrelated `ImportPageContent.tsx` blocker still applies per protection rules |
| Authenticated browser (profile save, privacy, notifications, OG/Light/Dark) | **Not run** |
| Cross-platform iOS compare | **Not run** |

---

## 9. Protected dependencies

**Confirmed unchanged:** Supabase schema/RLS/RPC, auth providers, `persistProfileIsPrivate`, notification infrastructure, entitlement resolution, global appearance palettes, Settings nav config, vault/story semantics, delete-account API (presentation only; IMP-16H), native iOS.

---

## 10. Remaining gaps (Pass 2 / Pass 3)

| Item | Owner |
|------|-------|
| Subscription / affiliate / trading domain glass panels | IMP-16D–16G |
| OAuth broker return UX | IMP-16E |
| Settings monolith mutation extraction | Pass 3 / MF-011 |
| Portaled modal V2 theming | P2-SET-001 |
| Optional profile social links if native-only today | PO + IMP-14 |
| Full production build green | Out of scope for Settings packages |

---

## 11. Refinement backlog

- **P2-SET-002:** Partially addressed for Account category panels; trading/membership panels remain.

---

**IMP-16D** regression: verify profile save + private-profile interaction per [66-imp-16d](./66-imp-16d-settings-web-v2-trading-accounts-report.md) §9.