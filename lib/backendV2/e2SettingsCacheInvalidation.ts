/** Settings, billing client, and affiliate session caches (logout / account switch). */
export function invalidateBackendV2SettingsCaches(_userId?: string): void {
  void import("../billingEntitlementClient.ts").then(({ clearBillingEntitlementState }) =>
    clearBillingEntitlementState()
  )
  void import("../affiliateDataRepository.ts").then(({ invalidateAffiliateDataCache }) =>
    invalidateAffiliateDataCache(_userId)
  )
  void import("../affiliateConnectSyncClient.ts").then(
    ({ invalidateAffiliateConnectSyncCache }) => invalidateAffiliateConnectSyncCache(_userId)
  )
}