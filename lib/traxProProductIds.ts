import type { TraxProBillingIntervalId } from "./traxProBillingPlans"

/**
 * App Store Connect product identifiers for TraxsPro auto-renewable subscriptions.
 *
 * Configure via env so sandbox/production IDs can differ without code changes.
 * Defaults match the approved App Store Connect v2 subscription group on iOS.
 *
 * All three products MUST belong to the same TraxsPro subscription group so Apple
 * handles upgrade/downgrade (monthly ↔ 6-month ↔ yearly) within one entitlement.
 *
 * Apple supports 1, 2, 3, 6, and 12-month auto-renewable durations; our 6-month
 * web plan maps to a 6-month App Store subscription (not a custom duration).
 */
export type TraxProAppleProductKey = "monthly" | "sixMonth" | "yearly"

export type TraxProAppleProductConfig = {
  key: TraxProAppleProductKey
  billingInterval: TraxProBillingIntervalId
  /** App Store Connect product id */
  productId: string
}

/** Approved production subscription IDs (aligned with iOS `TraxProProductConfiguration`). */
export const TRAXPRO_APPLE_V2_PRODUCT_IDS = {
  monthly: "com.tradetraxs.pro.monthly.v2",
  sixMonth: "com.tradetraxs.pro.sixmonth.v2",
  yearly: "com.tradetraxs.pro.annual.v2",
} as const satisfies Record<TraxProAppleProductKey, string>

const DEFAULT_PRODUCT_IDS: Record<TraxProAppleProductKey, string> = {
  ...TRAXPRO_APPLE_V2_PRODUCT_IDS,
}

const ENV_KEYS: Record<TraxProAppleProductKey, string> = {
  monthly: "APPLE_IAP_PRODUCT_ID_MONTHLY",
  sixMonth: "APPLE_IAP_PRODUCT_ID_SIX_MONTH",
  yearly: "APPLE_IAP_PRODUCT_ID_YEARLY",
}

function readProductId(key: TraxProAppleProductKey): string {
  const envKey = ENV_KEYS[key]
  const fromEnv = process.env[envKey]?.trim()
  return fromEnv && fromEnv.length > 0 ? fromEnv : DEFAULT_PRODUCT_IDS[key]
}

export function getTraxProAppleProducts(): readonly TraxProAppleProductConfig[] {
  return [
    {
      key: "monthly",
      billingInterval: "monthly",
      productId: readProductId("monthly"),
    },
    {
      key: "sixMonth",
      billingInterval: "six_month",
      productId: readProductId("sixMonth"),
    },
    {
      key: "yearly",
      billingInterval: "yearly",
      productId: readProductId("yearly"),
    },
  ] as const
}

export function resolveTraxProBillingIntervalFromAppleProductId(
  productId: string | null | undefined
): TraxProBillingIntervalId | null {
  if (!productId?.trim()) return null
  const normalized = productId.trim()
  for (const product of getTraxProAppleProducts()) {
    if (product.productId === normalized) return product.billingInterval
  }
  return null
}

export function isKnownTraxProAppleProductId(
  productId: string | null | undefined
): boolean {
  return resolveTraxProBillingIntervalFromAppleProductId(productId) != null
}

export function getTraxProAppleProductIdSet(): Set<string> {
  return new Set(getTraxProAppleProducts().map((p) => p.productId))
}