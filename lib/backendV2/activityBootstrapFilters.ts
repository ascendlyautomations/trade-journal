export type ActivityNotificationListFilter = {
  types?: string[] | null
  createdAfter?: string | null
  createdBefore?: string | null
  achievementPostsOnly?: boolean
  excludeAchievementPosts?: boolean
}

export const ACTIVITY_FILTER_ALL: ActivityNotificationListFilter = {
  types: null,
  createdAfter: null,
  createdBefore: null,
  achievementPostsOnly: false,
  excludeAchievementPosts: false,
}

export function activityBootstrapFilterCacheKey(
  filter: ActivityNotificationListFilter
): string {
  const types = (filter.types ?? []).slice().sort().join(",")
  return [
    types,
    filter.createdAfter ?? "",
    filter.createdBefore ?? "",
    filter.achievementPostsOnly ? "1" : "0",
    filter.excludeAchievementPosts ? "1" : "0",
  ].join("|")
}