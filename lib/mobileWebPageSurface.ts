import { MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS } from "@/lib/webAppearance/presentationRoles"

/** Phone-only page background: L0 page token (not primary card surface). */
export const MOBILE_WEB_NEUTRAL_PAGE_BG =
  "max-lg:bg-none max-lg:bg-[var(--tt-page)]"

/** Phase-1 social pages (feed, notifications): neutral phone shell, desktop gradient unchanged. */
export const MOBILE_WEB_SOCIAL_PAGE_SHELL =
  "max-lg:bg-[var(--tt-page)] max-lg:text-[color:var(--tt-text)]"

/** Full-bleed Experience screen shell (native Explore parity). */
export const MOBILE_WEB_EXPERIENCE_PAGE =
  "tt-mobile-web-page-shell flex min-h-[var(--app-viewport-height)] flex-col bg-[color:var(--tt-page)] text-[color:var(--tt-text)] lg:hidden"

/** iOS-style rounded search field under the navbar title. */
export const MOBILE_WEB_EXPERIENCE_SEARCH =
  "h-11 w-full rounded-[10px] border border-[color:color-mix(in_srgb,var(--tt-text)_12%,transparent)] bg-[color:var(--tt-surface-nested)] px-3 text-base text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-tertiary)] focus:border-[color:var(--tt-accent)] focus:outline-none focus:ring-2 focus:ring-[color:color-mix(in_srgb,var(--tt-accent)_35%,transparent)]"

/** Standard horizontal inset for phone pages (matches 12px + safe area). */
export const MOBILE_WEB_PAGE_INSET = "tt-mobile-web-page-inset"

/** Compact in-flow padding under the Phase 3A Navbar. */
export const MOBILE_WEB_PAGE_PAD =
  "max-lg:px-3 max-lg:py-3"

/** Width-safe shell for authenticated phone pages inside [data-tt-app]. */
export const MOBILE_WEB_PAGE_SHELL = "tt-mobile-web-page-shell w-full min-w-0 max-w-full"

/** L1 primary card on phone web (see `.tt-mobile-web-primary-card` in v2LegacyGlassSurfaceHierarchy.css). */
export const MOBILE_WEB_CARD_CLASS = MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS

/** Edge-to-edge feed cards on phone web; desktop cards stay rounded. */
export const MOBILE_WEB_FEED_CARD_FLUSH =
  "max-lg:rounded-none max-lg:border-x-0 max-lg:shadow-none"
