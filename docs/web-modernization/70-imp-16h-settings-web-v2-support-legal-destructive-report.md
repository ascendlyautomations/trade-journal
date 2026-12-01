# IMP-16H — Settings Web V2 Support, Legal & Destructive Actions

**Status:** Implemented — **awaiting product owner review** before IMP-16I  
**Date:** 2025-12-01  
**Scope:** Support & Legal in-settings workspaces, V2 account deletion dialogs, export pending state, `#help` alias. **No** delete/export/bug-report API or legal content changes.

**Prerequisites:** IMP-16A–16G

---

## 1. Executive summary

- **`support` / `legal` tabs** — `#support`, `#legal`, legacy `#help` → support workspace.
- **`SettingsSupportWorkspace`** — V2 action rows: help center, contact support, feedback, **Report a bug** (`BugReportModal`), what's new, review, withdrawals, expense tracker.
- **`SettingsLegalWorkspace`** — terms, privacy, community guidelines, refund policy, affiliate terms (new tab).
- **`SettingsAccountDeletionDialogs`** — V2 cards; hold-to-delete unchanged; final copy documents **billing not auto-cancelled**.
- **IMP-16C preserved** — `SettingsAccountSecurity` only presentation tweaks (export label + pending state).

Nav Support/Legal categories now open **panels** (single row each) instead of scattered external-only links — same underlying routes/handlers.

---

## 2. Native / web parity matrix (support & legal)

| Feature | Native | Web destination | Handler | Parity |
|---------|--------|-----------------|---------|--------|
| Help hub | Support hierarchy | `/help` + in-settings Support | Link | Partial — web hub unchanged |
| Contact support | Native flow | `/support` | Page | RTV |
| Product feedback | — | `/feedback` | Page | Web |
| Report bug | Native subflow | Settings → BugReportModal | `submitBugReport` | Web modal |
| What's new | — | `/whats-new` | Link | Web |
| Leave review | StoreKit | `UserReviewModal` | Existing | Web only modal |
| Withdrawal history | — | `/withdrawals` | Journal ledger | Web |
| Expense tracker | — | `/prop-firm-expenses` | Link | Web |
| Legal docs | In-app | `/terms`, `/privacy`, etc. | Static pages | Equivalent |
| Affiliate terms | — | `/affiliate-terms` | Added to Legal workspace | Web |
| Data export | RTV | Account & Security | `GET /api/export-data` | Unchanged |
| Delete account | RTV | Account & Security | `POST /api/delete-account` | Unchanged |
| Sign out | Native | Account & Security + nav footer | `supabase.auth.signOut` | Unchanged |

**Completed in IMP-16C (not duplicated):** email display, password create/update, Google dual-login flows, sign-out, export/delete entry points.

---

## 3. Protected contracts

| Area | Contract |
|------|-----------|
| Delete account | `POST /api/delete-account` + hold button + two-step confirm |
| Export | `GET /api/export-data` → CSV download `tradetrax_data.csv` |
| Bug report | `submitBugReport` / `BugReportModal` fields (title, description, severity, screenshot, page URL, browser info) |
| Support delivery | External `/support`, `/help` pages |
| Sign out | Shared page handler |

No schema, RLS, or `/api/delete-account` logic changes.

---

## 4. Remaining Settings inventory (for IMP-16I)

| Tab / area | V2 status | Notes |
|------------|-----------|--------|
| Profile | ✅ 16C | |
| Account & Security | ✅ 16C + 16H export pending | |
| Privacy | ✅ 16C | |
| Notifications | ✅ 16C | |
| Appearance | ✅ 16C | |
| Trading accounts | ✅ 16D | |
| Broker integrations | ✅ 16E | |
| Trading rules | ✅ 16F | |
| Plan & billing | ✅ 16G | |
| Affiliate | ✅ 16G | |
| Vault | ✅ partial (card wrapper in page) | RTV inner VaultHome chrome |
| Story archive | ✅ partial (card wrapper) | RTV |
| Support | ✅ 16H | |
| Legal | ✅ 16H | |
| `/help` standalone page | Legacy glass | Out of scope — not Settings canvas |
| BugReportModal inner form | Legacy submission styles | Optional Pass 2 V2 modal skin |
| Trading account delete | **No web UI** | IMP-16D PO decision |

---

## 5. IMP-16I regression checklist (consolidated)

1. All `SettingsTabId` hashes + legacy aliases (`#rules`, `#referrals`, `#help`, copy-trading, broker aliases).
2. Trading rules unsaved guard across nav, browser back, sidebar.
3. Broker OAuth return `#broker-integrations`.
4. Affiliate payouts vs `/withdrawals` labeling.
5. Apple vs Stripe membership actions.
6. Account export pending; delete two-step + hold ( **no live delete in RTV** ).
7. Support bug modal open/close; no duplicate submit.
8. Light / dark / OG on all tabs.
9. Mobile settings home → panel open/close.
10. Desktop wide layout broker + trading accounts only.
11. `npm run test:settings-nav`.

---

## 6. Verification

| Check | Result |
|-------|--------|
| `npm run test:settings-nav` | **34 pass** (+ support/legal destination + `#help` hash) |
| ESLint touched files | Clean |
| Browser RTV | **Not run** |
| Production build | **Not run** |
| Live account deletion | **Not performed** |

---

## 7. PO decisions / Pass 2

- Subscription cancellation wording on delete — documented; not verified against delete API side effects.
- Native **About** screen — no web Settings panel equivalent.
- `/help` hub V2 canvas modernization — deferred (external page).

---

**Stop for product owner review** before IMP-16I integrated regression.