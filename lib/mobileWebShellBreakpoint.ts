/**
 * Coordinated breakpoint for mobile web shell vs desktop authenticated sidebar.
 *
 * **Policy (Phase 1):** Use the mobile shell (top navbar, bottom tab bar, MobileWebViewport
 * layouts) below **1024px**. At **1024px and above**, authenticated users get the desktop
 * sidebar shell and desktop page layouts (`lg:` / `hidden lg:block` splits).
 *
 * Rationale: At 768–1023px, desktop journal layouts (wide grids, multi-column dashboards)
 * do not fit beside a 248px sidebar; mounting them with phone tab bar + navbar produced the
 * documented “768px hybrid”. 1024px matches Tailwind `lg` and leaves ~776px content beside
 * the expanded sidebar — enough for dashboard v2 workspace at `max-w-[1600px]` scale.
 *
 * Touch-specific affordances (44px targets, sheet dismiss) may still use `max-md` (767px)
 * where narrower phones need extra help; shell *structure* uses this breakpoint.
 */

/** `matchMedia` query: viewport uses mobile web shell (not desktop sidebar). */
export const MOBILE_WEB_SHELL_MEDIA = "(max-width: 1023px)"

/** `matchMedia` query: authenticated desktop sidebar shell. */
export const DESKTOP_APP_SHELL_MEDIA = "(min-width: 1024px)"

export const MOBILE_WEB_SHELL_MAX_WIDTH_PX = 1023

export const DESKTOP_APP_SHELL_MIN_WIDTH_PX = 1024