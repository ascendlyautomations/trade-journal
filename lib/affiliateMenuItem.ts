export type AffiliateMenuItem = {
  label: string
  href: "/affiliate/dashboard"
}

/** Settings and legacy chrome: always land on the in-app dashboard. */
export function resolveAffiliateMenuItem(
  _referralCode?: string | null | undefined
): AffiliateMenuItem {
  return { label: "Affiliate Dashboard", href: "/affiliate/dashboard" }
}