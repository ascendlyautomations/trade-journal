import { invalidateUserAchievementsCache } from "../userAchievementsCache.ts"
import { invalidateUserStreaksCache } from "../userStreaksCache.ts"
import { dispatchGettingStartedSignalsRefresh } from "../gettingStartedProgressSync.ts"

export type ProgressionReconcileKind =
  | "journal"
  | "imports"
  | "accounts"
  | "social"
  | "profile"

export type ProgressionMutationInput = {
  userId: string
  kinds?: ProgressionReconcileKind[]
  /** When true, checklist provider should refetch authoritative signals. */
  fromUserAction?: boolean
}

/** Targeted achievement / streak / onboarding bumps after confirmed mutations. */
export function reconcileUserProgressionMutation(
  input: ProgressionMutationInput
): void {
  const userId = input.userId.trim()
  if (!userId) return

  const kinds = input.kinds ?? ["journal"]
  const journalLike =
    kinds.includes("journal") ||
    kinds.includes("imports") ||
    kinds.includes("accounts")

  if (journalLike) {
    invalidateUserAchievementsCache(userId)
    invalidateUserStreaksCache(userId)
  }

  if (kinds.includes("social") || kinds.includes("profile")) {
    invalidateUserAchievementsCache(userId)
  }

  if (
    input.fromUserAction === true ||
    journalLike ||
    kinds.includes("social")
  ) {
    dispatchGettingStartedSignalsRefresh({
      fromUserAction: input.fromUserAction === true,
    })
  }

  if (journalLike || kinds.includes("social") || kinds.includes("profile")) {
    void import("../profileBootstrap/profileBootstrapCache.ts").then(
      ({ invalidateProfileBootstrapCache }) =>
        invalidateProfileBootstrapCache({
          viewerKey: userId,
          profileId: userId,
        })
    )
  }
}