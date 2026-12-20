/**
 * Mobile web social surfaces (Feed, Profile, Stories, Clips) use the coordinated
 * shell breakpoint: layout treats viewports below 1024px as phone/tablet shell.
 *
 * Touch-specific affordances may still use `max-md` (767px) where only narrow
 * phones need extra help; primary layout parity uses `max-lg`.
 */

export const MOBILE_WEB_SOCIAL_LAYOUT_PREFIX = "max-lg:" as const

/** Hide on desktop sidebar shell (≥1024px). */
export const MOBILE_WEB_SOCIAL_ONLY = "lg:hidden"

/** Desktop-only blocks inside social pages. */
export const MOBILE_WEB_SOCIAL_DESKTOP_ONLY = "hidden lg:block"