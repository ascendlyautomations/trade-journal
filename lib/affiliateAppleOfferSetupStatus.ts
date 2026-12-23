/** Apple custom offer code setup vs redemption reporting (not commission). */

export type AppleOfferCodeSetupStatus = "reporting" | "needs_asc_code" | "not_applicable"

export function resolveAppleOfferCodeSetupStatus(input: {
  isApprovedAffiliate: boolean
  affiliateCode: string | null | undefined
  appleRedemptions: number
}): AppleOfferCodeSetupStatus {
  if (!input.isApprovedAffiliate) return "not_applicable"
  const code = input.affiliateCode?.trim()
  if (!code) return "not_applicable"
  if (input.appleRedemptions > 0) return "reporting"
  return "needs_asc_code"
}

export function appleOfferCodeSetupStatusLabel(status: AppleOfferCodeSetupStatus): string {
  switch (status) {
    case "reporting":
      return "Redemptions reporting"
    case "needs_asc_code":
      return "Create matching code in App Store Connect"
    default:
      return "—"
  }
}