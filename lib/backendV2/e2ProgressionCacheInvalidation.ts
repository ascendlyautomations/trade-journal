/** Achievement / onboarding session caches — logout and account switch. */
export function invalidateBackendV2ProgressionCaches(userId?: string): void {
  void import("../userAchievementsCache.ts").then(({ invalidateUserAchievementsCache, clearAllUserAchievementsCaches }) => {
    if (userId?.trim()) invalidateUserAchievementsCache(userId.trim())
    else clearAllUserAchievementsCaches()
  })
  void import("../userStreaksCache.ts").then(
    ({ invalidateUserStreaksCache, clearAllUserStreaksCaches }) => {
      if (userId?.trim()) invalidateUserStreaksCache(userId.trim())
      else clearAllUserStreaksCaches()
    }
  )
}