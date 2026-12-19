"use client"

import type { ReactNode } from "react"

type ProfileV2WorkspaceProps = {
  children: ReactNode
  className?: string
}

/** Root appearance boundary for Profile Web V2 (IMP-14B). */
export function ProfileV2Workspace({
  children,
  className = "",
}: ProfileV2WorkspaceProps) {
  return (
    <div
      data-tt-profile-v2
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
      className={`tt-profile-v2-page w-full ${className}`.trim()}
    >
      {children}
    </div>
  )
}

type ProfileV2OuterProps = {
  children: ReactNode
}

export function ProfileV2Outer({ children }: ProfileV2OuterProps) {
  return <div className="tt-profile-v2-outer">{children}</div>
}

/** Bounded Option C canvas — header, statistics, tabs share this width. */
export function ProfileV2Canvas({ children }: { children: ReactNode }) {
  return (
    <div className="tt-profile-v2-canvas">
      <div className="tt-profile-v2-stack">{children}</div>
    </div>
  )
}

/** Tab body alignment (content cards may use same max width). */
export function ProfileV2TabPane({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={`tt-profile-v2-tab-pane mt-2 space-y-6 sm:mt-3 md:mt-4 ${className}`.trim()}
    >
      {children}
    </div>
  )
}