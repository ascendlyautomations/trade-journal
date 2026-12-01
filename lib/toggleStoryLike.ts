/**
 * Optimistic like toggle for stories — same pattern as toggleContentLike / toggleReelLike.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { hapticLight } from "@/lib/nativeHaptics"
import {
  likeMetaAfterConflict,
  nextLikeMeta,
  UNIQUE_VIOLATION,
  type LikeMeta,
} from "@/lib/optimisticMutation"
import {
  beginSocialMutation,
  rollbackSocialMutationIfCurrent,
  socialMutationKey,
} from "@/lib/socialMutationEpoch"
import {
  ensureLikeNotification,
  refreshLikeNotificationUi,
} from "@/lib/likeNotifications"

export async function fetchStoryLikedByViewer(
  client: SupabaseClient,
  storyId: string,
  userId: string
): Promise<boolean> {
  const id = storyId.trim()
  const uid = userId.trim()
  if (!id || !uid) return false
  const { data, error } = await client
    .from("story_likes")
    .select("id")
    .eq("story_id", id)
    .eq("user_id", uid)
    .maybeSingle()
  if (error) {
    console.warn("[story-like] fetch failed", error.message)
    return false
  }
  return data != null
}

export async function toggleStoryLike(
  client: SupabaseClient,
  params: {
    storyId: string
    userId: string
    ownerUserId: string | null
    meta: LikeMeta
    onMetaChange: (next: LikeMeta) => void
  }
): Promise<boolean> {
  const storyId = params.storyId.trim()
  const { userId, ownerUserId, meta, onMetaChange } = params
  if (!storyId || !userId) return false

  const mutationKey = socialMutationKey("story-like", "story", storyId, userId)
  const epoch = beginSocialMutation(mutationKey)
  const rollback = () =>
    rollbackSocialMutationIfCurrent(mutationKey, epoch, () => onMetaChange(meta))

  const optimistic = nextLikeMeta(meta)
  onMetaChange(optimistic)
  hapticLight("like")

  try {
    if (meta.liked) {
      const { error } = await client
        .from("story_likes")
        .delete()
        .eq("story_id", storyId)
        .eq("user_id", userId)

      if (error) {
        console.error("[story-like] unlike failed", error)
        rollback()
        return false
      }

      if (ownerUserId) {
        refreshLikeNotificationUi()
      }

      return true
    }

    const { error } = await client.from("story_likes").insert({
      story_id: storyId,
      user_id: userId,
    })

    if (error?.code === UNIQUE_VIOLATION) {
      onMetaChange(likeMetaAfterConflict(meta))
      return true
    }

    if (error) {
      console.error("[story-like] insert failed", error)
      rollback()
      return false
    }

    if (ownerUserId && ownerUserId !== userId) {
      await ensureLikeNotification(client, {
        recipientUserId: String(ownerUserId),
        senderUserId: userId,
        target: { kind: "story", storyId },
      })
    }

    return true
  } catch (err) {
    console.error("[story-like] toggle failed", err)
    rollback()
    return false
  }
}