"use client"

import type { ReactNode } from "react"
import "./storyCreateV2.css"

type StoryCreateWorkspaceProps = {
  title?: string
  subtitle?: string
  editor: ReactNode
  sidePanel?: ReactNode
  footer?: ReactNode
  headerActions?: ReactNode
}

export default function StoryCreateWorkspace({
  title = "Create Story",
  subtitle = "Share a photo or short video — visible for 24 hours.",
  editor,
  sidePanel,
  footer,
  headerActions,
}: StoryCreateWorkspaceProps) {
  return (
    <div data-tt-story-create-v2 className="tt-story-create-shell">
      <div className="tt-story-create-header">
        <div className="min-w-0">
          <h2 className="tt-story-create-title">{title}</h2>
          <p className="tt-story-create-subtitle">{subtitle}</p>
        </div>
        {headerActions ? (
          <div className="flex shrink-0 items-center gap-2">{headerActions}</div>
        ) : null}
      </div>

      <div className="tt-story-create-layout">
        <div className="tt-story-create-canvas-wrap min-w-0">{editor}</div>
        {sidePanel ? (
          <aside className="tt-story-create-side-panel hidden lg:block">
            {sidePanel}
          </aside>
        ) : null}
      </div>

      {footer ? <div className="mt-1">{footer}</div> : null}
    </div>
  )
}