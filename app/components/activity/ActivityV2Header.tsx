"use client"

import { useDesktopAppShell } from "@/lib/useDesktopAppShell"
import type { ReactNode } from "react"

type ActivityV2HeaderProps = {
  actions: ReactNode
}

export default function ActivityV2Header({ actions }: ActivityV2HeaderProps) {
  const desktopShell = useDesktopAppShell()

  return (
    <header className="flex flex-col gap-3">
      {!desktopShell ? (
        <div>
          <h1 className="tt-activity-v2-header-title">Activity</h1>
          <p className="tt-activity-v2-header-desc">
            Likes, comments, follows, and Trade Room updates.
          </p>
        </div>
      ) : (
        <p className="tt-activity-v2-header-desc max-md:hidden">
          Likes, comments, follows, and Trade Room updates.
        </p>
      )}
      {actions ? <div className="tt-activity-v2-actions">{actions}</div> : null}
    </header>
  )
}