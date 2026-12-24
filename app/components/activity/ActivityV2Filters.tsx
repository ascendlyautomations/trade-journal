"use client"

import type { NotificationCenterTab } from "@/lib/notificationsDisplay"

export type ActivityV2FilterTab = {
  id: NotificationCenterTab
  label: string
}

type ActivityV2FiltersProps = {
  tabs: ActivityV2FilterTab[]
  activeTab: NotificationCenterTab
  tabCounts: Record<NotificationCenterTab, number>
  onSelect: (tab: NotificationCenterTab) => void
}

export default function ActivityV2Filters({
  tabs,
  activeTab,
  tabCounts,
  onSelect,
}: ActivityV2FiltersProps) {
  return (
    <div className="tt-activity-v2-filter-scroll -mx-1 px-1 max-md:mx-0 max-md:px-0">
      <div
        className="tt-activity-v2-filter-row"
        role="tablist"
        aria-label="Notification categories"
      >
        {tabs.map((tab) => {
          const count = tabCounts[tab.id]
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-selected={selected ? "true" : "false"}
              onClick={() => onSelect(tab.id)}
              className="tt-activity-v2-filter-chip tt-mobile-web-hit-y"
            >
              {tab.label}
              {count > 0 ? (
                <span className="ml-1.5 tabular-nums text-[0.7rem] opacity-80">
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}