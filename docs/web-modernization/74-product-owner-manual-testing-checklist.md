# Product Owner Manual Testing Checklist

**Environment:** Staging or local with **non-production** test accounts after WP-000 sign-off.  
**Appearances:** Repeat critical paths in **Dark, Light, TradeTraxs OG** where marked (3A).

## Accounts & fixtures

| Role | Needs |
|------|--------|
| Free user | No TraxPro |
| TraxPro user | Analyst, backtest, prop firm |
| Second social user | Follow/DM/feed interaction |
| Room member | Trade Room + optional broadcast permission |
| Admin (optional) | Admin routes only — destructive actions **skip** unless authorized |

## Workflows

### W1 — Auth & onboarding

- [ ] Sign in; session persists refresh  
- [ ] Onboarding / choose-plan redirects correct  
- [ ] Sign out clears badges (no stale data on re-login)

### W2 — Journal core

- [ ] Select trading account (sidebar + trades)  
- [ ] Add trade (quick + full form); edit; delete  
- [ ] Dashboard KPIs vs trades list same day (note discrepancies — MF-001)  
- [ ] Calendar month/day matches trades  
- [ ] **Open `/trade/[id]`** — owner actions vs native (IMP-03C gap)  
- [ ] Import CSV — **blocked if BUILD-01 not fixed**

### W3 — Social publish

- [ ] Publish trade to feed  
- [ ] Second user: like, comment  
- [ ] Open clip/reel from feed  
- [ ] Story create → view on feed strip (10s vs 7s note)

### W4 — Profile & graph

- [ ] Own profile tabs: trades, clips, posts, stats, calendar  
- [ ] Visitor profile: follow / request  
- [ ] Pin achievement/post (persistence across refresh)

### W5 — Messages & rooms

- [ ] DM thread; send trade card  
- [ ] Open Trade Room; channel messages  
- [ ] Voice (if permitted) — short join/leave  
- [ ] Authorized livestream view (no stop/start production broadcast)

### W6 — Activity

- [ ] Bell badge matches `/notifications` unread  
- [ ] Mark read / clear; cross-tab badge  
- [ ] Notification navigates to feed comment (highlight may fail — known)

### W7 — Settings & billing

- [ ] Appearance change persists  
- [ ] Trading accounts, rules save  
- [ ] Broker integrations visible (no prod connect without approval)  
- [ ] Membership / affiliate sections readable

### W8 — Tools

- [ ] Vault save from feed  
- [ ] Explore search  
- [ ] Leaderboard filters  
- [ ] Withdrawals page (legacy UI expectation)

### W9 — Responsive

- [ ] 390px: tab bar, feed, messages  
- [ ] 1280px: sidebar collapsed + expanded  
- [ ] No horizontal scroll on trades table

### W10 — Cross-surface

- [ ] Browser back from trade detail → list state  
- [ ] Deep link `/story/[id]`  
- [ ] Settings hash `#broker-integrations`

**Record:** Screenshot + route + appearance + account for each failure; file in MA-AUDIT register.