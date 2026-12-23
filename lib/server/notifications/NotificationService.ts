import { supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import { loadTraxProEntitlementSnapshot } from "@/lib/traxProEntitlement"
import { emitActivityNotification } from "@/lib/server/notifications/emit"
import { getServerNotificationPreferences } from "@/lib/serverNotificationPreferences"
import { normalizeProfileUsername } from "@/lib/profileUsername"
import type { PushDispatchResult } from "@/lib/server/push/deliverPushNotification"
import {
  readTradingReportPushStatus,
  tradingReportPushNeedsRetry,
  writeTradingReportPushStatus,
  type TradingReportPushStatus,
} from "@/lib/tradingReports/tradingReportPushDelivery"
import type { SupabaseClient } from "@supabase/supabase-js"

export type NotifyResult = {
  ok: boolean
  skipped?: boolean | string
  deduplicated?: boolean
  reason?: string
  pushed?: number
  mentionsInserted?: number
  messagingPushed?: number
  error?: string
  status?: number
}

/**
 * High-level notification events. Routes authenticate and pass identifiers;
 * NotificationService owns insert / prefs / push orchestration.
 */
export type NotifyInput =
  | { type: "follow"; actorUserId: string; followingId: string }
  | { type: "follow_request"; actorUserId: string; targetId: string }
  | {
      type: "follow_request_accepted"
      actorUserId: string
      requesterId: string
    }
  | { type: "room_join"; actorUserId: string; roomId: string }
  | {
      type: "trading_report"
      actorUserId: string
      periodKey: string
      periodId: string
      kind?: "weekly" | "monthly"
      title?: string
      href?: string
    }
  | {
      type: "affiliate_referral"
      affiliateUserId: string
      referredUserId: string
      admin?: SupabaseClient
    }
  | {
      type: "affiliate_commission_earned"
      affiliateUserId: string
      referredUserId: string
      commissionAmount: number
      admin?: SupabaseClient
    }
  | {
      type: "affiliate_application_approved"
      affiliateUserId: string
      applicationId: string
      affiliateCode: string
      adminUserId: string
    }
  | { type: "like"; actorUserId: string; target: import("./handlers/likeNotify").LikeTarget }
  | { type: "comment"; actorUserId: string; commentId: string }
  | { type: "room_message"; actorUserId: string; messageId: string }
  | { type: "dm_message"; actorUserId: string; messageId: string }
  | {
      type: "like_milestone"
      ownerUserId: string
      actorUserId: string
      entity: import("@/lib/server/push/likeMilestones").LikeMilestoneEntity
    }

async function loadReferredDisplayName(referredUserId: string): Promise<string> {
  const { data } = await supabaseServiceRole
    .from("profiles")
    .select("username, name")
    .eq("id", referredUserId)
    .maybeSingle()
  const name = data?.name != null ? String(data.name).trim() : ""
  if (name) return name
  const username = data?.username != null ? String(data.username).trim() : ""
  if (username) {
    const normalized = normalizeProfileUsername(username)
    return normalized ? `@${normalized}` : username
  }
  return "Someone"
}

/**
 * Single orchestration entry point for every notification type.
 */
export async function notify(input: NotifyInput): Promise<NotifyResult> {
  switch (input.type) {
    case "follow":
      return notifyFollow(input.actorUserId, input.followingId)
    case "follow_request":
      return notifyFollowRequest(input.actorUserId, input.targetId)
    case "follow_request_accepted":
      return notifyFollowRequestAccepted(input.actorUserId, input.requesterId)
    case "room_join":
      return notifyRoomJoin(input.actorUserId, input.roomId)
    case "trading_report":
      return notifyTradingReport(input)
    case "affiliate_referral":
      return notifyAffiliateReferral(input)
    case "affiliate_commission_earned":
      return notifyAffiliateCommission(input)
    case "affiliate_application_approved":
      return notifyAffiliateApplicationApproved(input)
    case "like": {
      const { notifyLike } = await import("./handlers/likeNotify")
      return notifyLike(input.actorUserId, input.target)
    }
    case "comment": {
      const { notifyComment } = await import("./handlers/commentNotify")
      return notifyComment(input.actorUserId, input.commentId)
    }
    case "room_message": {
      const { notifyRoomMessage } = await import("./handlers/roomMessageNotify")
      return notifyRoomMessage(input.actorUserId, input.messageId)
    }
    case "dm_message": {
      const { notifyDmMessage } = await import("./handlers/dmNotify")
      return notifyDmMessage(input.actorUserId, input.messageId)
    }
    case "like_milestone": {
      const { maybeNotifyLikeMilestone } = await import(
        "@/lib/server/push/likeMilestones"
      )
      await maybeNotifyLikeMilestone({
        ownerUserId: input.ownerUserId,
        actorUserId: input.actorUserId,
        entity: input.entity,
      })
      return { ok: true }
    }
    default: {
      const _exhaustive: never = input
      return { ok: false, error: "Unknown notification type", status: 400 }
    }
  }
}

async function notifyFollow(
  actorUserId: string,
  followingId: string
): Promise<NotifyResult> {
  if (!followingId || followingId === actorUserId) {
    return { ok: false, error: "Invalid followingId", status: 400 }
  }

  const { data: followRow, error: followErr } = await supabaseServiceRole
    .from("followers")
    .select("follower_id")
    .eq("follower_id", actorUserId)
    .eq("following_id", followingId)
    .maybeSingle()

  if (followErr) {
    return { ok: false, error: followErr.message, status: 500 }
  }
  if (!followRow) {
    return { ok: false, error: "Follow relationship not found", status: 404 }
  }

  const result = await emitActivityNotification({
    row: {
      user_id: followingId,
      sender_id: actorUserId,
      type: "follow",
    },
    push: {
      recipientUserId: followingId,
      type: "follow",
      sender_id: actorUserId,
      prefsAlreadyChecked: true,
    },
    logLabel: "notifications/follow",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }

  console.info("[follow-push] Follow activity created", {
    recipientUserId: followingId,
    senderId: actorUserId,
  })
  return { ok: true }
}

async function notifyFollowRequest(
  actorUserId: string,
  targetId: string
): Promise<NotifyResult> {
  if (!targetId || targetId === actorUserId) {
    return { ok: false, error: "Invalid targetId", status: 400 }
  }

  const { data: requestRow, error: requestErr } = await supabaseServiceRole
    .from("follow_requests")
    .select("id")
    .eq("requester_id", actorUserId)
    .eq("target_id", targetId)
    .eq("status", "pending")
    .maybeSingle()

  if (requestErr) {
    return { ok: false, error: requestErr.message, status: 500 }
  }
  if (!requestRow) {
    return { ok: false, error: "Pending follow request not found", status: 404 }
  }

  const content = JSON.stringify({ follow_request_id: requestRow.id })
  const result = await emitActivityNotification({
    row: {
      user_id: targetId,
      sender_id: actorUserId,
      type: "follow_request",
      content,
    },
    push: {
      recipientUserId: targetId,
      type: "follow_request",
      sender_id: actorUserId,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "notifications/follow-request",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

async function notifyFollowRequestAccepted(
  actorUserId: string,
  requesterId: string
): Promise<NotifyResult> {
  const prefs = await getServerNotificationPreferences(requesterId, {
    force: true,
  })
  if (!prefs.notifications_enabled || !prefs.follow_request_accepts_enabled) {
    return { ok: true, skipped: true, reason: "preferences" }
  }

  const result = await emitActivityNotification({
    row: {
      user_id: requesterId,
      sender_id: actorUserId,
      type: "follow_request_accepted",
    },
    push: {
      recipientUserId: requesterId,
      type: "follow_request_accepted",
      sender_id: actorUserId,
      prefsAlreadyChecked: true,
    },
    logLabel: "notifications/follow-request-accepted",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

async function notifyRoomJoin(
  actorUserId: string,
  roomId: string
): Promise<NotifyResult> {
  if (!roomId) return { ok: false, error: "Invalid roomId", status: 400 }

  const { data: memberRow, error: memberErr } = await supabaseServiceRole
    .from("room_members")
    .select("id")
    .eq("room_id", roomId)
    .eq("user_id", actorUserId)
    .is("left_at", null)
    .maybeSingle()

  if (memberErr) return { ok: false, error: memberErr.message, status: 500 }
  if (!memberRow) {
    return { ok: false, error: "Active room membership not found", status: 404 }
  }

  const { data: roomRow, error: roomErr } = await supabaseServiceRole
    .from("rooms")
    .select("owner_user_id, name, slug")
    .eq("id", roomId)
    .maybeSingle()

  if (roomErr) return { ok: false, error: roomErr.message, status: 500 }
  if (!roomRow) return { ok: false, error: "Room not found", status: 404 }

  if (!roomRow.owner_user_id || roomRow.owner_user_id === actorUserId) {
    return { ok: true, skipped: true }
  }

  const content = JSON.stringify({
    room_slug: roomRow.slug ?? null,
    room_name: roomRow.name ?? null,
  })
  const ownerId = String(roomRow.owner_user_id)

  const result = await emitActivityNotification({
    row: {
      user_id: ownerId,
      sender_id: actorUserId,
      type: "room_join",
      room_id: roomId,
      content,
    },
    push: {
      recipientUserId: ownerId,
      type: "room_join",
      sender_id: actorUserId,
      room_id: roomId,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "notifications/room-join",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

async function notifyTradingReport(input: {
  actorUserId: string
  periodKey: string
  periodId: string
  kind?: "weekly" | "monthly"
  title?: string
  href?: string
}): Promise<NotifyResult> {
  const periodKey = input.periodKey.trim()
  const periodId = input.periodId.trim()
  const kind = input.kind === "monthly" ? "monthly" : "weekly"
  const title =
    input.title?.trim() ||
    (kind === "weekly" ? "Weekly Report" : "Monthly Report")
  const href =
    input.href?.trim() ||
    `/dashboard?report=${encodeURIComponent(periodId || periodKey || "weekly_last")}`

  if (!periodKey || !periodId) {
    return { ok: false, error: "Missing periodKey or periodId", status: 400 }
  }

  const entitlement = await loadTraxProEntitlementSnapshot(
    supabaseServiceRole,
    input.actorUserId
  )
  if (!entitlement.ok || !entitlement.snapshot.traxProActive) {
    return { ok: true, skipped: true, reason: "pro_required" }
  }

  const content = JSON.stringify({
    title,
    body:
      kind === "weekly"
        ? "Your weekly performance report is ready."
        : "Your monthly performance report is ready.",
    href,
    periodKey,
    periodId,
    kind,
    pushDelivery: { status: "pending" },
  })

  const { data: existing, error: existingErr } = await supabaseServiceRole
    .from("notifications")
    .select("id, content")
    .eq("user_id", input.actorUserId)
    .eq("type", "trading_report")
    .ilike("content", `%${periodId}%`)
    .limit(1)

  if (existingErr) {
    return { ok: false, error: existingErr.message, status: 500 }
  }

  const existingRow = existing?.[0]
  if (existingRow?.id) {
    const status = readTradingReportPushStatus(existingRow.content)
    if (!tradingReportPushNeedsRetry(status)) {
      return { ok: true, skipped: true, reason: "dedupe" }
    }
    const retryContent = existingRow.content?.trim() || content
    const push = await deliverTradingReportPush(input.actorUserId, retryContent)
    await recordTradingReportPushStatus(existingRow.id, retryContent, push.status)
    if (push.status === "sent") {
      return { ok: true, reason: "push_retried", pushed: push.pushed }
    }
    if (push.status === "skipped") {
      return { ok: true, skipped: true, reason: "preferences" }
    }
    return { ok: true, reason: "push_pending", pushed: push.pushed }
  }

  const prefs = await getServerNotificationPreferences(input.actorUserId, {
    force: true,
  })
  if (!prefs.notifications_enabled || !prefs.product_updates_enabled) {
    return { ok: true, skipped: true, reason: "preferences" }
  }

  const result = await emitActivityNotification({
    row: {
      user_id: input.actorUserId,
      sender_id: null,
      type: "trading_report",
      content,
      read: false,
    },
    push: {
      recipientUserId: input.actorUserId,
      type: "trading_report",
      sender_id: null,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "trading-reports/notify",
    awaitPush: true,
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }

  const pushStatus = result.push?.status ?? "failed"
  if (result.id) {
    await recordTradingReportPushStatus(result.id, content, pushStatus)
  }
  if (pushStatus === "sent" || pushStatus === "skipped") {
    return { ok: true, pushed: result.push?.pushed }
  }
  return { ok: true, reason: "push_pending", pushed: result.push?.pushed }
}

async function deliverTradingReportPush(
  userId: string,
  content: string
): Promise<PushDispatchResult> {
  const { deliverIosPushNotification } = await import(
    "@/lib/server/push/deliverPushNotification"
  )
  return deliverIosPushNotification({
    recipientUserId: userId,
    type: "trading_report",
    sender_id: null,
    content,
    prefsAlreadyChecked: true,
  })
}

async function recordTradingReportPushStatus(
  notificationId: string,
  content: string,
  status: TradingReportPushStatus
) {
  let next = content
  try {
    next = writeTradingReportPushStatus(content, status)
  } catch {
    return
  }
  const { error } = await supabaseServiceRole
    .from("notifications")
    .update({ content: next })
    .eq("id", notificationId)
  if (error) {
    console.error("[trading-reports/notify] push status update failed", error)
  }
}

async function notifyAffiliateReferral(input: {
  affiliateUserId: string
  referredUserId: string
}): Promise<NotifyResult> {
  const { affiliateUserId, referredUserId } = input
  if (!affiliateUserId || !referredUserId || affiliateUserId === referredUserId) {
    return { ok: true, skipped: true }
  }

  const referredName = await loadReferredDisplayName(referredUserId)
  const content = JSON.stringify({
    title: "New Referral",
    body: `${referredName} signed up using your referral code.`,
    href: "/affiliate/dashboard",
  })

  const result = await emitActivityNotification({
    row: {
      user_id: affiliateUserId,
      sender_id: referredUserId,
      type: "affiliate_referral",
      content,
      read: false,
    },
    push: {
      recipientUserId: affiliateUserId,
      type: "affiliate_referral",
      sender_id: referredUserId,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "affiliate-notification",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

async function notifyAffiliateApplicationApproved(input: {
  affiliateUserId: string
  applicationId: string
  affiliateCode: string
  adminUserId: string
}): Promise<NotifyResult> {
  const { affiliateUserId, applicationId, affiliateCode, adminUserId } = input
  if (!affiliateUserId || !applicationId) {
    return { ok: true, skipped: true }
  }

  const code = affiliateCode.trim().toUpperCase()
  const content = JSON.stringify({
    title: "Affiliate application approved",
    body: code
      ? `You're approved. Your affiliate code is ${code}. Open your dashboard to copy your link and set up payouts.`
      : "You're approved. Open your affiliate dashboard to get your link and set up payouts.",
    href: "/affiliate/dashboard",
  })

  const result = await emitActivityNotification({
    row: {
      user_id: affiliateUserId,
      sender_id: applicationId,
      type: "affiliate_application_approved",
      content,
      read: false,
    },
    push: {
      recipientUserId: affiliateUserId,
      type: "affiliate_application_approved",
      sender_id: adminUserId,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "affiliate-notification",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

async function notifyAffiliateCommission(input: {
  affiliateUserId: string
  referredUserId: string
  commissionAmount: number
}): Promise<NotifyResult> {
  const { affiliateUserId, referredUserId, commissionAmount } = input
  if (!affiliateUserId || !referredUserId || affiliateUserId === referredUserId) {
    return { ok: true, skipped: true }
  }
  if (!Number.isFinite(commissionAmount) || commissionAmount <= 0) {
    return { ok: true, skipped: true }
  }

  const referredName = await loadReferredDisplayName(referredUserId)
  const amountStr = commissionAmount.toFixed(2)
  const content = JSON.stringify({
    title: "Commission Earned",
    body: `You earned $${amountStr} from ${referredName}'s subscription.`,
    href: "/affiliate/dashboard",
  })

  const result = await emitActivityNotification({
    row: {
      user_id: affiliateUserId,
      sender_id: referredUserId,
      type: "affiliate_commission_earned",
      content,
      read: false,
    },
    push: {
      recipientUserId: affiliateUserId,
      type: "affiliate_commission_earned",
      sender_id: referredUserId,
      content,
      prefsAlreadyChecked: true,
    },
    logLabel: "affiliate-notification",
  })

  if (!result.ok) return { ok: false, error: result.error, status: 500 }
  if (result.deduplicated) return { ok: true, deduplicated: true }
  return { ok: true }
}

/** Re-export emit helpers for handlers / tests. */
export { emitActivityNotification, emitDmPushes, emitMessagingPush } from "@/lib/server/notifications/emit"
