import type { ReactNode } from "react"
import {
  AUTH_LOADING_PAGE_SURFACE_CLASS,
  AUTH_LOADING_VIEWPORT_MIN_CLASS,
} from "@/lib/authenticatedLoadingShell"
import { AUTH_UTILITY_PAGE_PAD_CLASS } from "@/lib/authenticatedUtilityPageShell"
import "../../utilityDesktopTheme.css"

export function UtilityRouteLoadingShell({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      aria-busy="true"
      className={`tt-phase4-dark tt-auth-utility-page ${AUTH_LOADING_PAGE_SURFACE_CLASS} ${AUTH_LOADING_VIEWPORT_MIN_CLASS} ${AUTH_UTILITY_PAGE_PAD_CLASS} ${className}`}
    >
      {children}
    </div>
  )
}