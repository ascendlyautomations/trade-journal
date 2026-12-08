# Local staging development (web + native iOS)

**Branch:** `staging` · **Directory:** `/Users/TradeTraxs/Developer/trade-journal`

## Web (localhost + staging Supabase)

1. Root `.env.local` must use staging `NEXT_PUBLIC_SUPABASE_*` and:
   - `TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1`
   - `NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF=vasclfbyzwlhngbiwiaq`
   - `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS=disabled`

2. Start the API for **iPhone + browser**:

```bash
cd /Users/TradeTraxs/Developer/trade-journal
npm run dev:lan
```

`dev:lan` binds `0.0.0.0:3000` (LAN only; not public internet). Use `npm run dev` for browser-only on the Mac.

## Native iOS (physical iPhone)

| Lane | Plist | Supabase | BFF |
|------|--------|----------|-----|
| **Debug** | `Secrets.development.plist` (generated) | Staging | `http://<Mac-LAN-IP>:3000` |
| **Release archive** | `Secrets.production.plist` | Production | `https://www.tradetraxs.com` |

Setup once (migrates legacy `Secrets.plist` → `Secrets.production.plist` when production ref detected):

```bash
chmod +x native-ios/TradeTraxs/Scripts/*.sh
./native-ios/TradeTraxs/Scripts/sync-development-secrets.sh
```

When your Mac’s LAN IP changes:

```bash
./native-ios/TradeTraxs/Scripts/update-development-lan.sh 192.168.x.x
```

Then rebuild **Debug** in Xcode (scheme **TradeTraxs**). Release archives use `Secrets.production.plist` only.

**Session isolation:** After switching Supabase project or lane, delete the app from the device or sign out so Keychain session data does not mix production and staging.

## Production archive (future)

1. Ensure `native-ios/TradeTraxs/TradeTraxs/Config/Secrets.production.plist` exists (production URL + anon key; optional omit `API_BASE_URL` for www default).
2. Xcode → **Product → Archive** (Release). `ClientEnvironmentPolicy` fails closed if staging credentials are detected.
3. Do not place `Secrets.development.plist` or LAN URLs in Release builds.

## Disabled external integrations (web)

With `TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS=disabled`, guarded routes return **503** `staging_integration_disabled`. See `lib/env/stagingIntegrationEnv.ts` and `lib/env/guardStagingRoute.ts`.

**Unavailable until dedicated sandbox keys are configured** (non-exhaustive):

- Stripe checkout, customer portal, webhooks, affiliate Connect provisioning  
- LiveKit tokens, voice, broadcast, OBS-related BFF  
- OpenAI / trade screenshot extract / psychology coach paid API paths  
- Apple App Store Server API sync routes (guarded)  
- Tradovate / Rithmic OAuth and live broker connectivity  
- Resend / admin email, APNS push delivery, cron side-effect routes  
- Sentry DSN (stripped when neutralized)

Supabase Auth, database RPCs, storage, and realtime on **staging** remain available. BFF routes that only proxy staging Supabase without external paid APIs continue to work.