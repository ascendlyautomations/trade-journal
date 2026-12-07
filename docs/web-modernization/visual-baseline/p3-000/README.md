# P3-000 visual baseline

**Captured:** 2026-12-07 (UTC)  
**Fixture:** wp000e `primary_pro`  
**Server:** `http://127.0.0.1:3010` (production build, Phase 3 Backend V2 flags)  
**Manifest:** [`manifest.json`](./manifest.json) (57 automated + 1 manual backtest frame)

## Naming convention

`{route}__{viewport}__{appearance}__[sidebar].png`

| Token | Values |
|-------|--------|
| viewport | `desktop-1440`, `desktop-1920`, `tablet-1024`, `mobile-390`, `mobile-360` |
| appearance | `light`, `dark`, `og` |
| sidebar | `expanded`, `collapsed` (desktop/tablet only) |

## Regenerate

```bash
# root .env.local + supabase/staging/.env.local; merge phase3-backend-v2-flags.env.example
TRADETRAXS_ENV=staging npm run build
HOSTNAME=127.0.0.1 PORT=3010 npm run start
npm run staging:p3-000-baseline
```

Backtest Lab may require a relaxed capture (pro gate / slow hydrate) — see report **144** §4.