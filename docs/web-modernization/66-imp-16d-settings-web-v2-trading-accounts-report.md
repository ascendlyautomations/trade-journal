# IMP-16D — Settings Web V2 Trading Accounts and Copy Trading

**Status:** Implemented — **awaiting product owner visual and functional review** before IMP-16E  
**Date:** 2025-12-01  
**Scope:** Trading Accounts + Copy Trading presentation inside Settings V2 wide layout. **No** account/create/delete contracts, copy-trading persistence, broker mappings, backtest isolation, or entitlement changes.

**Prerequisites:** [63-imp-16a](./63-imp-16a-settings-web-v2-preflight-report.md) · [64-imp-16b](./64-imp-16b-settings-web-v2-workspace-report.md) · [65-imp-16c](./65-imp-16c-settings-web-v2-account-privacy-report.md)

---

## 1. Executive summary

Delivered **semantic V2 surfaces** for Trading Accounts and Copy Trading under `[data-tt-settings-v2]`:

- **`SettingsTradingAccountsWorkspace`** — stacks accounts + copy trading; preserves `#settings-copy-trading-section` anchor and hash focus from IMP-16B.
- **`TradingAccountSettingsRow`** — extracted account row UI (category, mode, filter status, actions).
- **`tradingAccountSettingsPresentation.ts`** — status labels + `safeAccountNumberLabel` for reference IDs (hides UUID-like values).
- **Loading vs empty vs error** — distinct copy + retry for account load failures.

**Contracts unchanged:** `insertTradingAccount`, `updateTradingAccount`, `setTradingAccountFilterVisibility`, eval→funded graduation, free slot limits (`FREE_PLAN_ACCOUNT_LIMIT`), copy group CRUD, `deleteCopyTradingGroup` unlink semantics, `CreateAccountModal` / `CopyTradingGroupEditorModal`.

---

## 2. Account deletion semantics (IMP-16A-019)

| Question | Web source finding |
|----------|-------------------|
| Delete trading account UI | **Not present** in `TradingAccountsSettingsSection` |
| Hide from filters | `setTradingAccountFilterVisibility` — history preserved |
| Native delete/archive | **RTV required** — not implemented on web |

**No deletion semantics changed.** Section copy clarifies hide ≠ delete. **PO decision still open** for native parity if delete requires schema/workflow changes.

---

## 3. Copy Trading deletion (confirmed contract)

Per `lib/copyTradingGroups.ts` (`deleteCopyTradingGroup`):

- Removes group + memberships.
- **Does not** delete trading accounts or historical trades.
- Unlinks `trades.copy_trading_group_id` for that group.

Confirm modal copy unchanged. Unit doc test: `copyTradingGroupDeletionSemantics.test.ts`.

---

## 4. Native / web parity (summary)

| Capability | Web post-16D | Notes |
|------------|--------------|-------|
| Create / edit account | Yes | Existing modals |
| Eval → Funded | Yes | Upgrade action preserved |
| Show/hide in filters | Yes | Not deletion |
| Free 3-slot limits | Yes | `countDistinctAccountSlots` |
| Copy trading groups | Embedded under Trading Accounts | iOS may use separate nav — unchanged |
| Copy group eligible accounts | `filterAccountsForTradeEntry` in editor | Backtest isolation preserved |
| Broker-linked display in account list | **Not** in this section | IMP-16E |
| Delete trading account | **No web UI** | Documented gap |

---

## 5. Component boundaries

| Component | Role |
|-----------|------|
| `SettingsTradingAccountsWorkspace.tsx` | Settings tab composition + test ids |
| `TradingAccountSettingsRow.tsx` | Row presentation |
| `TradingAccountsSettingsSection.tsx` | Data, mutations, pagination (presentation prop `settings-v2`) |
| `CopyTradingGroupsSection.tsx` | Groups list + modals (`presentation="settings-v2"` in Settings) |
| `tradingAccountSettingsPresentation.ts` | Pure display helpers |

---

## 6. Deep links

| Hash | Behavior (unchanged) |
|------|----------------------|
| `#trading-accounts` | Trading Accounts tab |
| `#copy-trading-groups` / `#copy-trading-accounts` | Same tab + scroll to `#settings-copy-trading-section` |
| `#dashboard-risk` / `#prop-firm` | Trading Accounts tab |

`npm run test:settings-nav` includes hash regression tests.

---

## 7. Cross-surface reconciliation

Account mutations still invalidate via **`invalidateAccountsCache`** / `appDataCache` subscription — same as pre-16D. **Pass 3:** document any picker staleness without new stores (no changes in 16D).

---

## 8. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **16 tests pass** |
| ESLint (touched files) | Clean |
| Production build / auth browser RTV | **Not run** |
| Cross-platform iOS compare | **Not run** |

---

## 9. Regression checklist (includes IMP-16C)

- [ ] Profile save on `#profile` after editing private profile on `#privacy` (no stale `is_private` in save payload)
- [ ] Copy-trading deep link scroll on desktop/mobile
- [ ] Hide/show account updates Dashboard/Trades pickers
- [ ] Copy group create/edit with Free vs TraxPro
- [ ] Light / Dark / OG — account row status colors

---

## 10. Protected dependencies

**Confirmed unchanged:** account schemas, limits, lifecycle, copy-trading tables/RPCs, broker integrations, backtest filters, prop firm math, pickers, IMP-13B sidebar, IMP-16C account category.

---

## 11. Remaining gaps

| Item | Owner |
|------|-------|
| Trading account delete/archive native parity | PO + potential contract work |
| Broker-linked badges on account rows | IMP-16E |
| Modal/sheet V2 theming (CreateAccount, CopyTrading editor) | Pass 2 P2-SET-001 |
| Contextual action menus vs chip buttons | Pass 2 polish |

---

**Stop for product owner review** before IMP-16E.