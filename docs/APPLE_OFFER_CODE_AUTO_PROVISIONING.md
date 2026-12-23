# Apple offer code auto-provisioning (investigation)

**Status:** Not implemented. Affiliate approval still creates **Stripe** promo only.

See `lib/appleOfferCodeProvisioning.ts` for the structured assessment returned to callers.

## Summary

TradeTraxs can **download** redemption counts via `salesReports` (`SUBSCRIPTION_OFFER_CODE_REDEMPTION`). **Creating** matching custom codes in App Store Connect is a separate ASC API surface (subscription offers / offer codes) and is blocked until:

1. Product/legal approves discount terms for affiliate custom codes on all TraxPro intervals.
2. We store ASC subscription IDs and offer reference IDs in the database.
3. Production enablement is explicitly requested (`APPLE_OFFER_CODE_AUTO_PROVISION_ENABLED`).

## Recommended manual process (until automated)

When approving affiliate code `EXAMPLE`:

1. In App Store Connect, create a **custom offer code** `EXAMPLE` on the approved TraxPro subscription(s).
2. Use the same string as `affiliates.code` (our sync matches on that column).
3. iOS native redeem sheet continues to accept codes Apple has provisioned — no app changes.

## API direction (future)

App Store Connect API resources (exact paths depend on ASC API version):

- List subscriptions for the app
- Create subscription offer
- Create custom offer code with `customCode` = affiliate code

Errors to handle: duplicate code, invalid charset/length, sandbox vs production separation.

**No production or live offer creation** without explicit approval.