# IMP-16A — Settings Web V2 Comprehensive Preflight Audit

**Status:** Investigation complete — **awaiting product owner approval before implementation**  
**Date:** 2025-12-01  
**Scope:** Read-only static source analysis + cross-reference of modernization audits (re-verified against current tree). **No authenticated/runtime verification** unless labeled **RTV**.  
**Authority:** Shipping native iOS V1.1 under `native-ios/TradeTraxs/TradeTraxs/Features/Settings/` is the reference for functionality, information hierarchy, and broker integrations presentation.

**Preserved constraint:** No implementation, flag changes, broker OAuth live tests, purchases, destructive mutations, or schema/RPC edits during this audit. Documentation-only deliverable.

---

## 1. Executive summary (for product owner)

| Topic | Finding |
|-------|---------|
| **Architecture concentration** | Web Settings is a **2,444-line** monolith (`app/settings/page.tsx`) plus **~4,872 LOC** in extracted sections (accounts, broker, trading rules). Conditional tab mounting helps, but **profile row fetch, entitlement gate, and admin check run on every Settings open** regardless of tab (**MF-011**, **MF-022**). |
| **Navigation** | Single route `/settings` with **hash tabs** (`TabId`) and desktop category nav (`SETTINGS_SECTIONS`). Mobile uses **grouped home → section drawer** (`MobileWebSettingsHome`). Deep-link aliases largely match iOS `SettingsRoute.fromDeepLinkSegment` except **`copy-trading-*` (native-only mapping)** and legacy **`rules` / `dashboard-risk` → trading-accounts** (not trading rules). |
| **Highest functional risks** | **Rithmic** UI hidden unless BFF reports `showConnectUi` (**MF-019**). **Tradovate OAuth** lands on `/settings/integrations/tradovate` with **stale success copy** and weak return to broker tab (**IMP-16A-003**). **Link Existing Account** lists **all** owned accounts in a `<select>` with no in-modal empty-state distinction (**RTV** for eligibility). **Apple vs Stripe** management: web **does** gate portal vs App Store copy via `useProGate` / `billingProvider` (source verified). |
| **Highest visual risks** | Page wrapper **`tt-phase4-dark`** + pervasive **`bg-white/5`, `text-white`, `text-gray-400`** on panels; **`AppearanceSettingsSection` already uses semantic V2 tokens** — inconsistent with rest of Settings (**MF-008**). Light mode readability **suspected failure** same class as Profile/Feed preflights; **not RTV screenshoted** in this pass. |
| **Profile coordination** | **Authoritative profile editor: `/settings#profile` only** (`saveProfileTab`, avatar crop, username limits). **Do not** add a competing editor on Profile route (**IMP-14A**). Privacy tab duplicates **private profile** toggle synced via `SettingsPrivacySection` + profile fields. |
| **Broker parity gap** | iOS **V1.1** broker UX: top disclaimer, per-broker cards, **collapsed-by-default** logins, masked IDs, nested accounts, import-first actions (`BrokerIntegrationsView`). Web: **flat Tradovate section** (669 LOC) + conditional Rithmic panels; **no** shared disclaimer/collapse model (**IMP-16A-007**). BFF paths **shared** (`/api/integrations/tradovate/*`, rithmic) — **Class B** protected. |
| **Billing / affiliate** | Subscription tab: Stripe checkout + portal, Apple instructions, granted-account copy. **Affiliate** at `#affiliate` (`referrals` alias). **Sidebar `/payouts` = affiliate** vs trading withdrawals at `/withdrawals` documented in **IMP-13A** — Settings must **not** conflate (**PO decision** for sidebar; out of scope to fix here). |
| **Recommended layout** | Preliminary direction: **Option A** desktop categorized workspace (internal nav + bounded content); **mobile** native-aligned grouped list (existing pattern, refined). **Not approved to implement.** |
| **Recommended package order** | **16B** workspace/navigation/deep links → **16C** account/privacy/notifications/appearance → **16D** trading accounts + copy trading → **16E** broker integrations (+ optional link-flow sub-package) → **16F** trading rules → **16G** billing/affiliate → **16H** support/destructive UX → **16I** regression. **16B** blocks extraction; **16E** ∥ **16G** partial after **16B** shell. |
| **PO decisions** | Option A/B/C; copy-trading placement (embedded vs hash); broker package split; whether OAuth result should deep-link `#broker-integrations`; trading account delete semantics on web; Rithmic production scope; Settings Pass 1 appearance scope vs global tokens. |

### Documents re-read (accuracy spot-check)

| Document | Used for |
|----------|----------|
| [21-web-v2-implementation-playbook](./21-web-v2-implementation-playbook.md) | Pass 1 scope, Settings constraints |
| [11-web-v2-design-system](./11-web-v2-design-system.md) | Light/dark/OG, semantic tokens |
| [01-application-inventory](./01-application-inventory.md) | Routes, broker OAuth page |
| [02-ios-web-parity](./02-ios-web-parity.md) | Settings/broker/billing rows |
| [03-data-architecture](./03-data-architecture.md), [03-rpc-inventory](./03-rpc-inventory.md), [03-flag-readiness](./03-flag-readiness.md) | `backendV2.settings` OFF |
| [06-state-ownership](./06-state-ownership.md), [06-mutation-impact-matrix](./06-mutation-impact-matrix.md), [06-realtime-inventory](./06-realtime-inventory.md) | Profile/settings caches |
| [07-protected-dependency-registry](./07-protected-dependency-registry.md), [07-security-isolation](./07-security-isolation.md) | Broker BFF Class B |
| [08-master-findings-register](./08-master-findings-register.md) | MF-008, MF-011, MF-019, MF-022 |
| [59-imp-13a-sidebar-navigation-audit-report](./59-imp-13a-sidebar-navigation-audit-report.md) | Payouts vs affiliate |
| [61-imp-14a-profile-web-v2-preflight-report](./61-imp-14a-profile-web-v2-preflight-report.md) | Profile edit authority |
| [60-imp-12e-import-trades-web-v2-report](./60-imp-12e-import-trades-web-v2-report.md) | Broker CTA deep link |
| Completed IMP-01 shell, IMP-02 dashboard, IMP-03–04 trades/scorecard, IMP-05 psychology, IMP-07 prop firm, IMP-11 vault, IMP-12 import | Cross-surface links |

**Feature flag (`lib/backendV2/flags.ts`):** `backendV2.settings` → **OFF**. iOS may use `rpc_v1_settings_bootstrap` per parity doc — **not wired on web default path**.

---

## 2. Complete Settings inventory

**Primary route:** `/settings` (`app/settings/page.tsx`, client component, imports `utilityDesktopTheme.css`).

**Auxiliary route:** `/settings/integrations/tradovate` — OAuth **result interstitial** (not a settings section).

| Hash / tab `TabId` | Aliases (web `resolveSettingsTabFromHash`) | Primary UI | Actions (confirmed) | Data source | Mutation / contract | Auth | Entitlement | Native equivalent | Save behavior | Loading / error | Protected deps |
|--------------------|-------------------------------------------|------------|---------------------|---------------|-------------------|------|-------------|-------------------|---------------|-----------------|------------------|
| `account` | — | In-page sections in `page.tsx` | View email; change/create password; sign out; export CSV; delete account (hold confirm) | `supabase.auth`, `profiles`, `/api/delete-account` | `deleteUserAdmin` self-service; password via Supabase Auth | Required | — | `SettingsRoute.account` (+ native `.security` separate) | Explicit buttons | Password saving state; delete modals | **Class A** delete pipeline |
| `profile` | — | Profile form in `page.tsx` | Avatar crop/upload; name, username, bio, trading fields; **Save Profile** | `fetchSettingsProfileRow`, `profiles` UPDATE, `settingsProfileCache`, `UserProfileProvider` | `persistSettingsProfileEverywhere`, username change limits | Required | — | `SettingsRoute.profile` | **Explicit Save** | `savingProfile`; validation popups | IMP-14 shared profile contract |
| `privacy` | — | `SettingsPrivacySection` | Private profile toggle; DM audience; blocked/muted lists; content reports | `settingsPrivacy.ts`, `dmPrivacy`, `userBlocks` | Immediate toggle + list actions | Required | — | `SettingsRoute.privacy` + sub-routes on iOS | **Immediate** toggles | `listsLoading`, `listsError` | Privacy enforcement server-side **unchanged** |
| `subscription` | Stripe `?portal=return` | Subscription panel in `page.tsx` | Plan display; TraxPro checkout; Stripe portal; Apple management copy | `useProGate`, `GET /api/billing/entitlement`, profile subscription fields | Checkout BFF; portal session | Required | Checkout blocked when Pro | `SettingsRoute.subscription` (iOS release-flagged) | External flows | `EntitlementStatusNotice` | **Class B** billing |
| `trading-accounts` | `rules`, `dashboard-risk` | `TradingAccountsSettingsSection` + `CopyTradingGroupsSection` | Create/edit accounts; notes; eval→funded; **show/hide** in filters; copy groups | `appDataCache` accounts, `tradingAccounts.ts` | INSERT/UPDATE accounts; copy group APIs | Required | Free account slot limits | `tradingAccounts` + `copyTradingAccounts` (iOS **separate** push) | Per-action save modals | Pagination, search | Account classification **protected** |
| `broker-integrations` | `brokers`, `integrations` | `BrokerIntegrationsSettingsSection` | Tradovate OAuth, refresh, link/create, import sync, disconnect; Rithmic if enabled | `/api/integrations/tradovate/*`, `/api/integrations/rithmic/*` | BFF only (no client secrets) | Required | — | `BrokerIntegrationsView` | Per-action | Section `loading`/`error` | **Class B** broker BFF |
| `notifications` | — | `NotificationPreferencesSettingsSection` | Category toggles; link to deeper prefs **RTV** | `notificationPreferencesCache` | **Immediate** per-toggle `updateNotificationPreference` | Required | — | iOS **nested** notification routes | Immediate | Cache load | — |
| `trading-analytics` | — | `TradingAnalyticsPreferencesSection` | Global + per-account rules; templates; **Save**; unsaved nav guard | `tradingPreferencesStore`, `accounts` SELECT | Manual save global/overrides | Required | TraxPro rules sections **RTV** | `TradingAnalyticsPreferencesView` | **Manual Save** + dialog | `loading`/`saving` | Scorecard compliance defs **protected** |
| `appearance` | — | `AppearanceSettingsSection` | Light / dark / OG | `lib/webAppearance` localStorage | Immediate | Required | — | `SettingsRoute.appearance` | Immediate | — | Must not fork theme system |
| `affiliate` | `referrals` | Affiliate panel in `page.tsx` | Apply, referral link, earnings, Stripe Connect card | `affiliateApplication`, Connect sync | Application modal | Required | Program eligibility | `SettingsRoute.affiliate` (iOS flag) | Mixed | Tab-scoped fetch on activate | Affiliate contracts **protected** |
| `vault` | — | `VaultHome` embedded | Vault browsing (full vault feature) | Vault provider/cache | Vault mutations | Required | — | `SettingsRoute.vault` + `/vault` | Feature-specific | Vault loading | IMP-11A |
| `story-archive` | — | `StoryArchiveHome` embedded | Expired stories list | Story archive loaders | — | Required | — | `StoryArchiveView` | — | — | — |

**External links (not hash tabs):** `/withdrawals`, `/prop-firm-expenses`, `/help`, `/feedback`, `/whats-new`, legal routes, `/admin` (if admin), review action, contextual tour replay.

**Web-only / preserved:** Demo mode rows on mobile settings; admin internal section; embedded **Vault** and **Story Archive** in Settings (native also lists them; web additionally has `/vault` route). **Export My Data (CSV)** on account tab (**RTV** parity vs iOS).

**Missing vs native (confirmed):** iOS **Security** as separate push (`SettingsRoute.security`); iOS **Copy Trading** as separate destination; iOS broker **disclaimer + collapsible hierarchy**; iOS notification **sub-screens**; iOS **About** in settings home; iOS **Report Bug** under support hierarchy; native **Offer code / Restore purchases** (StoreKit).

---

## 3. Route and deep-link inventory

| Destination | Verified callers (sample) |
|-------------|---------------------------|
| `/settings` | Sidebar footer, mobile menu, Capacitor |
| `/settings#profile` | Profile edit, IMP-14 authority |
| `/settings#account` | `Navbar`, `AppAccountDropdown`, mobile menu |
| `/settings#subscription` | Mobile menu, checkout return |
| `/settings#appearance` | `AppAccountDropdown` |
| `/settings#notifications` | Messages iOS-style gear link |
| `/settings#trading-analytics` | Scorecard Edit Rules, Psychology coach links, discovery CTAs |
| `/settings#trading-accounts` | Trade filter bar, prop firm, backtesting, **Tradovate login redirect (misaligned)** |
| `/settings#broker-integrations` | Import, dashboard broker card, trades empty states |
| `/settings#affiliate` | Referral program (alias `#referrals`) |
| `/settings/integrations/tradovate?status=` | OAuth callback redirect |

**iOS-only deep links mapped on native, not web hash resolver:**

- `copy-trading-groups` / `copy-trading-accounts` → web has **no** hash; copy trading only under `#trading-accounts` panel.
- `notifications-messages`, etc. → web single scroll page.

**Compatibility recommendation (Option A):** Preserve **exact hash strings** as primary keys; internal category nav maps 1:1. Add **optional** query `?panel=` only if hash unchanged for backward compatibility. OAuth result page should `replace` to `/settings#broker-integrations` with toast (**PO**, IMP-16A-003).

---

## 4. Native / web functionality parity matrix (summary)

| Area | Classification | Notes |
|------|----------------|-------|
| Settings home hierarchy | **Partially equivalent** | Web desktop sidebar-in-page; iOS grouped `List` |
| Account + security | **Partially equivalent** | Merged on web |
| Profile editing | **Equivalent** (workflow) | Single web editor; IMP-14 defers display parity |
| Privacy + blocks | **Partially equivalent** | iOS sub-routes for blocked/muted/message audience |
| Trading accounts | **Partially equivalent** | Web copy trading embedded |
| Broker integrations | **Partially equivalent** | Native V1.1 chrome >> web flat cards |
| Rithmic | **Missing** (typical prod) | Gated `showConnectUi` |
| Trading rules | **Partially equivalent** | Web has unsaved guard; label differs; info buttons **RTV** |
| Notifications | **Partially equivalent** | iOS drill-down categories |
| Appearance | **Equivalent** | Three modes preserved |
| Billing | **Intentionally different** | Stripe web vs StoreKit iOS; shared entitlement API |
| Affiliate | **Partially equivalent** | Web + `/affiliate/dashboard` |
| Vault / story archive | **Equivalent** entry | Also standalone vault route on web |
| Help / legal | **Equivalent** links | External routes |
| Sign out / delete account | **Equivalent** | Hold-to-delete web component |

---

## 5. Settings navigation architecture

| Question | Observation (source) |
|----------|---------------------|
| Route size | `page.tsx` **2444** lines; largest children: `TradingAnalyticsPreferencesSection` 931, `TradingAccountsSettingsSection` 743, `TradovateIntegrationSettingsSection` 669 |
| Category organization | `SETTINGS_SECTIONS`: Account, TradeTraxs, Personal, Support, Legal (+ Internal admin) |
| Simultaneous section mount | **No** — `{activeTab === "…" && …}` conditional render |
| Simultaneous data fetch | **Partial** — profile/entitlement on mount; affiliate on tab; broker/trading rules/notifications on tab mount |
| Hash navigation | `hashchange` + `history.replaceState`; trading rules **unsaved intercept** rewires hash |
| Mobile | `mobileSectionOpen` + back header; native iOS uses full-screen stack |
| Modals | Delete account, create password, affiliate apply, broker link/create, trading rules unsaved, image crop, feedback |
| Scroll restoration | `useScrollPageTopOnMount` + scroll to top on tab change |
| Unsaved changes | Trading rules only (page-level guard); profile explicit save |

**External entry points:** See §3; highest traffic: **broker-integrations**, **trading-analytics**, **trading-accounts**, **profile**, **account** dropdown.

---

## 6. Profile and account information

**Profile tab fields:** Avatar, display name, username (change limit), bio, trading style, trader type, primary market, trading model, started trading (future date blocked), private profile checkbox (**also** in Privacy tab).

**Coordination IMP-14:** `/settings#profile` is the **only** owner profile editor. Profile route uses **Edit Profile →** this hash. Saves use `persistSettingsProfileEverywhere` + `settingsSaveToSharedSlice` for cross-surface sync.

**Validation (confirmed):** Username normalize/conflict check; `MAX_PROFILE_USERNAME_CHANGES`; bio `constrainProfileBio`; avatar via `useImageCropUpload` + `uploadAvatarFile`.

**Do not** modify profile editing during Settings implementation without IMP-14/16C coordination.

---

## 7. Authentication and account security

| Capability | Email/password | Google | Apple **RTV** |
|------------|----------------|--------|----------------|
| View email | Yes | Yes | Yes |
| Create password (Google) | — | `CreatePasswordModal` | **RTV** |
| Update password | Yes | Yes (if has email password) | **RTV** |
| Sign out | Yes | Yes | Yes |
| Delete account | Hold confirm → POST `/api/delete-account` | Same | Same pipeline `deleteUserAdmin` |

**Reauthentication:** Password change uses session; delete uses hold button then API (no live test performed).

**Account deletion contract (source):** `deleteUserAdmin` with `selfService: true`; Stripe cleanup best-effort; does **not** run during audit.

**Session/cache cleanup on sign-out:** Standard Supabase sign-out in `handleSignOut` (**RTV** full cache sweep).

---

## 8. Privacy and visibility

| Control | Storage / API | UI | Server enforcement | Surfaces affected |
|---------|---------------|-----|--------------------|-------------------|
| Private profile | `profiles.is_private` | Profile + Privacy toggles | RLS + bootstrap gates | Profile, feed visibility **RTV** |
| DM privacy | DM privacy field | Privacy section select | Messaging permission checks | DMs |
| Blocked users | blocks table | List + unblock | Feed/messages filters | Explore, feed |
| Muted DM peers | mute store | List + unmute | Notifications | Messages |
| Content reports | reports list | Read-only list | Moderation pipeline | — |

**No new privacy options** in this program. Presentation vs authorization distinguished per IMP-14 patterns.

---

## 9. Trading account management

**Supported actions (web, confirmed):** Create, edit (modal), notes, eval→funded graduate, toggle **show in account dropdowns** (hide from filters, not delete), search + pagination, free slot enforcement.

**Copy trading:** `CopyTradingGroupsSection` under same tab (`variant="settings"`).

**Account deletion semantics:** No client **delete trading account** flow found in `TradingAccountsSettingsSection` (comment: show/hide for filter visibility). Native manage accounts **RTV** for delete/archive parity.

**Lifecycle / limits:** `FREE_PLAN_ACCOUNT_LIMIT`, `useProGate`, `assertCanCreateTradingAccount`; backtesting/copy-trading isolation via shared `lib/tradingAccounts` + copy groups (**do not change**).

**Cross-surface impact:** `ensureAccountsLoaded` / `invalidateAccountsCache` on broker link; dashboard, trades filter bar, scorecard account scope, prop firm, import.

---

## 10. Broker integrations

**Web structure:** `BrokerIntegrationsSettingsSection` → Tradovate + Rithmic (conditional).

**Tradovate:** Multi-connection fetch; per-connection account load; refresh, disconnect, sync/import, link/create modals.

**Rithmic:** Hidden unless `/api/integrations/rithmic/connect` returns `showConnectUi: true`; test environment notice.

**Native V1.1 (verified `BrokerIntegrationsView`):** Security disclaimer top; provider cards; collapsed brokers/connections; disconnect confirmation; coming soon footer; auto-link prompt; import review sheets.

**Web gaps:** No disclaimer block; no collapse model; success OAuth messaging outdated; Tradovate result page does not return to `#broker-integrations`.

---

## 11. Broker connection and account-linking workflows

| Step | Tradovate web | Notes |
|------|---------------|-------|
| Connect | `startTradovateOAuthConnect` → authorize route | Login redirect uses `#trading-accounts` |
| Callback | `/settings/integrations/tradovate?status=` | Should deep-link broker tab **PO** |
| Account discovery | GET connection accounts; POST refresh | Loading states present |
| Link existing | Modal + all `ownedAccounts` in select | **Empty select** = no eligible vs none owned **RTV** |
| Create & link | `CreateAccountModal` | Parity path exists |
| Import/sync | POST sync endpoint | Invalidates trades cache |
| Disconnect | POST disconnect | Confirmation copy minimal vs native |

**No live OAuth/import performed in audit.**

---

## 12. Broker security and credential handling

| Check | Result |
|-------|--------|
| Auth location | OAuth server-side; bearer on BFF |
| Secrets in browser | **Not** returned in inspected client code |
| Masking | Broker display names in UI; external IDs shown in modals **RTV** vs native masked |
| Error messages | `toUserFacingErrorMessage` pattern |
| Disconnect scope | Per `connectionId` |

**P0 classification:** None **confirmed** in static review. Credential exposure remains **theoretical** pending RTV.

---

## 13. Trading Rules and analytics preferences

- **Route label (web nav):** "Trading Analytics Preferences"; native title **"Trading Rules"**.
- **Save:** Manual save in section; page-level `TradingRulesUnsavedChangesDialog` on hash/tab change.
- **Fields:** Global preferences + per-account overrides; templates; scope fields; sessions, limits, discipline fields (`tradingPreferencesStore`).
- **Autosave:** **None** (intentional parity with native manual save).
- **Downstream:** Scorecard, dashboard risk widgets, psychology analytics — compliance defs **must not change**.

Preserve `/settings#trading-analytics` contract.

---

## 14. Notifications

Single-page toggles grouped: Social, Followers, Messages, Trade Rooms, Achievements, System. **Immediate** persistence via `updateNotificationPreference`.

iOS splits **TradeTraxs Reminders**, Messages, Social, Rooms, Achievements, Product — **partial UI parity**.

Push permission / email channels **not** exposed as unsupported toggles in web section (**RTV** full matrix).

---

## 15. Appearance

`AppearanceSettingsSection` uses **`readWebAppearance` / `writeWebAppearance`** and semantic token classes — **aligned with IMP-01**.

Settings shell and most other tabs use **legacy gradient + glass** — **not** aligned.

Account dropdown also drives appearance → **same authoritative store** (event + localStorage).

---

## 16. Plan and billing

- **Entitlement authority:** `useProGate` + `/api/billing/entitlement` (documented shared with iOS).
- **Stripe:** Checkout for free users; Customer Portal when `billingProvider === "stripe"` or free user with `stripe_customer_id`.
- **Apple:** Instructional copy when `showAppleBilling`; **no** Stripe portal misdirection in source for Apple provider.
- **Granted / manual / creator:** Static explanatory copy.
- **Trial / renewal / cancel scheduled:** `getMembershipStatus` helpers on profile row.

**No purchases or portal opens during audit.**

---

## 17. Affiliate program

- **Settings `#affiliate`:** Referral code/link, earnings, application, `AffiliatePayoutSetupCard`, Connect sync.
- **Separate route:** `/affiliate/dashboard`, `/payouts` (**affiliate payouts** — IMP-13A P0 nav confusion).
- **Trading payouts:** `/withdrawals` (settings link "Withdrawal History").
- **Prop firm payout tracking:** `/analytics/propfirm` + withdrawal ledger.

Do not change commission or sidebar during Settings IMP.

---

## 18. Help, support and legal

Settings links: Help, Feedback, What's New, Leave a Review, Terms, Privacy Policy, Community Guidelines, Refund Policy (new tab).

Native adds **About**, **Report Bug** subflow, **Contact Support** — web uses `/help` hub **RTV**.

---

## 19. Destructive action inventory

| Action | Target | Confirmation | Reauth | Data impact |
|--------|--------|--------------|--------|-------------|
| Delete account | User | Explainer + final + hold | Session | Full `deleteUserAdmin` |
| Sign out | Session | None | — | Local session |
| Disconnect broker | Connection | Minimal web / native dialog | Bearer | Connections row |
| Unblock / unmute | Peer | Immediate | — | Social visibility |
| Trading rules discard | Draft | Unsaved dialog | — | Reverts draft |
| Delete trading account | — | **Not found on web** | — | **RTV** |

---

## 20. Save behavior and unsaved changes

| Section | Behavior |
|---------|----------|
| Appearance | Immediate toggle |
| Notifications | Immediate toggle |
| Privacy (private/DM) | Immediate |
| Profile | Explicit Save |
| Trading rules | Manual Save + nav guard |
| Trading accounts | Modal saves |
| Broker | Per-action POST |
| Subscription | External checkout/portal |
| Affiliate | Modal / async |
| Account password | Explicit |
| Read-only | Email display, reports list |

---

## 21. Data architecture and protected dependencies

| Layer | Settings usage |
|-------|----------------|
| Repositories / libs | `settingsProfileSync`, `tradingAccounts`, `tradingPreferencesStore`, `notificationPreferencesCache`, `affiliateDataRepository`, broker client fetch |
| RPCs | Account payout delete etc. indirect; **no** settings bootstrap RPC on web default |
| BFF | `/api/delete-account`, `/api/billing/*`, `/api/create-portal-session`, `/api/integrations/tradovate/*`, `/api/integrations/rithmic/*` |
| Direct table | `profiles` UPDATE from profile tab; `accounts` SELECT in rules |
| Feature flags | `backendV2.settings` OFF |
| Realtime | No dedicated Settings subscriptions |

**Class B:** Broker BFF, billing entitlement, delete account pipeline. **Safe web-local:** Layout extraction, appearance pass, navigation — **not** OAuth or entitlement logic changes.

---

## 22. State ownership and mutation impact

| State | Owner | Reconciliation |
|-------|-------|----------------|
| Profile fields | `UserProfileProvider` + `settingsProfileCache` | `persistSettingsProfileEverywhere` on save |
| Entitlement | `useProGate` snapshot | Refresh on subscription tab / checkout return |
| Accounts | `appDataCache` | Invalidated on broker link, account CRUD |
| Trading preferences | `tradingPreferencesStore` | Manual save; scorecard reads same store |
| Notification prefs | `notificationPreferencesCache` | Per-toggle update |
| Appearance | `webAppearance` localStorage | Event broadcast |
| Broker connections | Component local state | Reload on connect/disconnect |

**Risks:** Profile private flag duplicated UI paths; entitlement **unknown** state blocks checkout correctly; broker link invalidates caches — good.

---

## 23. Performance assessment

**Source observations (not HAR-measured):**

- Initial Settings open: profile fetch (`fetchSettingsProfileRow` unless cache hit), `useProGate` entitlement fetch, admin check.
- Tab-scoped: broker loads **all connections + accounts** when opening broker tab; trading rules triple fetch; affiliate dual refresh.
- **Not** loading all sections' data at once — favorable for Option A lazy load.
- Full-page skeleton until profile available unless cache/`sharedProfile` instant seed.

**MF-022:** No fabricated baselines.

---

## 24. Appearance and responsive assessment

**Themes:** Shell uses `tt-phase4-dark` gradient regardless of `data-tt-appearance` for most panels; **Appearance** panel is token-correct exception.

**Suspected defects (source):** Hardcoded `text-white` on labels; `bg-white/5` cards; selected nav `bg-white/15` — **light mode illegibility** per MF-008 pattern.

**Responsive:** Desktop `md:flex-row` with `md:w-64` nav + content `max-w-[1600px]`; mobile grouped list full width; forms often **full content width** (no `max-w-prose` on rules/accounts).

**Viewport matrix:** **Not RTV** at listed breakpoints in this pass — CSS structure suggests long single-column mobile scroll; desktop wide forms.

---

## 25. Classified findings

| ID | Sev | Section | Summary | Evidence | Package |
|----|-----|---------|---------|----------|---------|
| IMP-16A-001 | P2 | Architecture | Settings monolith 2444 LOC + large children | `page.tsx` wc | 16B |
| IMP-16A-002 | P1 | Appearance | Legacy glass/white text on most tabs vs V2 appearance section | `page.tsx` panels | 16B/16C |
| IMP-16A-003 | P1 | Broker OAuth | Success copy says import "future update"; result page links `/settings` not broker hash | `tradovateOAuthCallback.ts`, integrations page | 16E |
| IMP-16A-004 | P2 | Broker OAuth | Unauthenticated authorize `returnTo` `#trading-accounts` | `authorize/route.ts` L35 | 16E |
| IMP-16A-005 | P2 | Deep links | `copy-trading-*` hashes not resolved on web | `AppRoute.swift` vs `resolveSettingsTabFromHash` | 16D/16B |
| IMP-16A-006 | P1 | Rithmic | UI hidden unless dev capability flag from API | `RithmicIntegrationSettingsSection` | 16E / PD |
| IMP-16A-007 | P2 | Broker UX | Missing native V1.1 disclaimer/collapse/hierarchy | iOS `BrokerIntegrationsView` | 16E |
| IMP-16A-008 | P2 | Data | `backendV2.settings` OFF — no RPC bootstrap path | `flags.ts`, parity doc | Pass 3 |
| IMP-16A-009 | P2 | Trading rules | Nav label "Trading Analytics Preferences" vs native "Trading Rules" | SETTINGS_SECTIONS | 16F |
| IMP-16A-010 | P2 | Broker link | Link-existing modal lists all accounts — weak empty/eligibility UX | Tradovate modal L630–640 | 16E RTV |
| IMP-16A-011 | P3 | Privacy | Duplicate private profile on profile + privacy tabs | `SettingsPrivacySection` | 16C |
| IMP-16A-012 | P2 | Billing | Stripe portal affordance for free users with `stripe_customer_id` | `showStripePortal` logic | 16G RTV |
| IMP-16A-013 | P2 | IA | Vault/story embedded in settings + standalone routes | panels | 16B PO |
| IMP-16A-014 | P2 | Performance | Entitlement + profile always on Settings mount | useEffects | 16B |
| IMP-16A-015 | P1 | Affiliate nav | Sidebar `/payouts` vs trading withdrawals (IMP-13A) | 59-imp-13a | PO / 16G doc |
| IMP-16A-016 | P2 | Notifications | Flat web vs iOS nested notification routes | native SettingsRoute | 16C |
| IMP-16A-017 | P3 | Account | iOS Security route separate | native only | 16C |
| IMP-16A-018 | P1 | Performance | No HAR baseline for Settings | MF-022 | 16I RTV |
| IMP-16A-019 | P2 | Accounts | Trading account delete/archive semantics unclear on web | no delete in section | 16D RTV |
| IMP-16A-020 | P2 | Accounts | Alias `rules` → trading-accounts not trading-analytics | hash resolver | 16B doc/redirect? |

---

## 26. Three desktop layout alternatives

### Option A — Categorized Settings workspace (PO preliminary favorite)

```mermaid
flowchart LR
  subgraph shell [App shell]
    GSB[Global sidebar]
  end
  subgraph settings [Settings route]
    INAV[Internal category nav 240px]
    MAIN[Bounded main panel max-w-3xl]
  end
  GSB --> settings
  INAV --> MAIN
```

| Aspect | Detail |
|--------|--------|
| Hierarchy | Global sidebar + Settings title + internal sections mirroring `SETTINGS_SECTIONS` |
| Form width | `max-w-3xl` / `max-w-4xl` centered in main |
| Deep links | Hash drives internal selection unchanged |
| Mobile | Keep grouped home → section |
| Data loading | Lazy mount per tab (already partial) |
| Pros | Desktop density; journal app continuity; incremental extraction |
| Cons | Two nav columns; careful focus management |
| Complexity | **M** |

### Option B — Overview + detail routes

| Aspect | Detail |
|--------|--------|
| Hierarchy | `/settings` landing cards → `/settings/account`, etc. |
| Deep links | Map hashes to routes with redirects |
| Pros | Closest to iOS stack |
| Cons | Many routes; Next.js churn; breaks single-page mental model |
| Complexity | **L** |

### Option C — Single page + sticky index

| Aspect | Detail |
|--------|--------|
| Hierarchy | One scroll; sticky category index |
| Pros | Minimal routing change |
| Cons | Long page; poor broker/billing perf perception |
| Complexity | **S** but weak desktop UX |

**Recommendation:** **Option A** desktop + **native-aligned mobile grouped nav** (refine existing `MobileWebSettingsHome`). **Await PO approval.**

---

## 27. Recommended desktop and mobile direction

- **Desktop:** Option A with semantic V2 canvas (`data-tt-settings-v2` scoped CSS), bounded forms, internal nav highlighting hash.
- **Mobile:** Retain list → section push pattern; align section titles with iOS (`Trading Rules` label PO).
- **Deep links:** No breaking hash renames; add redirects only for mistakes (`rules` ambiguity — **PO decision**).

---

## 28. Proposed implementation packages and dependency order

| Package | Scope | Depends on | Parallel |
|---------|-------|------------|----------|
| **IMP-16B** | Workspace shell, nav, deep links, skeleton/appearance scaffold | IMP-01 tokens | — |
| **IMP-16C** | Account, privacy, notifications, appearance presentation | 16B | ∥ 16D after shell |
| **IMP-16D** | Trading accounts + copy trading placement | 16B | ∥ 16C |
| **IMP-16E** | Broker cards, OAuth return, link/import UX | 16B | ∥ 16G |
| **IMP-16F** | Trading rules labels, info affordances, save UX polish | 16B | After 16C nav |
| **IMP-16G** | Subscription + affiliate presentation | 16B | ∥ 16E |
| **IMP-16H** | Help, legal, destructive confirm consistency | 16B | ∥ 16C |
| **IMP-16I** | Regression matrix, RTV, appearance modes | All | Last |

**Broker setup vs linking:** Single **16E** unless PO splits OAuth chrome (16E.1) from link modal eligibility (16E.2).

### Shared-file concurrency restrictions

| File / area | Packages |
|-------------|----------|
| `app/settings/page.tsx` | All — serialize or shell-only in 16B first |
| `TradingAnalyticsPreferencesSection.tsx` | 16F only after 16B extract |
| `TradovateIntegrationSettingsSection.tsx` | 16E |
| `TradingAccountsSettingsSection.tsx` | 16D |
| `SettingsPrivacySection.tsx` | 16C |
| `lib/billingEntitlement.ts`, broker BFF | **No concurrent contract edits** |

---

## 29. Verification matrix (future IMP-16I)

| Dimension | Cases |
|-----------|--------|
| Users | Free, TraxPro, Stripe, Apple, trial, granted, promo overlap |
| Auth | Email, Google, Apple **RTV** |
| Tabs | All hash tabs + aliases + OAuth return |
| Profile | Save, avatar, username limit, sync to Profile page |
| Privacy | Private, DM audience, block/unblock |
| Accounts | Create, edit, hide, limits, copy groups, backtest isolation **RTV** |
| Broker | Tradovate connect, refresh, link/create, import nav, disconnect; Rithmic test gate |
| Rules | Save, discard, unsaved nav, scorecard link |
| Billing | Apple copy only; Stripe portal; checkout block when Pro |
| Affiliate | Apply, connect, copy link |
| Appearance | Light, dark, OG — all tabs |
| Layout | Desktop sidebar expanded/collapsed; mobile; viewports 360–2560 **RTV** |
| Destructive | Delete confirm UI only in staging fixtures |

**No real purchases, broker live connect, or account deletion in CI without disposable users.

---

## 30. Protected dependency blockers

- `/api/integrations/tradovate/*`, rithmic BFF contracts (**Class B**).
- `deleteUserAdmin` / `/api/delete-account` (**Class A**).
- `useProGate` / entitlement resolution (**Class B** — no Stripe/Apple contract edits).
- Trading preference SQL semantics / scorecard compliance (**protected analytics defs**).
- Account slot limits and copy-trading isolation (**product rules**).
- **MF-016** staging isolation may block flag RTV.

---

## 31. Decisions requiring product owner approval

1. Layout **Option A / B / C** (default **A**).  
2. **Copy trading** — separate hash/nav vs embedded under trading accounts.  
3. **`rules` hash alias** — redirect to `#trading-analytics` vs keep legacy `#trading-accounts`.  
4. OAuth success — auto-navigate to `#broker-integrations` + updated copy.  
5. **Rithmic** production scope on web.  
6. Trading account **delete** parity scope.  
7. Settings **Vault/Story** — settings-only vs emphasize global `/vault`.  
8. IMP-13A **Payouts** sidebar fix timing vs Settings release.  
9. `backendV2.settings` flag cutover timing (Pass 3).  
10. Profile private toggle duplication — single location?

---

## 32. Method and limitations

- **Verified:** File paths, line counts, hash tables, BFF surface, billing gating source, iOS `SettingsHomeModel` / `SettingsRoute`, broker view structure.  
- **RTV required:** Light mode contrast screenshots, broker link eligibility, account delete semantics, notification parity depth, performance HAR, Apple Sign-In password flows.  
- **Not performed:** Live OAuth, imports, checkout, portal, delete account, broker disconnect, authenticated multi-user testing.  
- **Not modified:** Application code, schemas, RLS, production data, Psychology Coach build blocker.

---

**Stop here for product owner approval** before IMP-16B or any Settings Web V2 implementation.

*End of IMP-16A*