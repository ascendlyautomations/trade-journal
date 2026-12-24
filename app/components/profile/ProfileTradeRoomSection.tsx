"use client"

type ProfileTradeRoomSectionProps = {
  isOwnProfile: boolean
  hasRoom: boolean
  canShowVisitorRoomCta: boolean
  onCreateRoom: () => void
  onViewRoom: () => void
}

export default function ProfileTradeRoomSection({
  isOwnProfile,
  hasRoom,
  canShowVisitorRoomCta,
  onCreateRoom,
  onViewRoom,
}: ProfileTradeRoomSectionProps) {
  if (isOwnProfile) {
    if (hasRoom) {
      return (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <button
            type="button"
            onClick={onViewRoom}
            data-tt-tour-target="profileTradeRoom"
            data-tt-tour-prefer="compact"
            className="tt-profile-v2-trade-room-btn"
          >
            View Trade Room
          </button>
        </div>
      )
    }

    return (
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        <button
          type="button"
          onClick={onCreateRoom}
          data-tt-tour-target="profileTradeRoom"
          data-tt-tour-prefer="compact"
          className="tt-profile-v2-trade-room-btn"
        >
          Create Trade Room
        </button>
      </div>
    )
  }

  if (!canShowVisitorRoomCta) return null

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
      <button
        type="button"
        onClick={onViewRoom}
        data-tt-tour-target="profileTradeRoom"
        data-tt-tour-prefer="compact"
        className="tt-profile-v2-trade-room-btn"
      >
        View Trade Room
      </button>
    </div>
  )
}