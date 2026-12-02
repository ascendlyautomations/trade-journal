# IMP-16I — Settings Web V2 Integrated Regression & Pass 1 Sign-off

**Status:** Complete — **Pass 1 implementation complete with outstanding verification**  
**Date:** 2025-12-01  
**Disposition:** Settings V2 **feature implementation is complete**; **browser RTV, production build, and cross-platform runtime** remain **mandatory pre-release** (not executed in this package).

---

## 1. Executive summary

Consolidated audit of IMP-16A–16H: navigation, contracts, lazy mounting, and automated tests (**36 pass**). **Two localized fixes** in IMP-16I:

| ID | Severity | Fix |
|----|----------|-----|
| IMP-16I-001 | Functional (latent) | Profile save prefers `profile.is_private` when boolean; refresh paths sync `isPrivate` from profile row |
| IMP-16I-002 | Copy accuracy | Delete final dialog: Stripe may cancel via `deleteUserAdmin`; Apple still user-managed |

**Not run:** authenticated browser RTV matrix, production `next build`, real broker/billing mutations.

**Native iOS:** No changes in Settings packages (source-level).

---

## 2. Complete Settings inventory

| Category | Section | Canonical hash | Legacy aliases | Presentation | Data / mutations (owner) | V2 | Auto tests | RTV |
|----------|---------|----------------|----------------|----------------|---------------------------|-----|------------|-----|
| Account | Profile | `#profile` | — | `SettingsProfileEditor` | `saveProfileTab` / `profiles` | ✅ 16C | Partial | Not run |
| Account | Account & Security | `#account` | — | `SettingsAccountSecurity` | page: password, export, delete entry | ✅ 16C+16H | Partial | Not run |
| Account | Privacy | `#privacy` | — | `SettingsPrivacySection` | `persistProfileIsPrivate` | ✅ 16C | Doc | Not run |
| Account | Notifications | `#notifications` | — | `NotificationPreferencesSettingsSection` | immediate toggles | ✅ 16C | Nav | Not run |
| Account | Appearance | `#appearance` | — | `SettingsAppearancePanel` | `AppearanceSettingsSection` | ✅ 16C | Nav | Not run |
| Trading | Trading Accounts | `#trading-accounts` | `#dashboard-risk`, `#prop-firm`, `#copy-trading-*` | `SettingsTradingAccountsWorkspace` | existing account/copy libs | ✅ 16D | Partial | Not run |
| Trading | Broker Integrations | `#broker-integrations` | `#brokers`, `#integrations` | `SettingsBrokerIntegrationsWorkspace` | BFF unchanged | ✅ 16E | OAuth doc | Not run |
| Trading | Trading Rules | `#trading-analytics` | `#rules` | `SettingsTradingRulesWorkspace` | `tradingPreferencesStore` | ✅ 16F | Yes | Not run |
| Membership | Plan & Billing | `#subscription` | — | `SettingsMembershipWorkspace` | `useProGate`, checkout, portal | ✅ 16G | Yes | Not run |
| Membership | Affiliate | `#affiliate` | `#referrals` | `SettingsAffiliateWorkspace` | profile + connect APIs | ✅ 16G | Yes | Not run |
| Personal | Vault | `#vault` | — | `SETTINGS_V2_CARD` + `VaultHome` | vault libs | Partial | Nav | Not run |
| Personal | Story Archive | `#story-archive` | — | card + `StoryArchiveHome` | story libs | Partial | Nav | Not run |
| Support | Help & Support | `#support` | `#help` | `SettingsSupportWorkspace` | links + `BugReportModal` | ✅ 16H | Yes | Not run |
| Legal | Legal | `#legal` | — | `SettingsLegalWorkspace` | static routes | ✅ 16H | Yes | Not run |
| Nav | Support/Legal extras | — | external `/help`, etc. | Desktop nav links → panels | — | ✅ 16H | — | — |
| Nav | Withdrawals / expenses | — | in Support workspace | `/withdrawals`, `/prop-firm-expenses` | journal | ✅ 16H | Yes | Not run |
| Nav | Review | — | review action | `UserReviewModal` | existing | ✅ 16H | — | Not run |

**Lazy mount:** Only `activeTab === …` panels render (conditional JSX in `settings/page.tsx`).

---

## 3. IMP-16A–16I completion matrix

| Package | Delivered | Regression notes |
|---------|-----------|------------------|
| 16A Preflight | Inventory + order | Baseline for 16I |
| 16B Workspace | Nav, hash, canvas | Aliases verified in tests |
| 16C Account | Profile, privacy, notif, appearance | **16I privacy sync fix** |
| 16D Trading accounts | Workspace, rows | No delete UI (PO) |
| 16E Broker | Workspace, OAuth return | RTV broker pending |
| 16F Trading rules | V2 + manual save | ESLint set-state-in-effect (documented) |
| 16G Billing/affiliate | Workspaces | Provider visibility tested |
| 16H Support/legal/destructive | Panels + delete V2 | Delete copy corrected 16I |
| 16I Regression | Audit + fixes + sign-off | This report |

---

## 4. Navigation regression (automated)

| Alias / hash | Expected tab | Test |
|--------------|--------------|------|
| `#rules` | `trading-analytics` | ✅ |
| `#referrals` | `affiliate` | ✅ |
| `#help` | `support` | ✅ |
| `#copy-trading-groups` | trading-accounts + focus | ✅ |
| `#brokers` | broker-integrations | ✅ |
| All panel ids in nav | exactly once | ✅ |

**Not automated:** browser back/forward, refresh mid-draft on trading rules, mobile back stack.

---

## 5. Cross-app entry points (source verified)

| Entry | Target | Status |
|-------|--------|--------|
| Scorecard / Psychology | `#trading-analytics` | Grep confirmed |
| Import (IMP-12E) | `#broker-integrations` | Confirmed |
| Activity notif prefs (IMP-17B) | `#notifications` | Confirmed |
| Prop firm views | `#trading-accounts` | Confirmed |
| Profile edit | `#profile` | Confirmed |
| Stripe portal return | `#subscription` + query strip | page logic |
| Tradovate OAuth | `/settings#broker-integrations` | 16E |

---

## 6. Functional regression (source-level)

### 6.1 Privacy reconciliation (IMP-16I-001)

**Risk:** After privacy immediate save, async profile refresh could leave `isPrivate` state stale; profile save could revert `is_private`.

**Mitigation:** `syncPrivateFromProfileRow` on refresh; `resolvedIsPrivate` on save.

### 6.2 Trading Rules

Manual save, draft API, unsaved dialog unchanged. `NumberRule`/`OverrideRule` `useEffect` sync drafts — **eslint react-hooks/set-state-in-effect** (pre-existing); no behavior change in 16I.

### 6.3 Membership

`unknown` → "Checking plan…". Apple vs Stripe portal gating unit-tested.

### 6.4 Affiliate

`/payouts` vs `/withdrawals` — sidebar **Payouts** → `/withdrawals` (`desktopAppNavConfig.ts`).

### 6.5 Account deletion (IMP-16I-002)

`deleteUserAdmin` → `cancelStripeSubscriptions` when Stripe customer exists. **App Store** not cancelled in pipeline — dialog copy updated.

**Destructive RTV:** Not performed (by design).

---

## 7. Security (source-level)

- No new service-role usage in Settings UI.
- Bug report: existing `captureBrowserInfo` only; no tokens in IMP-16H copy.
- Account isolation unchanged (RLS / existing APIs).
- **Unchanged:** delete/export/bug-report APIs.

---

## 8. State ownership

| Domain | Owner | Duplicate store introduced? |
|--------|-------|----------------------------|
| Profile | `UserProfileProvider` + page draft | No |
| Trading rules | `tradingPreferencesStore` | No |
| Billing | `useProGate` | No |
| Affiliate | page + repositories | No |
| Brokers | existing BFF | No |

Affiliate connect refresh: tab-scoped effect on `affiliate` only.

---

## 9. Automated verification

| Command | Result |
|---------|--------|
| `npm run test:settings-nav` | **36 / 36 pass** |
| `tsc --noEmit` | **Fails** — unrelated `ImportPageContent`, `PsychologyCoachChat`, `ScorecardRulesScopeToolbar`, `propFirmPortfolioAnalytics`; settings `page.tsx` pre-existing type issues |
| ESLint settings touched | Warnings only on monolith `page.tsx` (unused vars) |
| `next build` | **Not run** (unrelated blockers policy) |
| Browser RTV | **Not run** |

---

## 10. Responsive & appearance matrix

| Viewport / theme | Verified in IMP-16I |
|------------------|---------------------|
| 1440×900 … 360×800 | **Not run** |
| Light / Dark / OG | **Not run** |
| Sidebar expanded/collapsed | **Not run** |

Recorded as **P2-SET-003** / **P3-SET-003** backlog.

---

## 11. Confirmed remaining defects

| ID | Severity | Description | Owner |
|----|----------|-------------|-------|
| — | — | No **new** confirmed functional blockers from 16I source audit | — |

**Latent (addressed):** privacy stale `is_private` on profile save.

---

## 12. Outstanding PO decisions

| Topic | Reference |
|-------|-----------|
| Trading account delete on web | IMP-16D |
| Rithmic `showConnectUi` | IMP-16E |
| Account override eligibility vs native categories | IMP-16F |
| Delete + Apple subscription user messaging | Partially clarified 16I; RTV copy |

---

## 13. Consolidated Pass 2 backlog (Settings)

| ID | Item |
|----|------|
| P2-SET-001 | Portaled modals V2 tokens (delete, broker link, crop, bug report) |
| P2-SET-002 | **Closed** — domain panels V2 (16C–16H) |
| P2-SET-003 | Browser RTV all tabs × themes × viewports |
| P2-SET-004 | Trading Rules unsaved dialog V2 skin |
| P2-SET-005 | Vault / Story Archive inner chrome |
| P2-SET-006 | Legacy `/help` hub glass |
| P2-SET-007 | CreateAccountModal / CopyTradingGroupEditor glass |
| P2-SET-008 | Rithmic nested panel polish |
| P2-SET-009 | Minor spacing / portal dropdown alignment |

---

## 14. Consolidated Pass 3 / release verification

1. Authenticated Settings RTV checklist (§16 below).  
2. Real Tradovate OAuth + `#broker-integrations` return.  
3. Trading Rules save + Scorecard cache reconciliation.  
4. Stripe portal + checkout smoke (test mode).  
5. Apple-managed account presentation (TestFlight).  
6. Notification prefs parity Activity ↔ Settings.  
7. Production build green.  
8. HAR / hydration performance (`P3-SET-003`).  

---

## 15. Manual PO verification checklist

- [ ] All nav tabs + aliases from cold load  
- [ ] Trading Rules: Save, Discard, Save & Exit, browser back  
- [ ] Privacy toggle then Profile save (private state persists)  
- [ ] Broker collapse/expand, link existing, disconnect confirm  
- [ ] Membership: free, unknown, Stripe portal, Apple copy  
- [ ] Affiliate: copy code/link; payouts link → `/payouts`  
- [ ] Support: bug modal open/close (no prod submit)  
- [ ] Delete: explainer → final → cancel (no hold complete)  
- [ ] Export CSV pending label  
- [ ] Light / Dark / OG on Profile, Rules, Broker, Membership  
- [ ] Mobile settings home → section → back  

---

## 16. Protected dependency confirmation

**Unchanged in IMP-16A–16I:** Supabase schema/RLS, billing entitlement resolution, broker BFF contracts, trading preferences persistence, compliance math, affiliate commission RPCs, native iOS, global appearance tokens, IMP-13B sidebar IA.

---

## 17. Recommended Pass 1 disposition

**Pass 1 implementation complete with outstanding verification.**

Do **not** declare production-ready until **P2-SET-003** (minimum) and Pass 3 broker/billing smoke are executed.

**Stop for product owner review.** Do not auto-start Pass 2/3.

---

## 18. Fixes applied in IMP-16I

| File | Change |
|------|--------|
| `app/settings/page.tsx` | Privacy sync + save resolution |
| `SettingsAccountDeletionDialogs.tsx` | Verified delete/subscription copy |
| `lib/settings/settingsProfilePrivacyReconciliation.test.ts` | Regression doc test |