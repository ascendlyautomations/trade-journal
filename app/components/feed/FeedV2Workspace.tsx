"use client"

import type { ReactNode, RefObject } from "react"

type FeedV2WorkspaceProps = {
  columnRef: RefObject<HTMLDivElement | null>
  phoneClipsImmersive: boolean
  isNativeIos: boolean
  rail: ReactNode
  railEligible: boolean
  children: ReactNode
}

/**
 * Presentation-only layout shell (Option C). Data and handlers stay on the route.
 */
export default function FeedV2Workspace({
  columnRef,
  phoneClipsImmersive,
  isNativeIos,
  rail,
  railEligible,
  children,
}: FeedV2WorkspaceProps) {
  const columnInnerClass = [
    "tt-feed-v2-column-inner",
    isNativeIos
      ? "px-4"
      : phoneClipsImmersive
        ? "max-md:h-[var(--app-viewport-height)] max-md:px-0 max-md:py-0 max-md:pb-0"
        : "max-md:px-0 max-md:py-3 max-md:pb-4",
  ].join(" ")

  const workspaceClass = [
    "tt-feed-v2-workspace",
    isNativeIos
      ? "w-full max-w-xl"
      : phoneClipsImmersive
        ? "max-md:h-full max-md:max-w-none"
        : "",
  ]
    .filter(Boolean)
    .join(" ")

  const mainClass = [
    "tt-feed-v2-main",
    "tt-feed-v2-timeline-stack",
    isNativeIos
      ? "w-full"
      : phoneClipsImmersive
        ? "max-md:flex max-md:h-full max-md:flex-col max-md:space-y-0 max-md:gap-0"
        : "max-md:gap-0",
  ]
    .filter(Boolean)
    .join(" ")

  const railHidden = !railEligible || isNativeIos

  return (
    <div
      ref={columnRef}
      data-tt-feed-column
      className={`tt-feed-v2-column w-full min-w-0 ${columnInnerClass}`}
    >
      <div data-tt-feed-workspace className={workspaceClass}>
        <div data-tt-feed-main className={mainClass}>
          {children}
        </div>
        {rail ? (
          <aside
            data-tt-feed-rail
            className={`tt-feed-v2-rail shrink-0${
              railHidden ? " tt-feed-v2-rail--hidden" : ""
            }`}
            aria-hidden={railHidden ? true : undefined}
          >
            {rail}
          </aside>
        ) : null}
      </div>
    </div>
  )
}