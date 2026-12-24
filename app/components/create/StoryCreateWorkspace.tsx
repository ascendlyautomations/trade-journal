"use client"

import type { ReactNode } from "react"
import "./storyCreateV2.css"

type StoryCreateWorkspaceProps = {
  editor: ReactNode
  sidePanel?: ReactNode
  footer?: ReactNode
  hideHeader?: boolean
}

export default function StoryCreateWorkspace({
  editor,
  sidePanel,
  footer,
  hideHeader = false,
}: StoryCreateWorkspaceProps) {
  return (
    <div data-tt-story-create-v2 className="tt-story-create-shell">
      <div className="tt-story-create-layout">
        {sidePanel ? (
          <aside className="tt-story-create-side-panel min-w-0">{sidePanel}</aside>
        ) : null}
        <div className="tt-story-create-canvas-wrap min-w-0">{editor}</div>
      </div>

      {footer ? <div>{footer}</div> : null}
    </div>
  )
}