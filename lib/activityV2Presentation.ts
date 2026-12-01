import type { GroupedNotificationCard } from "@/lib/notificationsDisplay"
import type { NotificationCenterTab } from "@/lib/notificationsDisplay"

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

export const ACTIVITY_V2_FILTER_HISTORY_NOTE =
  "Filters apply to your most recent notifications loaded in this session (up to 200). Older items may not appear until Activity pagination ships in a later pass."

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
    description: `${ACTIVITY_V2_FILTER_HISTORY_NOTE} Try All or check again later.`,
  }
}