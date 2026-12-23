import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"
import type { ContextualTourStep, ContextualTourTargetId } from "./types"

export function isMobileWebTourShell(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(MOBILE_WEB_SHELL_MEDIA).matches
}

/** Active shell target (mobile override when set). */
export function effectiveTourTarget(
  step: ContextualTourStep
): ContextualTourTargetId | undefined {
  if (isMobileWebTourShell() && step.mobileTarget) {
    return step.mobileTarget
  }
  return step.target
}