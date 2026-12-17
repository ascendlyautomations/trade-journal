# iOS Backward Compatibility Matrix (App Store 1.1)

**Client contract:** `native-ios/TradeTraxs` on **`origin/main` @ `8a680853`** (Marketing version **1.1**)  
**Candidate backend/web:** `release/finalization-rc1` + documented production/staging schema  
**Legend:** PASS | BLOCKER | CONDITIONAL | RTV | DEFER

---

## Reference: shipped iOS Backend V2 surface

`BackendV2FeatureFlags.productionShippedFlags` (identical on `main` and RC1):

`session`, `dashboard`, `feed`, `feedRotatingRank`, `profileInsights`, `messages`, `messageThreads`, `rooms`, `profile`, `propFirm`, `activity`, `explore`, `leaderboard`, `calendar`, `tradesList`, `profileTradesSummaryV2`, `gettingStarted`, `dashboardAnalyticsV3`, `dashboardAnalyticsGRDB`, `calendarAnalyticsV2`, `calendarAnalyticsGRDB`, `analyticsRevisionRepair`, `viewerSyncState`.

RPC catalog: `native-ios/.../BackendV2Versioning.swift` (no diff vs `main`).

---

## Dependency matrix

| Area | iOS dependency (1.1) | Release A prod impact | Release B / RC1-only impact | Verdict | App Store update required? |
|------|------------------------|------------------------|-------------------------------|---------|----------------------------|
| **Auth / session** | Supabase Auth JWT | Phase 1 profile INSERT guards | — | **PASS** | No |
| **Profiles** | SELECT/UPDATE own row | Tighter INSERT; protected fields | — | **PASS** | No |
| **Session bootstrap** | `rpc_v1_session_bootstrap` | EXECUTE sweep risk (Phase 1) | — | **CONDITIONAL** | No — **RTV** post-migration on device |
| **Dashboard bootstrap** | `rpc_v1_dashboard_bootstrap` | Same | — | **CONDITIONAL** | No — RTV |
| **Dashboard Analytics V3** | V3 bootstrap + charts RPCs | Must retain EXECUTE | — | **CONDITIONAL** | No |
| **Calendar V2** | `rpc_v1_analytics_*` + day trades | Must retain EXECUTE | Civil vs legacy day (product) | **CONDITIONAL** | No |
| **Trades / journal list** | `trades_list_bootstrap_v2`, summary RPCs | EXECUTE | — | **CONDITIONAL** | No |
| **Feed** | `rpc_v1_feed_bootstrap` / v2 rank | 4A messaging unrelated | — | **PASS** | No |
| **Messaging bootstrap** | `rpc_v2_messaging_bootstrap` | 4A participant guards | Stricter empty thread for non-member | **CONDITIONAL** | No (intended security) |
| **Conversation thread** | `rpc_v1_conversation_thread_bootstrap` | 4A row visibility | — | **CONDITIONAL** | No |
| **Rooms** | `rpc_v1_room_bootstrap`, realtime | 4A membership | P4-11 slug SELECT denied | **PASS** — uses invite RPC | No |
| **Room invite** | `rpc_v1_trade_room_invite_lookup` | P4-11 policy | — | **PASS** / staging tested | No |
| **Activity** | `rpc_v1_activity_bootstrap` | — | — | **PASS** | No |
| **Explore / leaderboard** | respective bootstraps | — | — | **RTV** | No |
| **Prop firm** | `rpc_v1_prop_firm_bootstrap` | Broker phase 3 indirect | — | **CONDITIONAL** | No |
| **Profile tabs** | profile `rpc_v1_profile_*` | Phase 1 | — | **CONDITIONAL** | No |
| **DM images** | Storage `screenshots` public upload + URL | B0 removes `using(true)` legacy; folder policies remain | B1 private buckets + sign BFF | **CONDITIONAL** | **Yes** only if prod forces private-only uploads |
| **DM voice** | Storage `message-audio` public | B0 scoped SELECT | B3 private bucket (future) | **CONDITIONAL** | **Yes** if B3 applied without dual-stack |
| **Private media columns** | Not read on 1.1 | — | B1 projection on thread RPC | **PASS** — ignored by old client | No |
| **Private media sign** | Not called | — | Web BFF only initially | **DEFER** | No until iOS ships sign path |
| **Realtime typing** | Legacy/public channels possible | — | P4-17 private topics + RLS | **CONDITIONAL** | No until iOS enables private typing flag |
| **Billing entitlement** | `GET /api/billing/entitlement` | — | Web parity | **PASS** | No |
| **Apple IAP sync** | `POST /api/apple/subscription/sync` | — | — | **PASS** | No |
| **Creator redeem** | `POST /api/creator/redeem` only | Revokes direct `redeem_creator_access_code` RPC | — | **PASS** | No |
| **Broker Tradovate** | BFF `/api/integrations/tradovate/*` | Phase 3 table revoke | Rate limits on web | **PASS** | No |
| **Broker tables direct** | Not used | REVOKE SELECT | — | **PASS** | No |
| **Admin** | Not in store app | Restricted RPCs | — | **PASS** | No |
| **LiveKit** | HTTP `/api/livekit/*` | Out of SQL scope | — | **PASS** | No |
| **Trading preferences** | Direct upsert | Free-tier trigger when enforcement ON | — | **CONDITIONAL** | No — may reject premium fields on Free |

---

## RC1 native **source** changes vs store binary paths

| File | Change | Compatibility |
|------|--------|---------------|
| `DefaultExploreRepository.swift` | +22 lines | **RTV** — likely staging URL / flag handling |
| `DefaultMessageRepository.swift` | ±4 lines | **RTV** |
| `ExploreModels.swift` | +1 field | **RTV** |

No changes to `BackendV2Versioning.swift`, `BackendV2FeatureFlags.swift`, or billing clients on RC1 vs `main`.

**Conclusion:** Merging RC1 **does not** by itself require a new App Store build for existing users. **Backend** Release B activation without dual-stack media **does** require either flags OFF or a new iOS build (see handoff doc).

---

## Shipped iOS vs latest development (RC1)

| Topic | Verdict |
|-------|---------|
| Restart iOS modernization | **DEFER** — not needed for this release |
| Store binary tested against RC1 web | **RTV** |
| Store binary tested against Release B prod | **BLOCKER** until dual-stack ship plan |

---

## Required staging validation (iOS physical device)

1. Dashboard V3 all-time KPIs after Phase 1 EXECUTE on prod-like DB.  
2. DM send/receive image + voice (public path).  
3. Private room join via invite link.  
4. Tradovate connect + sync (BFF).  
5. Creator redeem + entitlement refresh.  
6. Optional after P4-17: typing with `NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME` on **TestFlight** build only.

---

## Read-only production verification request (operator)

If metadata drift is suspected:

```sql
-- Example pack (read-only); run in production SQL editor as reader
select version, name from supabase_migrations.schema_migrations
  where name like '%p4_11%' or version like '20261217%' or version like '20261216%'
  order by version;
select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages';
select exists (select 1 from information_schema.tables where table_name = 'private_media_objects');
```

Do not execute without explicit approval.