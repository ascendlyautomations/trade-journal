"use client"

import { useLayoutEffect } from "react"
import { usePathname } from "next/navigation"
import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
} from "@/lib/webAppearance"

/** Re-applies appearance on client navigations, before the browser paints. */
export default function WebAppearanceController() {
  const pathname = usePathname()

  useLayoutEffect(() => {
    applyWebAppearanceForPath(pathname)
    const onAppearanceChange = () => applyWebAppearanceForPath(pathname)
    window.addEventListener(WEB_APPEARANCE_CHANGE_EVENT, onAppearanceChange)
    return () =>
      window.removeEventListener(WEB_APPEARANCE_CHANGE_EVENT, onAppearanceChange)
  }, [pathname])

  return null
}
