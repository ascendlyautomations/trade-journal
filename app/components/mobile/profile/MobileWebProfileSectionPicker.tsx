"use client"

import { memo, type ComponentType } from "react"
import type { ProfileTab } from "@/app/components/profile/ProfileTabs"
import { MOBILE_WEB_PROFILE_TAB_ORDER } from "@/lib/profileTabStrip"
import {
  BarChart3,
  Calendar,
  LayoutGrid,
  PlaySquare,
  TrendingUp,
  Trophy,
} from "lucide-react"

type MobileWebProfileSectionPickerProps = {
  activeTab: ProfileTab
  onTabChange: (tab: ProfileTab) => void
}

const TAB_META: Record<
  ProfileTab,
  {
    label: string
    Icon: ComponentType<{ className?: string; strokeWidth?: number }>
  }
> = {
  trades: { label: "Trades", Icon: TrendingUp },
  reels: { label: "Clips", Icon: PlaySquare },
  posts: { label: "Posts", Icon: LayoutGrid },
  stats: { label: "Stats", Icon: BarChart3 },
  calendar: { label: "Calendar", Icon: Calendar },
  achievements: { label: "Achievements", Icon: Trophy },
}

function MobileWebProfileSectionPicker({
  activeTab,
  onTabChange,
}: MobileWebProfileSectionPickerProps) {
  return (
    <div
      className="tt-profile-v2-mobile-tablist tt-mobile-web-hscroll -mx-1 px-1"
      role="tablist"
      aria-label="Profile sections"
    >
      <div className="flex min-w-min items-stretch justify-start gap-0.5 px-1">
      {MOBILE_WEB_PROFILE_TAB_ORDER.map((id) => {
        const { label, Icon } = TAB_META[id]
        const selected = activeTab === id
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={label}
            onClick={() => onTabChange(id)}
            className="tt-profile-v2-mobile-tab relative flex min-h-11 w-14 shrink-0 items-center justify-center sm:w-16"
          >
            <Icon
              className="h-5 w-5"
              strokeWidth={selected ? 2.25 : 1.75}
              aria-hidden
            />
            {selected ? (
              <span className="tt-profile-v2-mobile-tab-indicator" aria-hidden />
            ) : null}
          </button>
        )
      })}
      </div>
    </div>
  )
}

export default memo(MobileWebProfileSectionPicker)
