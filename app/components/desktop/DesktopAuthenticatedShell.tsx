"use client"

import { useEffect, type ReactNode } from "react"
import { CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT } from "@/lib/contextualTour/sidebarBridge"
import DesktopAppSidebar from "./DesktopAppSidebar"
import DesktopAppTopBar from "./DesktopAppTopBar"
import { useEffectiveDesktopSidebar } from "@/lib/useEffectiveDesktopSidebar"
import "./desktopShell.css"

export default function DesktopAuthenticatedShell({
  children,
}: {
  children: ReactNode
}) {
  const { collapsed, setCollapsed } = useEffectiveDesktopSidebar()

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-tt-desktop-shell-active", "1")
    root.setAttribute("data-tt-sidebar-collapsed", collapsed ? "1" : "0")
    return () => {
      root.removeAttribute("data-tt-desktop-shell-active")
      root.removeAttribute("data-tt-sidebar-collapsed")
    }
  }, [collapsed])

  useEffect(() => {
    function onSidebarPrepare() {
      setCollapsed(false)
    }
    window.addEventListener(CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT, onSidebarPrepare)
    return () => {
      window.removeEventListener(
        CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT,
        onSidebarPrepare
      )
    }
  }, [setCollapsed])

  return (
    <div
      data-tt-desktop-shell-root=""
      className="flex min-h-dvh w-full min-w-0 bg-[var(--tt-page)]"
    >
      <DesktopAppSidebar
        collapsed={collapsed}
        onSetCollapsed={setCollapsed}
      />
      <div
        data-tt-desktop-content-column=""
        className="flex min-h-dvh min-w-0 flex-1 flex-col transition-[padding] duration-200 ease-out"
        style={{ paddingLeft: "var(--tt-sidebar-width)" }}
      >
        <DesktopAppTopBar />
        <div
          data-tt-desktop-main=""
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          {children}
        </div>
      </div>
    </div>
  )
}