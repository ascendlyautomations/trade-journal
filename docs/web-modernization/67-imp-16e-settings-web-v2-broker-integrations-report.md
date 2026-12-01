# IMP-16E — Settings Web V2 Broker Integrations

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16F  
**Date:** 2025-12-01  
**Scope:** Broker Integrations workspace, Tradovate/Rithmic presentation, OAuth return UX copy + redirect, link-existing eligibility UX, modal styling (presentation). **No** BFF, OAuth redirect URI, credential, import algorithm, or Rithmic flag changes.

**Prerequisites:** [63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md) · [64–66](./64-imp-16b-settings-web-v2-workspace-report.md) · [66-imp-16d](./66-imp-16d-settings-web-v2-trading-accounts-report.md)

---

## 1. Executive summary

Delivered **`SettingsBrokerIntegrationsWorkspace`** aligned to iOS V1.1 structure:

- Security **disclaimer** (native wording + import scope clarification).
- **Tradovate** and **Rithmic** as separate collapsible provider cards (default **collapsed**).
- Tradovate: per-login **collapsed** sections, masked broker IDs, full-width **Import Trades**, secondary **Refresh Accounts**, destructive **Disconnect** with confirmation.
- **Link Existing Account** modal: loading / empty eligible / error states; eligibility via `filterAccountsForTradeEntry`.
- **OAuth success** copy updated; interstitial page **`router.replace("/settings#broker-integrations")`** on success (IMP-16A-003 partial — callback URL unchanged).
- Rithmic: **preserved** `showConnectUi` BFF gate; explicit copy when hidden.

---

## 2. Native / web parity matrix (summary)

| Area | iOS V1.1 | Web post-16E | Gap |
|------|----------|--------------|-----|
| Disclaimer | Yes | Yes | — |
| Collapsed broker cards | Yes | Yes | — |
| Collapsed logins | Yes | Yes (Tradovate) | Rithmic panels still flat (legacy embed) |
| Masked broker IDs | Yes | `maskBrokerIdentifier` | — |
| Link eligibility empty explain | Yes (investigation) | Yes (filtered list + copy) | Full parity vs native filter rules **RTV** |
| OAuth return to integrations | Native deep link | Web → `#broker-integrations` | Intermediate `/settings/integrations/tradovate` retained for OAuth registration |
| Rithmic visibility | Environment | `showConnectUi` unchanged | PO rollout unchanged |
| Import / refresh / disconnect contracts | BFF | Unchanged | — |

---

## 3. Rithmic visibility (IMP-16A-006 / MF-019)

| Check | Finding |
|-------|---------|
| Gate | `GET /api/integrations/rithmic/connect` → `showConnectUi === true` |
| Client change in 16E | **None** — section hidden when gate false |
| When false in V2 | Explanatory copy inside collapsed Rithmic card |
| PO decision | Production Rithmic enablement remains server/env |

---

## 4. OAuth return (IMP-16A-003)

| Item | Before | After |
|------|--------|-------|
| Success user message | "future update" | Link + import guidance |
| Result page CTA | `/settings` | `/settings#broker-integrations` |
| Success flow | Static page | Auto-redirect to broker tab |
| Backend redirect URI | `/settings/integrations/tradovate?…` | **Unchanged** (protected) |

---

## 5. Components

| Component | Role |
|-----------|------|
| `SettingsBrokerIntegrationsWorkspace.tsx` | Tab shell |
| `broker/BrokerIntegrationsDisclaimer.tsx` | Disclaimer |
| `broker/BrokerIntegrationCollapsibleCard.tsx` | Provider card |
| `broker/BrokerLinkExistingModal.tsx` | Link-existing V2 modal |
| `TradovateIntegrationSettingsSection.tsx` | `presentation="settings-v2"` |
| `RithmicIntegrationSettingsSection.tsx` | Gate + V2 wrapper |

---

## 6. Disconnect semantics (presentation)

Confirm copy: removes broker **connection/mappings** for the login; journal accounts and imported trades **remain**. Matches existing Tradovate disconnect BFF behavior (no contract change).

---

## 7. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **18 tests pass** (includes broker visibility doc + OAuth redirect doc) |
| `tradovateOAuthCallback.test.ts` (node strip-types) | **Not run in CI script** — `@/` imports require existing project test runner |
| ESLint touched broker files | Clean |
| Authenticated broker E2E | **Not run** |
| Production build | **Not run** |

---

## 8. Protected dependencies

**Confirmed unchanged:** Tradovate/Rithmic API routes, OAuth callback handler path, token storage, import sync, account mapping RPCs, feature flags, IMP-12E Import page.

---

## 9. Pass 2 / PO

- Full Rithmic login/account panel collapse + V2 modals (deep in `Rithmic*Panel.tsx`).
- Create-account modal V2 theming when opened from broker flows.
- Portal modals to `document.body` if clipping found in RTV.
- Optional server redirect straight to hash (needs PO if redirect URI change).

---

**Stop for product owner review** before IMP-16F.