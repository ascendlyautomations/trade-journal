"use client"

import type { ReactNode } from "react"
import { useIsNativeIos } from "@/lib/useIsNativeIos"

/** Phone / tablet web shell. Hidden at 1024px+ and omitted in Capacitor native. */
export function MobileWebViewport({ children }: { children: ReactNode }) {
  const isNativeIos = useIsNativeIos()
  if (isNativeIos) return null
  return <div className="lg:hidden">{children}</div>
}

/** Desktop presentation (and Capacitor). Hidden below 1024px on web. */
export function DesktopWebViewport({ children }: { children: ReactNode }) {
  const isNativeIos = useIsNativeIos()
  if (isNativeIos) return <>{children}</>
  return <div className="hidden lg:block">{children}</div>
}
