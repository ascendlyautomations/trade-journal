import {
  applySocialRelationshipCacheInvalidation,
  invalidateBackendV2SocialCaches,
} from "../backendV2/socialCacheInvalidation.ts"
import { isBackendV2Enabled } from "../backendV2/flags.ts"
import { patchSessionProfileSlice } from "../backendV2/sessionBootstrapCache.ts"
import { invalidateSessionProfileCaches } from "../sessionUserCache.ts"

export type SettingsProfileReconcileInput = {
  userId: string
  usernameChanged?: boolean
  avatarChanged?: boolean
  isPrivateChanged?: boolean
  identitySurfaceChanged?: boolean
  sessionProfilePatch?: Record<string, unknown>
}

/** After confirmed profile or privacy persistence — social + session slices. */
export function reconcileSettingsProfileMutation(
  input: SettingsProfileReconcileInput
): void {
  const userId = input.userId.trim()
  if (!userId) return

  if (input.sessionProfilePatch && isBackendV2Enabled("session")) {
    patchSessionProfileSlice(userId, input.sessionProfilePatch)
  }

  const needsSocial =
    input.usernameChanged === true ||
    input.avatarChanged === true ||
    input.isPrivateChanged === true ||
    input.identitySurfaceChanged === true
  if (needsSocial) {
    applySocialRelationshipCacheInvalidation(userId)
    invalidateBackendV2SocialCaches({
      userId,
      explore: true,
      feed: true,
      messaging: false,
      feedSession: true,
      tradeSocial: false,
    })
  }

  if (needsSocial || input.identitySurfaceChanged) {
    void import("../progression/progressionMutationReconciliation.ts").then(
      ({ reconcileUserProgressionMutation }) =>
        reconcileUserProgressionMutation({
          userId,
          kinds: ["profile", "social"],
          fromUserAction: true,
        })
    )
  }
}

/** After server-confirmed subscription / membership change. */
export function reconcileSubscriptionEntitlementMutation(userId: string): void {
  const key = userId.trim()
  if (!key) return
  invalidateSessionProfileCaches(key)
  void import("../billingEntitlementClient.ts").then(({ loadBillingEntitlement }) =>
    loadBillingEntitlement(key, { force: true })
  )
  if (isBackendV2Enabled("session")) {
    void import("../backendV2/sessionBootstrapCache.ts").then(
      ({ invalidateSessionBootstrap }) => invalidateSessionBootstrap(key)
    )
  }
}

export function reconcileAffiliateWorkspaceMutation(userId: string): void {
  const key = userId.trim()
  if (!key) return
  void import("../affiliateDataRepository.ts").then(({ invalidateAffiliateDataCache }) =>
    invalidateAffiliateDataCache(key)
  )
}