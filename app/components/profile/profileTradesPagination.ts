import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"
import { PROFILE_TAB_GALLERY_PAGE_SIZE } from "@/lib/profileTabPagination"

/** Desktop Profile Trades grid pagination. */
export const PROFILE_TRADES_PAGE_SIZE_DESKTOP = PROFILE_TAB_GALLERY_PAGE_SIZE

/** Mobile Profile Trades grid / list pagination. */
export const PROFILE_TRADES_PAGE_SIZE_MOBILE = PROFILE_TAB_GALLERY_PAGE_SIZE

/** Resolve page size at fetch time so mobile shell gets 12 without changing desktop. */
export function resolveProfileTradesPageSize(): number {
  if (typeof window === "undefined") return PROFILE_TRADES_PAGE_SIZE_DESKTOP
  return window.matchMedia(MOBILE_WEB_SHELL_MEDIA).matches
    ? PROFILE_TRADES_PAGE_SIZE_MOBILE
    : PROFILE_TRADES_PAGE_SIZE_DESKTOP
}