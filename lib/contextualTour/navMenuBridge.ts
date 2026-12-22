import { MOBILE_WEB_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"
import { openMobileWebHamburgerMenu } from "@/lib/mobileWebShellEvents"
import {
  hamburgerSectionForTourTarget,
  isDesktopSidebarTourTarget,
} from "./desktopNavTourTargets"
import { dispatchContextualTourSidebarPrepare } from "./sidebarBridge"
import type { ContextualTourTargetId } from "./types"

export const CONTEXTUAL_TOUR_NAV_MENU_EVENT = "tt-contextual-tour-nav-menu"

export type ContextualTourNavMenuDetail = {
  menu: "community" | "analytics" | "more"
  /** Mobile drawer: open hamburger so nav targets can measure. */
  openMobileNav?: boolean
  /** Mobile hamburger accordion section ids (see MobileWebHamburgerMenu). */
  openHamburgerSection?: string | null
}

function shouldUseMobileWebNavPrep(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(MOBILE_WEB_SHELL_MEDIA).matches
}

export function dispatchContextualTourNavMenu(
  detail: ContextualTourNavMenuDetail
): void {
  if (typeof window === "undefined") return
  const mobile = shouldUseMobileWebNavPrep()
  window.dispatchEvent(
    new CustomEvent(CONTEXTUAL_TOUR_NAV_MENU_EVENT, {
      detail: {
        ...detail,
        openMobileNav: detail.openMobileNav === true && mobile,
      },
    })
  )
  if (detail.openMobileNav && mobile) {
    openMobileWebHamburgerMenu()
  }
}

export function prepareTourNavForTarget(target: ContextualTourTargetId): void {
  const mobile = shouldUseMobileWebNavPrep()

  if (typeof window !== "undefined") {
    if (
      target === "mainTabHome" ||
      target === "dashboardPerformance" ||
      target === "dashboardAccountAndDates"
    ) {
      window.scrollTo({ top: 0, behavior: "auto" })
    }
    if (target === "dashboardGettingStarted" && mobile) {
      dispatchContextualTourNavMenu({ menu: "more", openMobileNav: true })
    }
  }

  if (isDesktopSidebarTourTarget(target)) {
    if (mobile) {
      const section = hamburgerSectionForTourTarget(target)
      dispatchContextualTourNavMenu({
        menu: "more",
        openMobileNav: true,
        openHamburgerSection: section,
      })
    } else {
      dispatchContextualTourSidebarPrepare(target)
    }
    return
  }

  switch (target) {
    case "settingsAppearance":
    case "settingsTradingRules":
      if (mobile) {
        dispatchContextualTourNavMenu({
          menu: "more",
          openMobileNav: false,
        })
      }
      break
    case "dashboardTrades":
    case "dashboardWithdrawals":
    case "dashboardCalendar":
      dispatchContextualTourNavMenu({
        menu: "analytics",
        openMobileNav: true,
        openHamburgerSection: mobile ? "journal" : null,
      })
      break
    case "feedContentFilters":
    case "feedTradeRooms":
    case "feedExplore":
      dispatchContextualTourNavMenu({
        menu: "community",
        openMobileNav: true,
        openHamburgerSection: "community",
      })
      break
    case "mainTabFeed":
    case "mainTabCreate":
    case "mainTabMessages":
    case "mainTabProfile":
      dispatchContextualTourNavMenu({ menu: "more", openMobileNav: false })
      break
    default:
      break
  }
}