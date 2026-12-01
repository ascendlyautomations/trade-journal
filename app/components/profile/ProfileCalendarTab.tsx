"use client"

import Calendar from "@/app/components/Calendar"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import { memo, type ComponentProps } from "react"
import type { ProfileTradeRow } from "./profileTypes"

type ProfileCalendarTabProps = {
  canView: boolean
  loading: boolean
  trades: ProfileTradeRow[]
  isOwnProfile: boolean
}

function ProfileCalendarTab({
  canView,
  loading,
  trades,
  isOwnProfile,
}: ProfileCalendarTabProps) {
  return (
    <div className="tt-profile-v2-calendar-tab w-full min-w-0">
      {!canView ? (
        <ProfilePrivateTabMessage />
      ) : loading ? (
        <div
          className="tt-profile-v2-calendar-skeleton"
          aria-busy
          aria-label="Loading calendar"
        />
      ) : (
        <Calendar
          trades={trades as ComponentProps<typeof Calendar>["trades"]}
          showAccountFilter={false}
          showControls={false}
          showAccountIdentifiers={isOwnProfile}
          dayTradePresentation="profile"
          appearanceV2
        />
      )}
    </div>
  )
}

export default memo(ProfileCalendarTab)