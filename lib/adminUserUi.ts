import type { AdminStatusBadgeTone } from "@/app/components/admin/queue/AdminQueuePrimitives"
import type { AdminUserListRow } from "@/lib/adminUsersDirectory"
import { isProActive } from "@/lib/subscription"

export function adminUserIsPro(row: Pick<AdminUserListRow, "is_pro" | "subscription_status">): boolean {
  return isProActive({ is_pro: row.is_pro, subscription_status: row.subscription_status })
}

export function adminUserProBadgeTone(
  row: Pick<AdminUserListRow, "is_pro" | "subscription_status">
): AdminStatusBadgeTone {
  return adminUserIsPro(row) ? "success" : "neutral"
}

export function adminUserBanBadgeTone(row: Pick<AdminUserListRow, "is_banned">): AdminStatusBadgeTone {
  return row.is_banned ? "danger" : "success"
}

export function adminUserCommunityBadgeTone(
  row: Pick<AdminUserListRow, "is_hidden_from_community">
): AdminStatusBadgeTone {
  return row.is_hidden_from_community ? "warning" : "neutral"
}

export function adminUserBetaBadgeTone(row: Pick<AdminUserListRow, "is_beta_tester">): AdminStatusBadgeTone {
  return row.is_beta_tester ? "warning" : "neutral"
}

export function adminUserPrivacyBadgeTone(row: Pick<AdminUserListRow, "is_private">): AdminStatusBadgeTone {
  return row.is_private ? "info" : "neutral"
}