/** Fired when trading preference bundle cache is invalidated (save from any surface). */
export const TRADING_PREFERENCE_BUNDLE_INVALIDATED_EVENT =
  "tradetraxs:trading-preference-bundle-invalidated"

export function dispatchTradingPreferenceBundleInvalidated(userId: string) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(TRADING_PREFERENCE_BUNDLE_INVALIDATED_EVENT, { detail: { userId } })
  )
}