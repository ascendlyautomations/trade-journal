"use client"

import { useDesktopAppShell } from "@/lib/useDesktopAppShell"

export default function ActivityV2Header() {
  const desktopShell = useDesktopAppShell()

  if (desktopShell) return null

  return (
    <header>
      <h1 className="tt-activity-v2-header-title">Activity</h1>
    </header>
  )
}