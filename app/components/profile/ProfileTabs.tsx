"use client"

import { memo, type ComponentType } from "react"
import {
  BarChart3,
  Calendar,
  LayoutGrid,
  PlaySquare,
  TrendingUp,
  Trophy,
} from "lucide-react"

export type ProfileTab =
  | "trades"
  | "reels"
  | "posts"
  | "calendar"
  | "stats"
  | "achievements"

type ProfileTabsProps = {
  activeTab: ProfileTab
  onTabChange: (tab: ProfileTab) => void
}

const tabs: Array<{
  id: ProfileTab
  label: string
  Icon: ComponentType<{ className?: string; strokeWidth?: number }>
  ariaLabel?: string
}> = [
  { id: "trades", label: "Trades", Icon: TrendingUp },
  { id: "reels", label: "Clips", Icon: PlaySquare },
  { id: "posts", label: "Posts", Icon: LayoutGrid },
  { id: "stats", label: "Stats", Icon: BarChart3, ariaLabel: "Stats" },
  { id: "calendar", label: "Calendar", Icon: Calendar, ariaLabel: "Calendar" },
  {
    id: "achievements",
    label: "Achievements",
    Icon: Trophy,
    ariaLabel: "Achievements",
  },
]

function ProfileTabs({
  activeTab,
  onTabChange,
}: ProfileTabsProps) {
  return (
    <div
      className="tt-profile-v2-tabs"
      role="tablist"
      aria-label="Profile sections"
    >
      {tabs.map(({ id, label, Icon, ariaLabel }) => {
        const selected = activeTab === id
        return (
          <button
            key={id}
            type="button"
            role="tab"
            id={`profile-tab-${id}`}
            aria-selected={selected}
            aria-controls={`profile-tabpanel-${id}`}
            aria-label={ariaLabel ?? label}
            className="tt-profile-v2-tab"
            onClick={() => onTabChange(id)}
          >
            <span className="hidden md:inline">{label}</span>
            <span className="inline-flex items-center justify-center md:hidden">
              <Icon
                className="h-5 w-5"
                strokeWidth={selected ? 2.25 : 1.75}
                aria-hidden
              />
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default memo(ProfileTabs)