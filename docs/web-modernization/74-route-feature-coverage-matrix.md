# Route & Feature Coverage Matrix

**Audit:** MASTER-AUDIT-01 · **Source:** `app/**/page.tsx` (120 routes) + `lib/desktopAppNavConfig.ts`

**Pass 1 status key:** V2 = `data-tt-*-v2` or documented V2 canvas · Legacy = no V2 scope · Partial · Public · Admin · OOS = explicit out of Pass 1 scope

## Authenticated application (sidebar or tab entry)

| Route | Purpose | Auth | V2 package | Pass 1 | Issues |
|-------|---------|------|------------|--------|--------|
| `/dashboard` | Journal home, getting started | ✓ | IMP-02 | V2 | Analytics client-derived (MF-001) |
| `/trades` | Trade list | ✓ | IMP-03B | V2 | fullHistory (MF-002) |
| `/trade/[id]` | Trade detail journal + visitor | ✓ | **IMP-03C** | **V2** | FIND-03A-010 comparison; FIND-03A-013 copy-link |
| `/calendar` | Trading calendar | ✓ | IMP-03E | V2 | Client totals when flag OFF |
| `/scorecard` | Scorecard & rules | ✓ | IMP-04 | V2 | Rules save RTV |
| `/feed` | Social feed | ✓ | IMP-15 | V2 | Ranking OFF; comment deep link |
| `/profile`, `/profile/[id]` | Profiles | ✓ | IMP-14 | V2 | Pin architecture P3 |
| `/explore` | Discovery | ✓ | IMP-08A | V2 | Live list freshness |
| `/leaderboard` | Rankings | ✓ | IMP-08B | V2 | Curve mode gap P1-LB-001 |
| `/messages`, `/messages/[id]` | DMs | ✓ | IMP-06A | V2 | Unread sync MF-015 |
| `/community`, `/room/[id]` | Trade Rooms | ✓ | IMP-10 | Partial V2 | Monolith page; mobile split |
| `/vault` | Saved content | ✓ | IMP-11A | V2 | Hydration P3 |
| `/analyst` | AI Analyst | ✓ Pro | IMP-12A | V2 | No persistent history MF-027 |
| `/psychology/analytics` | Psychology metrics | ✓ | IMP-05A | V2 | — |
| `/psychology/coach` | AI coach chat | ✓ Pro | IMP-05B | Partial | TS error in chat |
| `/backtest` | Backtesting lab | ✓ Pro | IMP-12B | V2 | Chart depth vs native |
| `/analytics/propfirm` | Prop firm portfolio | ✓ Pro | IMP-07A | V2 | Hydration fix 07A.1 |
| `/withdrawals`, `/withdrawals/[itemId]` | Trading payouts | ✓ | **IMP-18A** | **V2** | Sidebar **Trading Payouts**; affiliate stays `/payouts` |
| `/prop-firm-expenses` | Expense tracker | ✓ Pro gate | **IMP-18B** | **V2** | TraxsPro gate + sample preview — [83](./83-entitlement-sample-preview-assessment.md) |
| `/achievements` | Achievements hub | ✓ | IMP-12C | V2 | Overflow actions P2 |
| `/streaks` | Streaks | ✓ | IMP-12D | V2 | Semantics MF-029 |
| `/import` | CSV/broker import | ✓ | IMP-12E | V2 | **Build blocker** |
| `/settings` (+ `#` hashes) | Account settings | ✓ | IMP-16 | V2 | Portaled modals P2 |
| `/notifications` | Activity | ✓ | IMP-17 | V2 | RTV; WIP uncommitted |
| `/create/post` etc. | Create flows | ✓ | IMP-09A | V2 | Via global create |
| `/create/story` | Story authoring | ✓ | IMP-15H | V2 | Draft parity P3 |
| `/search` | Global search | ✓ | — | Partial | Linked from shell |
| `/affiliate/dashboard` | Affiliate | ✓ | IMP-16G | Partial | Also `/payouts` affiliate |
| `/check-in-history` | Psychology check-ins | ✓ | IMP-05 | Partial | — |
| `/whats-new` | Release notes | ✓ | — | Legacy | Low priority |
| `/app` | App launcher? | ✓ | — | Legacy | Orphan risk |
| `/chat` | Legacy chat | ✓ | — | Legacy | WP-110 low priority |

## Creation & onboarding

| Route | Pass 1 | Notes |
|-------|--------|-------|
| `/onboarding` | Legacy | Pre-shell |
| `/choose-plan`, `/finish-trial` | Legacy | Billing funnel |
| Getting Started | **Component** | Dashboard + mobile nav, not route V2 |

## Admin (client-gated)

| Route | Pass 1 | Notes |
|-------|--------|-------|
| `/admin/*` | OOS / Legacy | MF-017; many sub-routes |

## Public & shared

| Route | Pass 1 | Notes |
|-------|--------|-------|
| `/(marketing)/`, `/pricing`, `/about`, … | OOS | Marketing redesign separate |
| `/login`, `/reset-password`, `/auth/native-callback` | Legacy | Functional |
| `/trade/[id]`, `/post/[id]`, `/reel/[id]`, `/story/[id]` | Mixed | Shared surfaces; trade detail legacy |
| `/download` | Legacy | — |
| Legal routes | Legacy | Linked from settings IMP-16H |

## Demo / dev

| Route | Notes |
|-------|-------|
| `/demo/*` | Showcase |
| `/dev/web-v2-design-system` | Token preview |

## Navigation consistency checks

| Check | Status |
|-------|--------|
| Sidebar “Payouts” → `/withdrawals` | ✓ Fixed MF-031 |
| Affiliate payouts vs trading payouts | Distinct routes — PO must not confuse labels |
| Own profile nav | `navKind: own-profile` ✓ |
| Activity vs messages unread | IMP-17D in progress |
| Feed match prefixes include `/post/`, `/reel/`, `/story/` | ✓ |

## Orphan / legacy destinations

- `/chat` — still routable; not in sidebar  
- `/community` vs `/room/[id]` — dual entry to rooms (intentional)  
- `/payouts` (affiliate) vs `/withdrawals` (journal payouts) — naming collision risk in copy only