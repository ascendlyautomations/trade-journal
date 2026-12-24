/**
 * Web navigation chrome — semantic theme classes (Phase 2).
 * Shared by app Navbar and PublicNavbar shell styling.
 */

export const NAV_CHROME_FIXED_ROOT =
  "fixed left-0 top-0 z-[9999] w-full bg-chrome pt-[var(--safe-area-top)] text-chrome-foreground"

export const NAV_CHROME_BAR =
  "flex h-16 w-full shrink-0 items-center border-b border-chrome-border bg-chrome max-md:h-11"

/** Marketing public nav uses a subtler header rule (was border-white/5). */
export const NAV_CHROME_BAR_SUBTLE_BORDER =
  "flex h-16 w-full shrink-0 items-center border-b border-border-subtle bg-chrome"

export const NAV_CHROME_MOBILE_SCROLL =
  "min-h-0 flex-1 overflow-y-auto overscroll-y-contain border-t border-chrome-border bg-chrome md:hidden"

export const NAV_PUBLIC_MOBILE_MENU =
  "max-h-[calc(100dvh-var(--app-header-offset))] w-full overflow-y-auto overscroll-y-contain border-t border-border-subtle bg-chrome md:hidden"

export const NAV_ITEM_ACTIVE = "bg-accent-soft text-info"

export const NAV_ITEM_INACTIVE =
  "text-foreground-secondary hover:text-chrome-foreground"

export const NAV_ITEM_INACTIVE_HOVER_SURFACE =
  "text-foreground-secondary hover:bg-surface-elevated"

export const NAV_ITEM_MUTED_HOVER_SURFACE =
  "text-muted-foreground hover:bg-surface-elevated"

export const NAV_LINK_SECONDARY_HOVER_ACCENT =
  "text-foreground-secondary hover:text-nav-link-hover"

export const NAV_DROPDOWN_PANEL =
  "absolute top-full z-[9999] mt-2 w-56 rounded border border-border bg-surface-secondary shadow-lg"

/** Legacy Navbar account menu (absolute under trigger). */
export const NAV_ACCOUNT_DROPDOWN_PANEL =
  "absolute right-0 top-full z-50 mt-2 w-52 rounded-lg border border-border bg-surface-secondary py-1.5 shadow-lg"

/** Portaled shell account menu (desktop top bar). */
export const NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL =
  "fixed z-[10070] min-w-[12.5rem] overflow-hidden rounded-lg border border-border bg-surface-secondary py-1.5 shadow-elevated"

export const NAV_ACCOUNT_MENU_ITEM =
  "flex w-full min-h-[2.25rem] items-center gap-2.5 px-3 py-2 text-left text-sm text-foreground transition hover:bg-surface-elevated focus:outline-none focus-visible:bg-surface-elevated focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"

export const NAV_ACCOUNT_MENU_ITEM_DANGER =
  "flex w-full min-h-[2.25rem] items-center gap-2.5 px-3 py-2 text-left text-sm text-negative transition hover:bg-negative-soft focus:outline-none focus-visible:bg-negative-soft focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"

export const NAV_ACCOUNT_MENU_ICON =
  "h-4 w-4 shrink-0 text-muted-foreground"

export const NAV_ACCOUNT_MENU_ICON_DANGER =
  "h-4 w-4 shrink-0 text-negative"

export const NAV_ACCOUNT_TRIGGER =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-secondary p-0 transition hover:bg-surface-elevated focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring aria-expanded:ring-2 aria-expanded:ring-focus-ring"

export const NAV_MENU_ROW =
  "w-full px-4 py-2 text-left text-sm hover:bg-surface-elevated"

export const NAV_MENU_ROW_DESTRUCTIVE =
  "w-full px-4 py-2 text-left text-sm text-destructive hover:bg-negative-soft"

export const NAV_DIVIDER = "mx-2 border-t border-border"

/** Compact palette swatches in the account appearance submenu. */
export const NAV_ACCOUNT_APPEARANCE_SWATCHES =
  "mt-1 flex gap-0.5"

export const NAV_ACCOUNT_APPEARANCE_SWATCH =
  "h-2.5 w-2.5 shrink-0 rounded-sm border border-black/15"

export const NAV_ACCOUNT_APPEARANCE_CHECK_SLOT =
  "flex h-4 w-4 shrink-0 items-center justify-center text-foreground"

export const NAV_SECTION_LABEL =
  "text-[10px] font-medium uppercase tracking-wide text-muted-foreground"

export const NAV_UNREAD_BADGE =
  "rounded-full bg-destructive px-1.5 py-0.5 text-xs tabular-nums text-destructive-foreground"

export const NAV_UNREAD_BADGE_ABSOLUTE =
  "absolute -right-2 -top-1 min-w-[1.25rem] rounded-full bg-destructive px-1.5 py-0.5 text-center text-xs tabular-nums text-destructive-foreground"

export const NAV_CTA_PRIMARY =
  "rounded bg-accent text-sm font-medium text-accent-foreground transition hover:bg-accent-hover"

export const NAV_CTA_PRIMARY_MD =
  "inline-flex shrink-0 rounded bg-accent px-4 py-1.5 text-sm font-medium text-accent-foreground transition hover:bg-accent-hover"

export const NAV_SKELETON_PULSE = "animate-pulse rounded-full bg-surface-elevated"
