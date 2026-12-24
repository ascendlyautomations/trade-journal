"use client"

import { Settings } from "lucide-react"
import type { NotificationCenterTab } from "@/lib/notificationsDisplay"
import ActivityV2Filters, {
  type ActivityV2FilterTab,
} from "./ActivityV2Filters"

type ActivityV2ToolbarProps = {
  tabs: ActivityV2FilterTab[]
  activeTab: NotificationCenterTab
  tabCounts: Record<NotificationCenterTab, number>
  onSelectTab: (tab: NotificationCenterTab) => void
  authoritativeUnreadCount: number
  markingAll: boolean
  onMarkAllAsRead: () => void
  onClearAll: () => void
  showClearAll: boolean
  showNotificationSettings: boolean
  onOpenNotificationSettings: () => void
}

export default function ActivityV2Toolbar({
  tabs,
  activeTab,
  tabCounts,
  onSelectTab,
  authoritativeUnreadCount,
  markingAll,
  onMarkAllAsRead,
  onClearAll,
  showClearAll,
  showNotificationSettings,
  onOpenNotificationSettings,
}: ActivityV2ToolbarProps) {
  return (
    <div className="tt-activity-v2-toolbar flex flex-col gap-2 sm:gap-2.5">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0 flex-1">
          <ActivityV2Filters
            tabs={tabs}
            activeTab={activeTab}
            tabCounts={tabCounts}
            onSelect={onSelectTab}
          />
        </div>
        <div className="tt-activity-v2-actions shrink-0 sm:pt-0.5 sm:justify-end">
          {authoritativeUnreadCount > 0 ? (
            <button
              type="button"
              disabled={markingAll}
              onClick={onMarkAllAsRead}
              className="tt-activity-v2-btn max-md:min-h-10 max-md:px-3 max-md:text-[0.8125rem]"
            >
              {markingAll ? "Marking…" : "Mark all as read"}
            </button>
          ) : null}
          {showClearAll ? (
            <button
              type="button"
              onClick={onClearAll}
              className="tt-activity-v2-btn tt-activity-v2-btn--danger max-md:min-h-10 max-md:px-3 max-md:text-[0.8125rem]"
            >
              Clear all
            </button>
          ) : null}
          {showNotificationSettings ? (
            <button
              type="button"
              onClick={onOpenNotificationSettings}
              aria-label="Notification preferences"
              className="tt-activity-v2-btn tt-activity-v2-btn--icon max-md:min-h-10 max-md:min-w-10"
            >
              <Settings className="size-4 shrink-0" aria-hidden />
              <span className="sr-only sm:not-sr-only sm:ml-1.5 sm:inline">
                Settings
              </span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}