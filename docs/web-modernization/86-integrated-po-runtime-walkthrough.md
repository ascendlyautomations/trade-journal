# Integrated Product Owner Runtime Walkthrough

**Package:** CLOSURE-01 · **Companion:** [74-product-owner-manual-testing-checklist](./74-product-owner-manual-testing-checklist.md)  
**Date:** 2025-12-02  
**Prerequisite:** WP-000 staging isolation verified before **any** authenticated mutation.

---

## How to use this document

One integrated pass organized by **user workflows**, covering all Pass 1 surfaces including IMP-03C/18A/18B. Appearance checks (Light / Dark / TradeTraxs OG; mobile / tablet / desktop; collapsed sidebar) are folded into each section — **do not** claim visual approval from CSS inspection alone.

| Tag | Meaning |
|-----|---------|
| **RO** | Read-only — safe on staging with test user |
| **SM** | Staging-only mutation — requires WP-000 + explicit authorization |
| **EXT** | External integration (Stripe, broker, LiveKit, OBS) |
| **iOS** | Native device comparison |

---

## 1. Authentication & onboarding — RO/SM

- Sign up / login / password flows — **SM** on staging test users only  
- Onboarding modals, demo explore write blocks — **RO** then **SM**  
- **Appearances:** all three themes on login shell

## 2. Dashboard & account selection — RO + SM

- Bootstrap load, account switcher, locked account — **RO**  
- Quick trade / toolbar — **SM**  
- Financial tiles vs payouts/expenses — **RO** after mutations  
- **MF-001:** note day-bucket numbers vs iOS — **iOS**

## 3. Trade creation, viewing, editing — SM

- Add/edit trade modals (IMP-03D) — **SM**  
- **Trade detail** (`/trade/[id]`) owner desktop/mobile — **RO/SM**  
  - Edit, delete, share, vault, AI analyst, screenshots, psychology  
  - **FIND-03A-010:** comparison section is placeholder — expect gap  
  - **FIND-03A-013:** copy private link — confirm visibility unchanged  
- Visitor trade detail — **RO** with second user

## 4. Trades list & calendar — RO

- List filters, journal cards — **RO**  
- Calendar year/month — **RO**  
- Confirm trade detail links from list — **RO**

## 5. Psychology & analytics — RO

- Psychology analytics + coach pages  
- Scorecard & rules  
- Dashboard analytics layout (IMP-02I/J)

## 6. Prop Firm accounts — RO + SM

- Prop firm analytics workspace  
- Account modes (eval/live) — payout classification **D** scenario

## 7. Trading Payouts & Expense Tracker — RO + SM **(closure focus)**

### Trading Payouts `/withdrawals` — IMP-18A

- Summary cards, account filter, equity curve, calendar — **RO**  
- Record payout, edit/delete detail `/withdrawals/[itemId]` — **SM**  
- Link to Expense Tracker — **RO**  
- Affiliate link must go to `/payouts` not withdrawals — **RO**

### Expense Tracker `/prop-firm-expenses` — IMP-18B

- Free account: gate, sample preview, upgrade CTA — **RO**  
- Pro account: full history, filters, tax year, recurrence — **RO/SM**  
- CSV export (real vs sample) — **RO** — see [83](./83-entitlement-sample-preview-assessment.md)  
- Payout history bridge consistency with withdrawals — **RO**

## 8. AI Analyst — SM

- Analyze from trade detail — **SM**  
- Pro entitlement — **EXT** billing

## 9. Feed, Stories, Clips — RO + SM

- Feed filters, engagement — **SM** limited  
- Stories carousel / creation — **SM**  
- Confirm journal trade cards unchanged by 03C — **RO**

## 10. Profile & social — RO + SM

- Tabs, galleries, stats — **RO**  
- Public trade presentation **≠** journal `/trade/[id]` — **RO**

## 11. Direct Messages — SM

- Thread, send trade picker, reactions — **SM**

## 12. Trade Rooms, voice, broadcast — EXT

- Voice, livestream, OBS — **EXT** + staging creds

## 13. Vault — SM

- From trade detail vault actions — **SM**

## 14. Achievements & progression — RO

- After payout mutation — achievement sync — **SM**

## 15. Settings & broker integrations — SM/EXT

- Full settings nav regression (`test:settings-nav` already green)  
- Broker OAuth — **EXT**

## 16. Notifications & Activity — RO

- Unread badge, mark read — **SM**

## 17. Subscription & entitlement — EXT

- TraxsPro trial, active, expired, cancel-at-period-end  
- Expense tracker gate transitions — **RO** priority

## 18. Navigation & shell — RO

- Sidebar labels: Trading Payouts, Expense Tracker, Trades active on `/trade/…`  
- Mobile hamburger + tab bar deep links  
- Desktop shell titles  
- Collapsed vs expanded sidebar overflow

---

## Suggested session order (efficiency)

1. **RO** navigation + appearances sweep (30–45 min)  
2. **SM** journal core: trade → payouts → expenses → dashboard reconcile (45 min)  
3. **RO** social + profile parity check (30 min)  
4. **SM/EXT** integrations as staging creds allow  
5. **iOS** spot-check MF-001 scenarios from [84](./84-consolidated-financial-correctness-inventory.md)

---

## Fixtures & prerequisites

| Need | Notes |
|------|-------|
| Staging Supabase project | WP-000 mapping documented |
| Test users: owner, visitor, free, pro, expired | Stripe test clocks if simulating expiry |
| Multi-account trader | Payout + expense filters |
| Prop eval + live accounts | Classification RTV |
| Private vs public trades | FIND-03A-013 |

**Do not run authenticated mutations until WP-000 sign-off.**