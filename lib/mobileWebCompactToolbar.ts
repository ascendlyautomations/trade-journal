/** Journal routes that use an in-page toolbar instead of the global navbar (mobile shell). */
export function isMobileWebCompactToolbarRoute(
  pathname: string,
  hasSession: boolean
): boolean {
  if (!hasSession) return false
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return true
  if (pathname === "/trades") return true
  if (pathname === "/calendar") return true
  return false
}

export const MOBILE_WEB_COMPACT_TOOLBAR_CLASS = "tt-mobile-web-compact-toolbar"