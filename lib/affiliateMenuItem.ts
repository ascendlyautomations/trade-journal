export type AffiliateMenuItem = {
  label: string
  href: "/affiliate" | "/affiliate/dashboard"
}

export function resolveAffiliateMenuItem(
  referralCode: string | null | undefined
): AffiliateMenuItem {
  const affiliateReferralCode =
    referralCode != null ? String(referralCode).trim() : ""
  const hasAffiliateAccess = affiliateReferralCode.length > 0
  return hasAffiliateAccess
    ? { label: "Affiliate Dashboard", href: "/affiliate/dashboard" }
    : { label: "Become an Affiliate", href: "/affiliate" }
}