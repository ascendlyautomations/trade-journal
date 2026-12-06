import type { GroupedNotificationCard } from "@/lib/notificationsDisplay"
import type { NotificationCenterTab } from "@/lib/notificationsDisplay"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"

export type ActivityV2KindIcon =
  | "like"
  | "comment"
  | "follow"
  | "room"
  | "system"
  | "affiliate"

/** Map grouped card kind to presentation icon category (supported types only). */
export function activityV2IconKind(
  card: GroupedNotificationCard
): ActivityV2KindIcon {
  switch (card.kind) {
    case "like_group":
      return "like"
    case "comment_group":
      return "comment"
    case "follow_group":
    case "follow_request_group":
    case "follow_request_accepted":
      return "follow"
    case "room_join":
    case "trade_room_join_request":
    case "trade_room_join_accepted":
    case "trade_room_join_declined":
    case "room_message_group":
      return "room"
    case "affiliate_notification":
      return "affiliate"
    case "trading_report_notification":
      return "system"
    default:
      return "system"
  }
}

/** Legacy inbox cap when `backendV2.activity` is OFF. */
export const ACTIVITY_V2_FILTER_HISTORY_NOTE_LEGACY =
  "Filters apply to your most recent notifications loaded in this session (up to 200). Older items may not appear until Activity pagination ships in a later pass."

/** @deprecated Use `getActivityV2FilterHistoryNote()` for flag-aware copy. */
export const ACTIVITY_V2_FILTER_HISTORY_NOTE = ACTIVITY_V2_FILTER_HISTORY_NOTE_LEGACY

export function getActivityV2FilterHistoryNote(): string {
  if (isBackendV2Enabled("activity")) {
    return "Filters apply to notifications loaded in this session via Activity bootstrap. Additional pages load when you scroll or refresh."
  }
  return ACTIVITY_V2_FILTER_HISTORY_NOTE_LEGACY
}

export function activityV2EmptyCopy(opts: {
  activeTab: NotificationCenterTab
  loadError: string | null
  tabLabel: string
}): { title: string; description: string } {
  if (opts.loadError) {
    return {
      title: "Could not load Activity",
      description: opts.loadError,
    }
  }
  if (opts.activeTab === "all") {
    return {
      title: "No notifications yet",
      description:
        "When someone likes or comments on your posts or trades, follows you, or joins your Trade Room, it will show up here.",
    }
  }
  return {
    title: `No ${opts.tabLabel.toLowerCase()} in recent Activity`,
    description: `${getActivityV2FilterHistoryNote()} Try All or check again later.`,
  }
}