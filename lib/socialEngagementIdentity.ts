/**
 * Authoritative mutation domains — keep content types isolated in socialMutationKey().
 * Never use a bare UUID without a domain prefix.
 */
export const SocialMutationDomain = {
  contentLike: "content-like",
  reelLike: "reel-like",
  storyLike: "story-like",
  commentLike: "comment-like",
} as const

export type SocialContentEngagementSurface =
  | "trade"
  | "post"
  | "profile_post"
  | "achievement_post"
  | "reel"
  | "story"

/** Maps UI surfaces to mutation / table identity (prevents cross-type rollback collisions). */
export function socialContentLikeKind(
  surface: Exclude<SocialContentEngagementSurface, "reel" | "story">
): "post" | "profile_post" | "achievement_post" | "trade" {
  switch (surface) {
    case "post":
      return "post"
    case "profile_post":
      return "profile_post"
    case "achievement_post":
      return "achievement_post"
    case "trade":
      return "trade"
  }
}