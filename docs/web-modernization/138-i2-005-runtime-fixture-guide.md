# 138 — I2-005 Runtime Acceptance Fixture Guide (handoff)

**Prepared by:** I2-004  
**Use when:** `wp000f` manifest exists on staging after approved seed + I2-003 corrections applied.

---

## Credentials

- **File:** `supabase/staging/fixtures/.credentials.local.json` (local only; not in git)
- **Emails:** `wp000e-<role>@example.com` for each role below
- **Passwords:** Rotated on last `staging:wp000e-seed`; obtain from secure local copy

---

## Fixture identities and roles

| Role | Purpose |
|------|---------|
| `primary_pro` | Journal anchors (87 / 6769.73), room owner, main social author |
| `secondary_pro` | Room moderator (public), journal expansion, blocks `free_trader` |
| `free_trader` | Room member, banned in public room, group chat participant |
| `trial_trader` | Pending join on public room |
| `expired_trader` | Removed member (public room) |
| `private_trader` | Private profile; non-participant on isolated group conv |
| `onboarding_empty` | Zero trades |
| `showcase_guest` | Guest/session showcase target |

---

## Routes and flags

| Feature | Route | Suggested flags |
|---------|-------|-----------------|
| Dashboard / analytics | `/dashboard` | `backendV2.dashboard` |
| Trades | `/trades` | `backendV2.trades` |
| Profile | `/profile/[username]` | `backendV2.profile` |
| Feed | `/feed` | `backendV2.feed` |
| Messages | `/messages` | `backendV2.messaging` |
| Trade rooms | `/community` | `backendV2.rooms` |
| Activity | `/activity` | `backendV2.activity` |
| Prop firm | `/prop-firm` | `backendV2.propFirm` |

Usernames: `wp000e_primary_pro`, `wp000e_secondary_pro`, etc.

---

## Known record identifiers (wp000f — deterministic)

After seed, confirm in `supabase/staging/fixtures/wp000f/manifest.json`:

- **Private room message (P1-ROOM-001):** `fixtures.rooms.authorization.private_room_anchor_message_id`
- **Private room:** `fixtures.rooms.private_room_id`
- **Public room:** `fixtures.rooms.public_room_id`
- **Extended DM:** `fixtures.messaging.dm_conversation_id`
- **Group (3 users):** `fixtures.messaging.group_conversation_id`
- **Block:** secondary → free (`scenario-matrix.json`)

---

## Expected financial results

| Dataset | Expectation |
|---------|-------------|
| Primary (`wp000e:v1`) | **87** trades, total P&L **6769.73**, MF1-01 P&L **250.50** |
| Secondary (`wp000f:v1`) | **12** trades, net P&L **693.00** |
| Primary prop expenses | **3** rows (unchanged) |

---

## Expected authorization outcomes

| Test | Pass criterion |
|------|----------------|
| `staging:wp000e-verify` | `ok: true` |
| `staging:i2-004-verify` | `ok: true` after expand |
| `verify:c2-room-message-row` | No leak for private anchor when **secondary_pro** |
| Free → primary private trades | RLS deny |
| `free_trader` → isolated group conv | No messages visible |
| I2-003 `trades_public_read` | Primary profile bootstrap succeeds |

---

## Realtime scenarios (post I2-003 A03)

1. Sign in `primary_pro` on device A — open extended DM.  
2. Same user on device B — mark read / send message.  
3. Expect unread badge reconciliation on A (conversation_member_preferences on `supabase_realtime`).

---

## Pagination scenarios

- **DM:** 24 messages in wp000f extended conversation — thread bootstrap + older page.  
- **Rooms:** 12+ messages per public channel — room bootstrap `p_message_limit`.  
- **Trades:** Primary list still multi-page via existing 87-trade anchor.

---

## Mocked external integrations

- Reel/video URLs: `https://example.invalid/wp000f:v1/...`  
- AI coach assistant text: `[wp000f:v1] deterministic mock response`  
- No LiveKit sessions, OBS, Stripe, Apple, broker OAuth

---

## Verification commands (checklist)

```bash
TRADETRAXS_ENV=staging npm run staging:wp000e-verify
TRADETRAXS_ENV=staging npm run staging:i2-003-verify
TRADETRAXS_ENV=staging npm run staging:i2-004-verify
TRADETRAXS_ENV=staging npm run verify:c2-staging-auth
TRADETRAXS_ENV=staging npm run verify:c2-room-message-row
```

---

## Unsupported / remaining gaps

Feed rotating-rank impressions, full stories lifecycle, vault signed media, broker CSV import E2E, backtesting persistence, trading rules table — require forward migrations + additional fixture tranche or manual PO scope.