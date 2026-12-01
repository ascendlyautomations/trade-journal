# Audit 07 — Native iOS Regression Checklist

**Date:** 2025-11-30  
**Use:** Risk-based verification after web deployments touching shared dependencies.

**Legend:**  
- **·** Web-only change — skip iOS  
- **S** Smoke (15–30 min manual)  
- **F** Full feature regression  
- **C** Contract test / API diff  
- **X** Cross-device RTV

---

## 1. Always smoke after Class B change

| Area | Tests |
|------|-------|
| Authentication | Email + Apple sign-in; session restore; sign-out |
| Session bootstrap | Home tab badges, admin flag (if applicable) |
| Dashboard | Metrics load; account switch |
| Feed | Page 1 loads; story bar |
| Messages | Inbox; open thread; send message |
| Trade Rooms | Enter room; voice token |
| Tradovate | Connections list; account refresh (staging account) |
| Subscriptions | StoreKit entitlements display; restore |
| Push | Register token (device build) |

---

## 2. By implementation bundle (Audits 03–06)

### Data / flags (SR-B*, Audit 03 analytics)

| Bundle | iOS depth | Checklist |
|--------|-----------|-----------|
| Analytics V3 + dashboard flag | **F** | Dashboard numbers vs web staging; account charts; TraxPro gate |
| Calendar V2 | **F** | Month grid; day detail; NY session split |
| Trades list V2 RPC (web) | **C** | iOS trades list unchanged; spot-check row shape |
| Session bootstrap ON (web) | **S** | Navbar badges unchanged on iOS |
| messageThreads (web) | **S** | iOS DM unchanged |
| propFirm bootstrap | **S** | Prop firm tab |

### State (SR-B2, B4, B6)

| Bundle | iOS depth | Checklist |
|--------|-----------|-----------|
| Journal invalidation | **X** | Add trade iOS → web dashboard **M** |
| Feed engagement store (web) | **·** | — |
| Messaging patches (web) | **S** | Unread badge after read on iOS |

### UI (UX-B*)

| Bundle | iOS depth | Checklist |
|--------|-----------|-----------|
| Tokens, CSS, shell | **·** | — |
| Dashboard layout | **·** | — |
| Community UI | **S** | Room join if shared room list BFF touched |

---

## 3. Domain checklists

### Journal

- [ ] Create manual trade  
- [ ] Edit trade  
- [ ] Delete trade  
- [ ] Broker import (Tradovate)  
- [ ] Copy trading group assign  
- [ ] Trading rules save → scorecard  
- [ ] Payout / expense (prop firm)  
- [ ] Free plan account slot picker (BFF)  

### Social

- [ ] Feed scroll + like  
- [ ] Story view + reply  
- [ ] Clip with linked trade  
- [ ] Profile public vs private  
- [ ] Follow / request / block  
- [ ] Comment on post  

### Messaging & rooms

- [ ] DM send + attachment  
- [ ] Group rename  
- [ ] Room message + reaction  
- [ ] Broadcast start/stop (staging)  
- [ ] OBS credentials flow (staging)  
- [ ] Moderator mute / ban  

### Billing & entitlements

- [ ] StoreKit purchase / restore  
- [ ] `/api/apple/subscription/sync` path  
- [ ] TraxPro-gated analytics (server)  
- [ ] AI analyst turn (BFF)  

### Privacy / moderation

- [ ] Blocked user content hidden  
- [ ] Private profile discovery  
- [ ] Trade card on public profile (no account number)  
- [ ] Content report submit  

### Integrations

- [ ] Tradovate OAuth + link + sync  
- [ ] Rithmic connect (test env only on iOS **S**)  
- [ ] Disconnect broker  

---

## 4. Cross-platform scenarios (**X**)

| # | Procedure |
|---|-----------|
| X1 | iOS adds trade → web dashboard (auth session) |
| X2 | Web deletes trade with linked reel → iOS feed |
| X3 | iOS sends DM → web inbox |
| X4 | Web marks read → iOS badge |
| X5 | iOS starts broadcast → web room viewer |
| X6 | Stripe web upgrade → iOS `is_pro` |
| X7 | Privacy toggle private → web public profile |

---

## 5. When **not** to run iOS regression

- Class D-only PR (CSS, `MobileWeb*`, docs) with **zero** Class C/B files in diff.  
- Automated confirmation: proposed CI path guard passes.

---

## 6. Evidence to capture

- iOS build number / commit  
- Staging vs prod backend URL  
- Test user IDs (no PII in tickets)  
- Pass/fail per section above  