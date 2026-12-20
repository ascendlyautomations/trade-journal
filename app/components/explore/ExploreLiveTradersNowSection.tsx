"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import type { ExploreLiveTraderNow } from "@/lib/exploreLiveTradersNowClient"
import { buildTradeRoomHref } from "@/lib/notificationsDisplay"
import { profilePath } from "@/lib/profileRoutes"
import {
  EXPLORE_V2_DISCOVERY_CARD_CLASS,
  EXPLORE_V2_PANEL_CLASS,
  EXPLORE_V2_SECTION_SUB_CLASS,
  EXPLORE_V2_SECTION_TITLE_CLASS,
} from "@/lib/exploreUi"

type Props = {
  items: ExploreLiveTraderNow[]
  loading: boolean
  error: string | null
  onRetry: () => void
}

export default function ExploreLiveTradersNowSection({
  items,
  loading,
  error,
  onRetry,
}: Props) {
  if (!loading && !error && items.length === 0) {
    return null
  }

  return (
    <section className={EXPLORE_V2_PANEL_CLASS}>
      <div className="tt-explore-v2-section-head mb-3">
        <h2 className={EXPLORE_V2_SECTION_TITLE_CLASS}>Live Traders Now</h2>
        <p className={EXPLORE_V2_SECTION_SUB_CLASS}>
          Public livestreams happening in Trade Rooms
        </p>
      </div>

      {loading ? (
        <div className="flex gap-2.5 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-[148px] w-[168px] shrink-0 animate-pulse rounded-[10px] bg-[color:var(--tt-surface-hover)]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-start gap-2 py-2">
          <p className="text-sm text-[color:var(--tt-text-muted,#c0cad6)]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="tt-explore-v2-primary-btn"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="tt-mobile-web-hscroll -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
          {items.map((item) => {
            const displayName =
              item.broadcasterDisplayName?.trim() ||
              item.broadcasterUsername?.trim() ||
              "Trader"
            const username = item.broadcasterUsername?.trim()
            const roomHref = item.roomSlug
              ? buildTradeRoomHref(item.roomSlug, { live: true })
              : `/community?room=${encodeURIComponent(item.roomId)}&live=1`
            const profileHref = profilePath({
              id: item.broadcasterUserId,
              username: item.broadcasterUsername ?? undefined,
            })
            return (
              <article
                key={item.broadcastSessionId}
                className={`relative flex w-[168px] shrink-0 flex-col ${EXPLORE_V2_DISCOVERY_CARD_CLASS} tt-explore-v2-discovery-card--compact`}
              >
                <span className="absolute right-2 top-2 rounded-full bg-red-500/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Live
                </span>
                <Link href={profileHref} prefetch={false} className="min-w-0">
                  <ProfileAvatarImg
                    src={item.broadcasterAvatarUrl}
                    className="h-[52px] w-[52px]"
                  />
                  <p className="mt-2 truncate pr-10 text-[13px] font-semibold text-[color:var(--tt-text,#f0f3f6)]">
                    {displayName}
                  </p>
                  {username ? (
                    <p className="truncate text-[11px] text-[color:var(--tt-text-muted,#c0cad6)]">
                      @{username}
                    </p>
                  ) : null}
                </Link>
                <p className="mt-1 line-clamp-2 text-[11px] font-medium text-[color:var(--tt-text,#f0f3f6)]">
                  {item.streamTitle?.trim() || item.roomName}
                </p>
                {item.streamTitle?.trim() ? (
                  <p className="line-clamp-1 text-[10px] text-[color:var(--tt-text-tertiary,#a8b3c2)]">
                    {item.roomName}
                  </p>
                ) : null}
                {typeof item.viewerCount === "number" ? (
                  <p className="mt-1 text-[11px] text-[color:var(--tt-text-tertiary,#a8b3c2)]">
                    {item.viewerCount} watching
                  </p>
                ) : null}
                <Link
                  href={roomHref}
                  className="tt-v2-btn-primary tt-explore-v2-action-btn mt-2 block w-full py-1.5 text-center text-[12px] font-semibold"
                >
                  Watch
                </Link>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
