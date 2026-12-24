"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  FEED_COMMENT_INSERT_SELECT,
  postTradeOwnerUserId,
  queryFeedComments,
} from "@/app/components/feed/feedPostHelpers"
import { ensureCommentNotificationsForInsert } from "@/lib/commentNotifications"
import { toggleContentLike } from "@/lib/toggleContentLike"
import { mapProjectedRows } from "@/lib/supabaseProjectedQuery"

export type FeedPostLikeMeta = { count: number; liked: boolean }

const EMPTY_LIKE: FeedPostLikeMeta = { count: 0, liked: false }

export function useFeedPostEngagement(
  post: Record<string, unknown> | null | undefined,
  currentUserId: string | null | undefined,
  options?: { loadComments?: boolean }
) {
  const postId = post?.id != null ? String(post.id) : ""
  const [likeMeta, setLikeMeta] = useState<FeedPostLikeMeta>(EMPTY_LIKE)
  const [comments, setComments] = useState<any[]>([])
  const [commentCount, setCommentCount] = useState(0)
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [likeBusy, setLikeBusy] = useState(false)
  const likeBusyRef = useRef(false)
  const commentBusyRef = useRef(false)

  const reload = useCallback(async () => {
    if (!postId) return
    const [{ data: likesRows }, commentsResult] = await Promise.all([
      supabase.from("likes").select("post_id, user_id").eq("post_id", postId),
      options?.loadComments === false
        ? supabase
            .from("comments")
            .select("id", { count: "exact", head: true })
            .eq("post_id", postId)
        : queryFeedComments((select) =>
            supabase
              .from("comments")
              .select(select)
              .eq("post_id", postId)
              .order("created_at", { ascending: true })
              .overrideTypes<Record<string, unknown>[], { merge: false }>()
          ),
    ])
    const commentsRows =
      options?.loadComments === false
        ? null
        : (commentsResult as { data: unknown }).data

    let count = 0
    let liked = false
    for (const row of likesRows || []) {
      count += 1
      if (currentUserId && row.user_id === currentUserId) liked = true
    }
    setLikeMeta({ count, liked })

    if (options?.loadComments === false) {
      const count = (commentsResult as { count?: number | null }).count ?? 0
      setCommentCount(count)
    } else if (commentsRows) {
      const mapped = mapProjectedRows(
        commentsRows as Record<string, unknown>[],
        (row) => row
      )
      setComments(mapped)
      setCommentCount(mapped.length)
    }
  }, [currentUserId, options?.loadComments, postId])

  useEffect(() => {
    void reload()
  }, [reload])

  const toggleLike = useCallback(async () => {
    if (!post || !currentUserId || likeBusyRef.current) return
    likeBusyRef.current = true
    setLikeBusy(true)
    try {
      const ownerId = postTradeOwnerUserId(post)
      await toggleContentLike(supabase, {
        kind: "post",
        contentId: postId,
        userId: currentUserId,
        ownerUserId: ownerId,
        tradeId: post.trade_id != null ? String(post.trade_id) : null,
        meta: likeMeta,
        onMetaChange: setLikeMeta,
      })
    } finally {
      likeBusyRef.current = false
      setLikeBusy(false)
    }
  }, [currentUserId, likeMeta, post, postId])

  const submitComment = useCallback(
    async (text: string) => {
      if (!post || !currentUserId || commentBusyRef.current) return false
      const trimmed = (text || "").trim()
      if (!trimmed) return false

      commentBusyRef.current = true
      setCommentSubmitting(true)
      try {
        const { data, error } = await supabase
          .from("comments")
          .insert({
            post_id: postId,
            user_id: currentUserId,
            content: trimmed,
          })
          .select(FEED_COMMENT_INSERT_SELECT)
          .single()

        if (error) {
          console.error(error)
          return false
        }

        setComments((prev) => [...prev, data])
        setCommentCount((n) => n + 1)

        const ownerId = postTradeOwnerUserId(post)
        await ensureCommentNotificationsForInsert(supabase, {
          commentId: String(data.id),
          senderUserId: currentUserId,
          content: trimmed,
          target: {
            kind: "post",
            postId,
            tradeId: post.trade_id != null ? String(post.trade_id) : null,
          },
          ownerUserId: ownerId,
          existingComments: comments,
        })
        return true
      } finally {
        commentBusyRef.current = false
        setCommentSubmitting(false)
      }
    },
    [comments, currentUserId, post, postId]
  )

  return {
    likeMeta,
    comments,
    commentCount,
    commentSubmitting,
    likeBusy,
    toggleLike,
    submitComment,
    reload,
    setComments,
  }
}