/**
 * Investigation: automatic Apple custom offer codes when an affiliate is approved.
 *
 * iOS already uses Apple's native redeem sheet — we do not change that flow.
 * Provisioning would mean creating a matching *custom code* in App Store Connect
 * that equals `affiliates.code` (same string users share on web).
 */

export type AppleOfferCodeAutoProvisionAssessment = {
  /** Not implemented — requires product owner approval and live ASC writes. */
  implemented: false
  recommendedApiFlow: string[]
  blockers: string[]
  requiredCredentials: string[]
  requiredAppStoreConnectConfig: string[]
}

export function assessAppleOfferCodeAutoProvision(): AppleOfferCodeAutoProvisionAssessment {
  return {
    implemented: false,
    recommendedApiFlow: [
      "Resolve TraxPro subscription resource IDs in App Store Connect (same group as iOS TraxPro products).",
      "Create or select a subscription offer (custom codes) on each product or a shared offer reference.",
      "POST subscription custom offer codes via App Store Connect API (custom code = affiliates.code, uppercase rules per ASC).",
      "Store ASC offer / code resource id on affiliates row (future column) for reconciliation only.",
      "Never create codes in production until legal/commercial terms and offer pricing are signed off.",
    ],
    blockers: [
      "App Store Connect API separates *reporting* (salesReports) from *offer management*; offer create endpoints need subscription + offer IDs not yet stored in TradeTraxs.",
      "Custom codes must be pre-created in ASC with matching subscription eligibility; mismatched codes break iOS redemption.",
      "Sandbox vs production offer codes differ; staging sync cannot validate live code creation without approved sandbox offers.",
      "One-time-use vs custom multi-use code types affect reporting (blank Offer Code column in Apple's redemption report).",
      "Automated creation on approve is irreversible customer-facing config — explicit production approval required.",
    ],
    requiredCredentials: [
      "Same App Store Connect API key as sales sync (Issuer ID, Key ID, .p8) with Admin or App Manager role including subscription offers.",
    ],
    requiredAppStoreConnectConfig: [
      "TraxPro subscription group and product IDs (monthly / 6-month / yearly).",
      "Offer reference names and discount terms approved for affiliate program.",
      "Decision: one code across all intervals vs per-product codes (report aggregates by subscription Apple ID).",
    ],
  }
}

/** Gate for future implementation — remains false until explicitly enabled in production. */
export function appleOfferCodeAutoProvisionEnabled(): boolean {
  return process.env.APPLE_OFFER_CODE_AUTO_PROVISION_ENABLED === "true"
}