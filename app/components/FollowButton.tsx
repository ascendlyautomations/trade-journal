"use client"

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  followButtonLabel,
  followOrRequest,
  followRelationshipTriggerLabel,
  loadFollowUiSnapshot,
  unfollowOrCancelRequest,
  type FollowUiState,
} from "@/lib/followActions"
import {
  UI_BUTTON_ACCENT_SOFT,
  UI_BUTTON_PRIMARY,
  UI_BUTTON_SECONDARY,
} from "@/lib/uiPrimitiveStyles"
import DropdownMenu, {
  FOLLOW_RELATIONSHIP_FUTURE_MENU_ITEMS,
} from "@/app/components/ui/DropdownMenu"
import InlineMicroSpinner from "@/app/components/ui/InlineMicroSpinner"
import { MICRO } from "@/lib/microInteractions"
import { ChevronDown, UserMinus } from "lucide-react"

type FollowButtonProps = {
  targetUserId: string
  currentUserId: string | null
  targetIsPrivate?: boolean | null
  /** When provided, skips per-button follow lookup. */
  followingIds?: Set<string>
  requestedIds?: Set<string>
  /** Profile user ids that follow the current user (reverse edge). */
  followsYouIds?: Set<string>
  onFollowingChange?: (targetUserId: string, following: boolean) => void
  onRequestedChange?: (targetUserId: string, requested: boolean) => void
  className?: string
  stopPropagation?: boolean
  variant?: "default" | "profileV2" | "exploreV2" | "followList"
}

const FOLLOW_LIST_ACTION_CLASS = "tt-profile-v2-follow-list-action"

function stateFromSets(
  targetUserId: string,
  followingIds?: Set<string>,
  requestedIds?: Set<string>
): FollowUiState | null {
  if (followingIds || requestedIds) {
    if (followingIds?.has(targetUserId)) return "following"
    if (requestedIds?.has(targetUserId)) return "requested"
    return "none"
  }
  return null
}

const FOLLOWING_BUTTON_CLASS = `${UI_BUTTON_SECONDARY} shrink-0 px-3 py-1 text-sm min-h-[var(--tt-control-height)]`
const PRIMARY_BUTTON_CLASS = `${UI_BUTTON_PRIMARY} shrink-0 px-3 py-1 text-sm min-h-[var(--tt-control-height)]`

export default function FollowButton({
  targetUserId,
  currentUserId,
  targetIsPrivate = false,
  followingIds,
  requestedIds,
  followsYouIds,
  onFollowingChange,
  onRequestedChange,
  className = "",
  stopPropagation = true,
  variant = "default",
}: FollowButtonProps) {
  const profileV2 = variant === "profileV2"
  const exploreV2 = variant === "exploreV2"
  const followList = variant === "followList"
  const followingClass = followList
    ? `${UI_BUTTON_SECONDARY} ${FOLLOW_LIST_ACTION_CLASS}`
    : profileV2
      ? "tt-profile-v2-follow-btn tt-profile-v2-follow-btn--muted"
      : exploreV2
        ? `${UI_BUTTON_SECONDARY} tt-explore-v2-follow-btn`
        : FOLLOWING_BUTTON_CLASS
  const primaryClass = followList
    ? `${UI_BUTTON_ACCENT_SOFT} ${FOLLOW_LIST_ACTION_CLASS}`
    : profileV2
      ? "tt-profile-v2-follow-btn tt-profile-v2-follow-btn--primary"
      : exploreV2
        ? `${UI_BUTTON_PRIMARY} tt-explore-v2-follow-btn`
        : PRIMARY_BUTTON_CLASS
  const presetState = stateFromSets(targetUserId, followingIds, requestedIds)
  const [followState, setFollowState] = useState<FollowUiState>(
    presetState ?? "none"
  )
  const [followsYou, setFollowsYou] = useState(
    () => followsYouIds?.has(targetUserId) ?? false
  )
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const followMutationEpochRef = useRef(0)

  useEffect(() => {
    const fromSets = stateFromSets(targetUserId, followingIds, requestedIds)
    if (fromSets != null) {
      setFollowState(fromSets)
      setFollowsYou(followsYouIds?.has(targetUserId) ?? false)
      return
    }

    if (!currentUserId || currentUserId === targetUserId) {
      setFollowState("none")
      setFollowsYou(false)
      return
    }

    let cancelled = false

    void (async () => {
      const snapshot = await loadFollowUiSnapshot(
        supabase,
        currentUserId,
        targetUserId
      )
      if (!cancelled) {
        setFollowState(snapshot.state)
        setFollowsYou(snapshot.followsYou)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [currentUserId, targetUserId, followingIds, requestedIds, followsYouIds])

  const handleUnfollowOrCancel = useCallback(async () => {
    if (!currentUserId || busyRef.current || busy) return

    const prevState = followState
    const nextState: FollowUiState = "none"
    setFollowState(nextState)
    onFollowingChange?.(targetUserId, false)
    onRequestedChange?.(targetUserId, false)

    followMutationEpochRef.current += 1
    const mutationEpoch = followMutationEpochRef.current

    busyRef.current = true
    setBusy(true)

    try {
      const result = await unfollowOrCancelRequest(
        supabase,
        currentUserId,
        targetUserId,
        prevState === "requested" ? "requested" : "following"
      )

      if (!result.ok) {
        console.error("[follow] unfollow/cancel failed", result.message)
        if (followMutationEpochRef.current === mutationEpoch) {
          setFollowState(prevState)
          onFollowingChange?.(targetUserId, prevState === "following")
          onRequestedChange?.(targetUserId, prevState === "requested")
        }
        return
      }

      setFollowState(result.state)
      onFollowingChange?.(targetUserId, false)
      onRequestedChange?.(targetUserId, false)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [
    busy,
    currentUserId,
    followState,
    onFollowingChange,
    onRequestedChange,
    targetUserId,
  ])

  if (!currentUserId || currentUserId === targetUserId) return null

  const relationshipLabel = followRelationshipTriggerLabel(followState, followsYou)

  async function handlePrimaryClick(e: MouseEvent<HTMLButtonElement>) {
    if (stopPropagation) e.stopPropagation()
    if (busyRef.current || busy || followState === "following") return

    if (followState === "requested") {
      await handleUnfollowOrCancel()
      return
    }

    const prevState = followState
    const optimisticState: FollowUiState = targetIsPrivate ? "requested" : "following"
    setFollowState(optimisticState)
    onFollowingChange?.(targetUserId, optimisticState === "following")
    onRequestedChange?.(targetUserId, optimisticState === "requested")

    followMutationEpochRef.current += 1
    const mutationEpoch = followMutationEpochRef.current

    busyRef.current = true
    setBusy(true)

    try {
      const result = await followOrRequest(supabase, currentUserId as string, {
        id: targetUserId,
        is_private: targetIsPrivate,
      })

      if (!result.ok) {
        console.error("[follow] request failed", result.message)
        if (followMutationEpochRef.current === mutationEpoch) {
          setFollowState(prevState)
          onFollowingChange?.(targetUserId, false)
          onRequestedChange?.(targetUserId, false)
        }
        return
      }

      setFollowState(result.state)
      onFollowingChange?.(targetUserId, result.state === "following")
      onRequestedChange?.(targetUserId, result.state === "requested")
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  if (followState === "following" && relationshipLabel) {
    const followMenuAlign = profileV2 && !followList ? "left" : "right"
    const followMenuClass = profileV2 && !followList ? "z-[9100]" : ""

    return (
      <DropdownMenu
        disabled={busy}
        stopPropagation={stopPropagation}
        align={followMenuAlign}
        menuClassName={followMenuClass}
        className={
          profileV2 && !followList
            ? `min-w-0 shrink-0 ${className}`.trim()
            : className
        }
        triggerButtonClassName={`${followingClass} gap-1 ${
          exploreV2 ? "tt-explore-v2-follow-btn" : ""
        } ${busy ? MICRO.syncPulse : ""}`}
        trigger={
          <span className="inline-flex items-center justify-center gap-1">
            <span>{relationshipLabel}</span>
            {busy ? (
              <InlineMicroSpinner className="h-3 w-3 opacity-80" label="Updating" />
            ) : (
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 opacity-70"
                aria-hidden
              />
            )}
          </span>
        }
        items={[
          {
            id: "unfollow",
            label: (
              <span className="inline-flex items-center gap-2">
                <UserMinus className="h-4 w-4 shrink-0" aria-hidden />
                Unfollow
              </span>
            ),
            variant: "danger",
            onSelect: () => void handleUnfollowOrCancel(),
          },
          ...FOLLOW_RELATIONSHIP_FUTURE_MENU_ITEMS,
        ]}
      />
    )
  }

  const label = followButtonLabel(
    followState,
    followsYou,
    targetIsPrivate === true
  )
  const buttonClass =
    followState === "requested" ? followingClass : primaryClass

  return (
    <button
      type="button"
      onClick={handlePrimaryClick}
      disabled={busy}
      aria-busy={busy || undefined}
      className={`${buttonClass} inline-flex shrink-0 items-center justify-center gap-1.5 ${className} ${busy ? MICRO.syncPulse : ""}`}
    >
      <span>{label}</span>
      {busy ? (
        <InlineMicroSpinner className="h-3 w-3" label="Updating follow" />
      ) : null}
    </button>
  )
}
