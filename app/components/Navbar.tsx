"use client"

import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from "react"
import { createPortal } from "react-dom"
import { supabase } from "../../lib/supabaseClient"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useUserProfile } from "../../lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { getAdminCheckResultForUser } from "../../lib/adminUsers"
import { fetchTotalUnreadMessageCount } from "../../lib/messageUnread"
import { useSocialNotificationUnreadCount } from "@/lib/useSocialNotificationUnreadCount"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { MESSAGING_DM_UNREAD_LOCAL_PATCH } from "@/lib/backendV2/messagingInboxLocalPatch.ts"
import {
  getSessionBadges,
  getSessionIsAdmin,
  patchSessionBadges,
  subscribeSessionBootstrapCache,
} from "@/lib/backendV2/sessionBootstrapCache.ts"
import { profilePath } from "../../lib/profileRoutes"
import { prefetchCriticalAppRoutes } from "../../lib/routePrefetch"
import { scheduleDeferredWork } from "../../lib/scheduleDeferredWork"
import { ProfileAvatarImg } from "./SafeProfileAvatar"
import UserReviewModal from "./beta/UserReviewModal"
import BugReportModal from "./BugReportModal"
import GettingStartedMobileEntry from "./GettingStartedMobileEntry"
import { isDemoUserId } from "@/lib/demo/constants"
import { isAuthenticatedAppUser } from "@/lib/marketingAccess"
import {
  exitGuestExplore,
  isGuestExploreViewer,
  showcaseProfilePath,
} from "@/lib/guestExplore"
import { exitDemoMode, isDemoModeActive, disableDemoMode, subscribeDemoModeChanges } from "@/lib/demo/demoMode"
import { isDemoSupabaseBlocked } from "@/lib/demo/demoSupabaseGuard"
import { isStandaloneFlowRoute } from "@/lib/authRoutes"
import { clearSignupFlow } from "@/lib/signupFlow"
import { NAVBAR_BRAND_LINK_CLASS } from "@/lib/navbarBrand"
import "./navbarDesktopTheme.css"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import {
  DESKTOP_NAV_MORE_DISPLAY_ORDER,
  useDesktopNavOverflow,
  type DesktopNavOverflowId,
} from "@/app/components/useDesktopNavOverflow"
import { useEarlyAccessPromotion } from "@/lib/useEarlyAccessPromotion"
import { isNativeIos } from "@/lib/nativePlatform"
import { NATIVE_IOS_OPEN_APP_MENU_EVENT } from "@/lib/nativeIosAppMenu"
import {
  CONTEXTUAL_TOUR_NAV_MENU_EVENT,
  type ContextualTourNavMenuDetail,
} from "@/lib/contextualTour/navMenuBridge"
import { useMobileAutoHideNavbar } from "@/app/components/useMobileAutoHideNavbar"
import CreateHubMenu from "@/app/components/create/CreateHubMenu"
import MobileWebHamburgerMenu, {
  MobileWebHamburgerHeader,
} from "@/app/components/mobile/MobileWebHamburgerMenu"
import MobileWebShellNavActions from "@/app/components/mobile/MobileWebShellNavActions"
import { resolveMobileWebHamburgerSection } from "@/lib/mobileWebHamburger"
import { buildMobileWebNavSections } from "@/lib/mobileWebNavConfig"
import { isMobileWebCompactToolbarRoute } from "@/lib/mobileWebCompactToolbar"
import { publishMobileWebHamburgerOpen } from "@/lib/mobileWebHamburgerOpen"
import {
  MOBILE_WEB_TOGGLE_HAMBURGER_EVENT,
  type MobileWebHamburgerToggleDetail,
} from "@/lib/mobileWebShellEvents"
import {
  backMobileWebHamburgerHistoryState,
  pushMobileWebHamburgerHistoryState,
  stripMobileWebHamburgerHistoryState,
} from "@/lib/mobileWebHamburgerHistory"
import {
  isMobileWebMessageThreadPath,
  MOBILE_WEB_HIDE_NAVBAR_CLASS,
  openMobileWebCompose,
  resolveMobileWebNavChrome,
} from "@/lib/mobileWebTabBar"
import { followMobileWebBack } from "@/lib/mobileWebInAppHistory"
import { useMaxMdViewport } from "@/lib/useMaxMdViewport"
import {
  getMobileWebTradeTitle,
  subscribeMobileWebTradeTitle,
} from "@/lib/mobileWebTradeTitle"
import {
  emitMobileWebSettingsSectionBack,
  getSettingsShellTitle,
  subscribeSettingsShellTitle,
} from "@/lib/settings/settingsShellTitle"
import {
  isMobileWebClipsImmersive,
  subscribeMobileWebClipsImmersive,
} from "@/lib/mobileWebClips"
import { Calendar, ChevronLeft, PenSquare, Search, Settings } from "lucide-react"
import {
  NAV_ACCOUNT_DROPDOWN_PANEL,
  NAV_CHROME_BAR,
  NAV_CHROME_FIXED_ROOT,
  NAV_CHROME_MOBILE_SCROLL,
  NAV_CTA_PRIMARY,
  NAV_CTA_PRIMARY_MD,
  NAV_DIVIDER,
  NAV_DROPDOWN_PANEL,
  NAV_ITEM_ACTIVE,
  NAV_ITEM_INACTIVE,
  NAV_ITEM_INACTIVE_HOVER_SURFACE,
  NAV_ITEM_MUTED_HOVER_SURFACE,
  NAV_LINK_SECONDARY_HOVER_ACCENT,
  NAV_MENU_ROW,
  NAV_MENU_ROW_DESTRUCTIVE,
  NAV_SECTION_LABEL,
  NAV_SKELETON_PULSE,
  NAV_UNREAD_BADGE,
  NAV_UNREAD_BADGE_ABSOLUTE,
} from "@/lib/navChromeStyles"

export default function Navbar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isStandalone = isStandaloneFlowRoute(pathname)

  const { user, profile, loading, membershipReconciling } = useUserProfile()
  const { enabled: earlyAccessPromotionEnabled } =
    useEarlyAccessPromotion()
  const profileHref =
    profile != null
      ? profilePath(profile)
      : user?.id
        ? profilePath({ id: user.id })
        : null
  const profileChromePending = !!user && loading && !profile

  const [isOpen, setIsOpen] = useState(false)
  const [openSection, setOpenSection] = useState<string | null>(null)
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [moreSubmenu, setMoreSubmenu] = useState<string | null>(null)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [reviewModalOpen, setReviewModalOpen] = useState(false)
  const [bugReportModalOpen, setBugReportModalOpen] = useState(false)
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0)
  const { count: unreadCount, refresh: refreshSocialUnread } =
    useSocialNotificationUnreadCount(user?.id)
  const [isAdmin, setIsAdmin] = useState(false)
  const [hasFetchedNotifications, setHasFetchedNotifications] = useState(false)
  const [hasFetchedMessages, setHasFetchedMessages] = useState(false)
  const [hasFetchedAdmin, setHasFetchedAdmin] = useState(false)
  const [mounted, setMounted] = useState(false)

  const router = useRouter()
  const isHomePage = pathname === "/"
  const isAuthenticatedUser = isAuthenticatedAppUser(user)
  const isExploreViewer = isGuestExploreViewer(user)
  const [demoActive, setDemoActive] = useState(false)
  const showMobileNav = !!user || demoActive
  const showReturnToApp = isAuthenticatedUser && isHomePage
  const returnToAppButtonClassName = isHomePage
    ? `inline-flex w-fit shrink-0 items-center whitespace-nowrap ${NAV_CTA_PRIMARY_MD}`
    : `hidden w-fit shrink-0 items-center whitespace-nowrap md:inline-flex ${NAV_CTA_PRIMARY_MD}`
  const isActive = (path: string) => pathname === path
  const isGroupActive = (paths: string[]) =>
    paths.some((p) => pathname.startsWith(p))
  const isMessagesSectionActive =
    pathname === "/messages" || pathname.startsWith("/messages/")

  function handleLogoClick(e: ReactMouseEvent<HTMLAnchorElement>) {
    e.preventDefault()
    setIsOpen(false)
    setActiveMenu(null)
    setMoreSubmenu(null)
    setAccountMenuOpen(false)
    if (isExploreViewer) {
      void exitGuestExplore()
      setUnreadMessagesCount(0)
      router.push("/")
      return
    }
    if (isDemoModeActive()) {
      exitDemoMode()
      setUnreadMessagesCount(0)
    }
    router.push("/")
  }

  const handleReturnToApp = useCallback(
    (e: ReactMouseEvent<HTMLButtonElement>) => {
      e.preventDefault()
      setIsOpen(false)
      setActiveMenu(null)
      setMoreSubmenu(null)
      setAccountMenuOpen(false)
      if (isExploreViewer) {
        router.push(showcaseProfilePath())
        return
      }
      if (isDemoModeActive()) {
        exitDemoMode()
      }
      router.push("/dashboard")
    },
    [router, isExploreViewer]
  )

  const handleSignOut = useCallback(async () => {
    setIsOpen(false)
    setActiveMenu(null)
    setMoreSubmenu(null)
    setAccountMenuOpen(false)
    const { webAppSignOut } = await import("@/lib/webAppSignOut")
    await webAppSignOut(router, user)
  }, [router, user])

  useEffect(() => {
    const syncDemo = () => setDemoActive(isDemoModeActive())
    syncDemo()
    return subscribeDemoModeChanges(syncDemo)
  }, [])

  useEffect(() => {
    setMounted(true)
  }, [])

  // Capacitor iOS only: open this hamburger as the secondary "More" menu.
  useEffect(() => {
    if (!isNativeIos()) return
    const onOpen = () => {
      setActiveMenu(null)
      setAccountMenuOpen(false)
      setMoreSubmenu(null)
      setIsOpen(true)
    }
    window.addEventListener(NATIVE_IOS_OPEN_APP_MENU_EVENT, onOpen)
    return () => window.removeEventListener(NATIVE_IOS_OPEN_APP_MENU_EVENT, onOpen)
  }, [])

  const mobileMenuOpen = isOpen && showMobileNav
  const hamburgerWasOpenRef = useRef(false)
  useEffect(() => {
    if (isNativeIos()) {
      hamburgerWasOpenRef.current = isOpen
      return
    }
    if (isOpen && !hamburgerWasOpenRef.current) {
      setOpenSection(resolveMobileWebHamburgerSection(pathname))
    }
    hamburgerWasOpenRef.current = isOpen
  }, [isOpen, pathname])
  const forceNavbarVisible =
    mobileMenuOpen ||
    Boolean(activeMenu) ||
    accountMenuOpen ||
    reviewModalOpen ||
    bugReportModalOpen

  const mobileNavbarHidden = useMobileAutoHideNavbar({
    forceVisible: forceNavbarVisible || !isNativeIos(),
    resetKey: pathname,
  })
  useSyncExternalStore(
    subscribeMobileWebTradeTitle,
    getMobileWebTradeTitle,
    () => null
  )
  useSyncExternalStore(
    subscribeSettingsShellTitle,
    getSettingsShellTitle,
    () => null
  )
  const phoneClipsImmersive = useSyncExternalStore(
    subscribeMobileWebClipsImmersive,
    isMobileWebClipsImmersive,
    () => false
  )
  const phoneWebNavChrome =
    !isNativeIos()
      ? resolveMobileWebNavChrome(pathname, searchParams.toString(), {
          dashboardCompactToolbar:
            Boolean(user) &&
            (pathname === "/dashboard" || pathname.startsWith("/dashboard/")),
          tradesCompactToolbar: Boolean(user) && pathname === "/trades",
          calendarCompactToolbar: Boolean(user) && pathname === "/calendar",
        })
      : null
  const hidePhoneWebNavbar =
    !isNativeIos() &&
    (isMobileWebMessageThreadPath(pathname) ||
      phoneClipsImmersive ||
      isMobileWebCompactToolbarRoute(pathname, Boolean(user) || demoActive))
  const showPhoneWebShellNav =
    !isNativeIos() && showMobileNav && !hidePhoneWebNavbar
  const showPhoneWebShellBell =
    Boolean(user) &&
    phoneWebNavChrome?.showBell !== false &&
    !isHomePage

  useModalScrollLock(mobileMenuOpen)

  const navRef = useRef<HTMLDivElement>(null)
  const badgeText = (count: number) => (count > 99 ? "99+" : String(count))

  useEffect(() => {
    function onTourNavMenu(event: Event) {
      const detail = (event as CustomEvent<ContextualTourNavMenuDetail>).detail
      if (!detail?.menu) return
      if (detail.openMobileNav) setIsOpen(true)
      if (detail.openHamburgerSection) {
        setOpenSection(detail.openHamburgerSection)
      }
      setActiveMenu(detail.menu)
      setMoreSubmenu(detail.menu === "community" ? "community" : null)
      setAccountMenuOpen(false)
    }
    window.addEventListener(CONTEXTUAL_TOUR_NAV_MENU_EVENT, onTourNavMenu)
    return () => {
      window.removeEventListener(CONTEXTUAL_TOUR_NAV_MENU_EVENT, onTourNavMenu)
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle(
      MOBILE_WEB_HIDE_NAVBAR_CLASS,
      hidePhoneWebNavbar
    )
    return () => {
      document.documentElement.classList.remove(MOBILE_WEB_HIDE_NAVBAR_CLASS)
    }
  }, [hidePhoneWebNavbar])

  useEffect(() => {
    if (isNativeIos()) return
    const onToggleHamburger = (event: Event) => {
      const detail = (event as CustomEvent<MobileWebHamburgerToggleDetail>).detail
      setIsOpen((prev) => {
        if (detail?.open === true) return true
        if (detail?.open === false) return false
        return !prev
      })
    }
    window.addEventListener(MOBILE_WEB_TOGGLE_HAMBURGER_EVENT, onToggleHamburger)
    return () => {
      window.removeEventListener(
        MOBILE_WEB_TOGGLE_HAMBURGER_EVENT,
        onToggleHamburger
      )
    }
  }, [])

  useEffect(() => {
    publishMobileWebHamburgerOpen(mobileMenuOpen)
    return () => {
      if (!mobileMenuOpen) publishMobileWebHamburgerOpen(false)
    }
  }, [mobileMenuOpen])

  useEffect(() => {
    if (isNativeIos()) return
    setIsOpen(false)
    setOpenSection(null)
  }, [pathname])

  useEffect(() => {
    if (isNativeIos() || !showMobileNav || !isOpen) return
    pushMobileWebHamburgerHistoryState()
    const onPopState = () => {
      setIsOpen(false)
      setOpenSection(null)
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [isOpen, showMobileNav])

  // CLOSE ON OUTSIDE CLICK (nav + slide menu + desktop dropdowns)
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const el = e.target as HTMLElement | null
      if (!el) return

      if (el.closest("[data-native-ios-bottom-nav]")) {
        return
      }

      if (el.closest("[data-tt-mobile-web-shell-nav-actions]")) {
        return
      }

      if (el.closest(".tt-mobile-web-hamburger-panel")) {
        return
      }

      if (navRef.current && !navRef.current.contains(el)) {
        setActiveMenu(null)
        setMoreSubmenu(null)
        setAccountMenuOpen(false)
        setIsOpen(false)
        setOpenSection(null)
        return
      }

      if (!el.closest(".profile-menu")) {
        setAccountMenuOpen(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const fetchUnreadMessages = useCallback(async () => {
    if (!user?.id) return
    if (isBackendV2Enabled("session")) {
      const badges = getSessionBadges(user.id)
      if (badges) {
        setUnreadMessagesCount(badges.dm_unread)
        return
      }
    }
    const count = await fetchTotalUnreadMessageCount(user.id)
    setUnreadMessagesCount(count)
    if (isBackendV2Enabled("session")) {
      patchSessionBadges(user.id, { dm_unread: count })
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const activity = unreadCount ?? 0
    const messages = unreadMessagesCount ?? 0
    void import("@/lib/nativeIosPush").then(({ setNativeIosBadgeCount }) => {
      void setNativeIosBadgeCount(activity + messages)
    })
  }, [user?.id, unreadCount, unreadMessagesCount])

  useEffect(() => {
    const onMessagesRefresh = () => {
      if (
        isBackendV2Enabled("messageThreads") ||
        isBackendV2Enabled("messages")
      ) {
        return
      }
      void fetchUnreadMessages()
    }
    window.addEventListener("tj-unread-messages-refresh", onMessagesRefresh)
    return () => {
      window.removeEventListener("tj-unread-messages-refresh", onMessagesRefresh)
    }
  }, [fetchUnreadMessages])

  useEffect(() => {
    const onLocalDmUnread = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string; dmUnread?: number }>)
        .detail
      if (!user?.id || detail?.userId !== user.id) return
      if (typeof detail.dmUnread !== "number") return
      setUnreadMessagesCount(detail.dmUnread)
      if (isBackendV2Enabled("session")) {
        patchSessionBadges(user.id, { dm_unread: detail.dmUnread })
      }
    }
    window.addEventListener(MESSAGING_DM_UNREAD_LOCAL_PATCH, onLocalDmUnread)
    return () => {
      window.removeEventListener(MESSAGING_DM_UNREAD_LOCAL_PATCH, onLocalDmUnread)
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || loading || membershipReconciling) return

    let cancelled = false

    const applyBadgesFromSession = () => {
      if (!isBackendV2Enabled("session") || !user?.id) return false
      const badges = getSessionBadges(user.id)
      if (!badges) return false
      setUnreadMessagesCount(badges.dm_unread)
      setHasFetchedNotifications(true)
      setHasFetchedMessages(true)
      return true
    }

    // Session RPC already owns initial badge counts — do not re-fetch on paint.
    if (applyBadgesFromSession()) {
      return
    }

    // Bootstrap may still be in-flight while loading=false from cache paint.
    // Session ON: wait for cache only — never REST-duplicate badge stack.
    if (isBackendV2Enabled("session")) {
      const unsub = subscribeSessionBootstrapCache(() => {
        if (!cancelled) applyBadgesFromSession()
      })
      return () => {
        cancelled = true
        unsub()
      }
    }

    scheduleDeferredWork(() => {
      if (!cancelled) setHasFetchedNotifications(true)

      void (async () => {
        await fetchUnreadMessages()
        if (!cancelled) setHasFetchedMessages(true)
      })()
    })

    return () => {
      cancelled = true
    }
  }, [user?.id, loading, membershipReconciling, fetchUnreadMessages])

  useEffect(() => {
    if (!user?.id || loading || membershipReconciling) return
    prefetchCriticalAppRoutes(router, pathname ?? undefined)
  }, [user?.id, loading, membershipReconciling, router, pathname])

  useEffect(() => {
    if (!user?.id || loading || membershipReconciling) {
      if (!user?.id) {
        setIsAdmin(false)
        setHasFetchedAdmin(false)
      }
      return
    }

    if (isDemoUserId(user.id)) {
      setIsAdmin(false)
      setHasFetchedAdmin(true)
      return
    }

    let cancelled = false

    const applyAdminFromSession = () => {
      if (!isBackendV2Enabled("session") || !user?.id) return false
      const fromSession = getSessionIsAdmin(user.id)
      if (fromSession === null) return false
      setIsAdmin(fromSession)
      setHasFetchedAdmin(true)
      return true
    }

    // Session owns is_admin — do not REST-duplicate admin_users on paint.
    if (applyAdminFromSession()) {
      return
    }

    if (isBackendV2Enabled("session")) {
      const unsub = subscribeSessionBootstrapCache(() => {
        if (!cancelled) applyAdminFromSession()
      })
      return () => {
        cancelled = true
        unsub()
      }
    }

    scheduleDeferredWork(() => {
      void (async () => {
        const check = await getAdminCheckResultForUser(user.id, user.email)
        if (process.env.NODE_ENV !== "production") {
          console.debug("[admin-check][navbar] resolved", {
            userId: check.userId,
            email: check.email,
            adminRow: check.row,
            error: check.error,
            isAdmin: check.isAdmin,
          })
        }
        if (!cancelled) {
          setIsAdmin(check.isAdmin)
          setHasFetchedAdmin(true)
        }
      })()
    })

    return () => {
      cancelled = true
    }
  }, [user?.id, user?.email, loading, membershipReconciling])

  const toggleSection = (section: string) => {
    setOpenSection((prev) => (prev === section ? null : section))
  }

  function toggleMenu(menu: string) {
    setAccountMenuOpen(false)
    setMoreSubmenu(null)
    setActiveMenu(activeMenu === menu ? null : menu)
  }

  function toggleMoreSubmenu(submenu: string) {
    setMoreSubmenu(moreSubmenu === submenu ? null : submenu)
  }

  const handleToggleNotifications = async () => {
    if (hasFetchedNotifications) return
    await refreshSocialUnread("event")
    setHasFetchedNotifications(true)
  }

  const handleToggleMessages = async () => {
    if (hasFetchedMessages) return
    if (user?.id && isBackendV2Enabled("session")) {
      const badges = getSessionBadges(user.id)
      if (badges) {
        setUnreadMessagesCount(badges.dm_unread)
        setHasFetchedMessages(true)
        return
      }
    }
    await fetchUnreadMessages()
    setHasFetchedMessages(true)
  }

  const handleToggleAccountMenu = async () => {
    setActiveMenu(null)
    setMoreSubmenu(null)
    setAccountMenuOpen((open) => !open)

    if (!hasFetchedAdmin && user?.id) {
      if (isBackendV2Enabled("session")) {
        const fromSession = getSessionIsAdmin(user.id)
        if (fromSession !== null) {
          setIsAdmin(fromSession)
          setHasFetchedAdmin(true)
          return
        }
      }
      const check = await getAdminCheckResultForUser(user.id, user.email)
      if (process.env.NODE_ENV !== "production") {
        console.debug("[admin-check][navbar] resolved", {
          userId: check.userId,
          email: check.email,
          adminRow: check.row,
          error: check.error,
          isAdmin: check.isAdmin,
        })
      }
      setIsAdmin(check.isAdmin)
      setHasFetchedAdmin(true)
    }
  }

  useEffect(() => {
    setIsOpen(false)
    setOpenSection(null)
    setActiveMenu(null)
    setMoreSubmenu(null)
    setAccountMenuOpen(false)
  }, [pathname])

  const analyticsLinks: {
    label: string
    href: string
    proOnly?: boolean
    beta?: boolean
  }[] = [
    { label: "Calendar", href: "/calendar" },
    { label: "Advanced Prop Firm Analytics", href: "/analytics/propfirm", proOnly: true },
    { label: "AI Analyst", href: "/analyst", proOnly: true },
    { label: "Achievements", href: "/achievements" },
    { label: "Backtest Lab", href: "/backtest", proOnly: true },
    { label: "Streaks", href: "/streaks" },
  ]

  const betaBadge = (
    <span className="shrink-0 text-[10px] px-2 py-[2px] rounded bg-yellow-500/20 text-yellow-300 border border-yellow-400/30">
      BETA
    </span>
  )

  const proBadge = (
    <span className="shrink-0 text-[10px] font-medium tracking-wide text-amber-200/80">
      🔒 PRO
    </span>
  )

  const dismissMobileMenu = (options?: { navigating?: boolean }) => {
    if (!isNativeIos() && isOpen) {
      if (options?.navigating) {
        stripMobileWebHamburgerHistoryState()
      } else {
        backMobileWebHamburgerHistoryState()
      }
    }
    setIsOpen(false)
    setOpenSection(null)
  }

  const closeMobile = () => {
    dismissMobileMenu()
  }

  function analyticsLinkLabel(item: { label: string; beta?: boolean }) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="truncate">{item.label}</span>
        {item.beta ? betaBadge : null}
      </div>
    )
  }

  type AnalyticsLinkItem = (typeof analyticsLinks)[number]
  const { showProLocks, verifiedTraxPro } = useProGate(profile)
  const isProUser = verifiedTraxPro

  function analyticsLinkClassName(
    item: AnalyticsLinkItem,
    layout: "desktop" | "mobile" | "phone"
  ) {
    const base =
      layout === "desktop"
        ? "flex w-full items-center justify-between gap-2 rounded px-3 py-2"
        : layout === "phone"
          ? "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-2"
          : "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5"
    const state = isActive(item.href)
      ? NAV_ITEM_ACTIVE
      : item.proOnly && showProLocks
        ? NAV_ITEM_MUTED_HOVER_SURFACE
        : NAV_ITEM_INACTIVE_HOVER_SURFACE
    return `${base} ${state}`
  }

  function renderAnalyticsNavLink(
    item: AnalyticsLinkItem,
    layout: "desktop" | "mobile" | "phone"
  ) {
    return (
      <IntentPrefetchLink
        key={item.label}
        href={item.href}
        className={analyticsLinkClassName(item, layout)}
        onClick={layout === "desktop" ? undefined : closeMobile}
      >
        {analyticsLinkLabel(item)}
        {item.proOnly && showProLocks ? proBadge : null}
      </IntentPrefetchLink>
    )
  }

  function renderAnalyticsDropdown(
    layout: "desktop" | "mobile" | "phone",
    excludeHrefs: string[] = []
  ) {
    const links = analyticsLinks.filter((item) => !excludeHrefs.includes(item.href))
    if (isProUser) {
      return links.map((item) => renderAnalyticsNavLink(item, layout))
    }

    const freeLinks = links.filter((item) => !item.proOnly)
    const proLinks = links.filter((item) => item.proOnly)

    return (
      <>
        {freeLinks.map((item) => renderAnalyticsNavLink(item, layout))}
        {proLinks.length > 0 ? (
          <>
            <div
              className={
                layout === "desktop"
                  ? "mx-2 my-1 border-t border-border px-1 pt-2 pb-1"
                  : "mx-1 my-1 border-t border-border px-2 pt-2 pb-1"
              }
              role="presentation"
            >
              <span className={NAV_SECTION_LABEL}>
                TradeTraxs Pro
              </span>
            </div>
            {proLinks.map((item) => renderAnalyticsNavLink(item, layout))}
          </>
        ) : null}
      </>
    )
  }

  const communityLinks: { label: string; href: string }[] = [
    { label: "Trade Rooms", href: "/community" },
    { label: "Leaderboard", href: "/leaderboard" },
    { label: "Explore", href: "/explore" },
  ]

  const affiliateReferralCode =
    profile?.referral_code != null ? String(profile.referral_code).trim() : ""
  const hasAffiliateAccess = affiliateReferralCode.length > 0
  const affiliateMenuItem = hasAffiliateAccess
    ? { label: "Affiliate Dashboard", href: "/affiliate/dashboard" }
    : { label: "Become an Affiliate", href: "/affiliate" }

  const mobileNavBuildContext = useMemo(
    () => ({
      pathname,
      ownProfileHref: profileHref,
      isAdmin,
      affiliateMenuItem,
    }),
    [pathname, profileHref, isAdmin, affiliateMenuItem]
  )

  const mobileWebNavSections = useMemo(
    () => buildMobileWebNavSections(mobileNavBuildContext),
    [mobileNavBuildContext]
  )


  const notificationBellControl = (
    iconClassName: string,
    wrapperClassName = "",
    badgeClassName = NAV_UNREAD_BADGE_ABSOLUTE
  ) => (
    <div
      data-tt-tour-target="dashboardNotifications"
      className={`relative shrink-0 cursor-pointer ${wrapperClassName}`.trim()}
      role="button"
      tabIndex={0}
      aria-label="Notifications"
      onClick={() => {
        void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
          hapticLight("notifications")
        })
        void handleToggleNotifications()
        setAccountMenuOpen(false)
        setActiveMenu(null)
        setMoreSubmenu(null)
        router.push("/notifications")
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
            hapticLight("notifications")
          })
          void handleToggleNotifications()
          setAccountMenuOpen(false)
          setActiveMenu(null)
          setMoreSubmenu(null)
          router.push("/notifications")
        }
      }}
    >
      <div className={`${iconClassName} text-white`} aria-hidden>
        🔔
      </div>
      {unreadCount > 0 ? (
        <span className={badgeClassName}>
          {badgeText(unreadCount)}
        </span>
      ) : null}
    </div>
  )

  const desktopNavEnabled = !isHomePage && !!user
  const {
    containerRef: desktopNavContainerRef,
    moreMeasureRef,
    setPinnedRef,
    setItemMeasureRef,
    overflowIds,
    isOverflowing,
  } = useDesktopNavOverflow({
    enabled: desktopNavEnabled,
    measureKey: [
      unreadMessagesCount,
      profileHref ?? "no-profile",
    ].join("|"),
  })

  const overflowDisplayIds = DESKTOP_NAV_MORE_DISPLAY_ORDER.filter((id) =>
    overflowIds.includes(id)
  )

  const moreMenuActive =
    overflowIds.some((id) => {
      if (id === "messages") return isMessagesSectionActive
      if (id === "analytics") {
        return isGroupActive([
          "/analytics",
          "/backtest",
          "/calendar",
          "/streaks",
          "/achievements",
          "/analyst",
        ])
      }
      if (id === "community") {
        return isGroupActive([
          "/community",
          "/trade-rooms",
          "/leaderboard",
          "/explore",
        ])
      }
      return false
    }) || activeMenu === "more"

  const navTriggerClass = (active: boolean) =>
    `shrink-0 rounded px-2 py-1 transition ${
      active
        ? NAV_ITEM_ACTIVE
        : NAV_ITEM_INACTIVE
    }`

  const renderMoreOverflowItem = (id: DesktopNavOverflowId) => {
    if (id === "messages") {
      return (
        <IntentPrefetchLink
          key="messages"
          href="/messages"
          className={`flex items-center justify-between gap-2 rounded px-3 py-2 ${
            isMessagesSectionActive
              ? NAV_ITEM_ACTIVE
              : NAV_ITEM_INACTIVE_HOVER_SURFACE
          }`}
          onClick={() => {
            void handleToggleMessages()
            setActiveMenu(null)
            setMoreSubmenu(null)
          }}
        >
          <span>Messages</span>
          {unreadMessagesCount > 0 ? (
            <span className={NAV_UNREAD_BADGE}>
              {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
            </span>
          ) : null}
        </IntentPrefetchLink>
      )
    }

    if (id === "analytics") {
      return (
        <div key="analytics">
          <button
            type="button"
            onClick={() => toggleMoreSubmenu("analytics")}
            className={`flex w-full items-center justify-between rounded px-3 py-2 text-left ${
              isGroupActive([
                "/analytics",
                "/backtest",
                "/calendar",
                "/streaks",
                "/achievements",
                "/analyst",
              ]) || moreSubmenu === "analytics"
                ? NAV_ITEM_ACTIVE
                : NAV_ITEM_INACTIVE_HOVER_SURFACE
            }`}
          >
            <span>Analytics</span>
            <span aria-hidden>{moreSubmenu === "analytics" ? "▾" : "▸"}</span>
          </button>
          {moreSubmenu === "analytics" ? (
            <div className="border-t border-border pb-1 pl-2">
              {renderAnalyticsDropdown("desktop")}
            </div>
          ) : null}
        </div>
      )
    }

    if (id === "community") {
      return (
        <div key="community">
          <button
            type="button"
            onClick={() => toggleMoreSubmenu("community")}
            className={`flex w-full items-center justify-between rounded px-3 py-2 text-left ${
              isGroupActive([
                "/community",
                "/trade-rooms",
                "/leaderboard",
                "/explore",
              ]) || moreSubmenu === "community"
                ? NAV_ITEM_ACTIVE
                : NAV_ITEM_INACTIVE_HOVER_SURFACE
            }`}
          >
            <span>Community</span>
            <span aria-hidden>{moreSubmenu === "community" ? "▾" : "▸"}</span>
          </button>
          {moreSubmenu === "community" ? (
            <div className="border-t border-border pb-1 pl-2">
              {communityLinks.map((item) => (
                <IntentPrefetchLink
                  key={item.href}
                  href={item.href}
                  data-tt-tour-target={
                    item.href === "/community"
                      ? "feedTradeRooms"
                      : item.href === "/explore"
                        ? "feedExplore"
                        : undefined
                  }
                  className={`block rounded px-3 py-2 ${
                    isActive(item.href)
                      ? NAV_ITEM_ACTIVE
                      : NAV_ITEM_INACTIVE_HOVER_SURFACE
                  }`}
                  onClick={() => {
                    setActiveMenu(null)
                    setMoreSubmenu(null)
                  }}
                >
                  {item.label}
                </IntentPrefetchLink>
              ))}
            </div>
          ) : null}
        </div>
      )
    }

    return null
  }

  if (isStandalone) return null

  const navbar = (
    <div
      ref={navRef}
      className={`tt-app-navbar ${NAV_CHROME_FIXED_ROOT} transition-transform duration-200 ease-out will-change-transform ${
        hidePhoneWebNavbar ? "max-lg:hidden" : ""
      } ${
        mobileNavbarHidden ? "max-lg:-translate-y-full lg:translate-y-0" : "translate-y-0"
      } ${
        mobileMenuOpen && isNativeIos()
          ? "flex max-h-[100dvh] flex-col overflow-hidden md:block md:max-h-none md:overflow-visible"
          : "overflow-visible"
      }`}
    >
      <div className={NAV_CHROME_BAR}>
        <div className="flex h-full w-full items-center gap-2 px-4 max-lg:px-1 lg:gap-3 lg:px-6">
        {/* LEFT */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {phoneWebNavChrome ? (
            <div className="flex min-w-0 flex-1 items-center gap-0.5 lg:hidden">
              {phoneWebNavChrome.leading === "back" ? (
                <button
                  type="button"
                  aria-label="Back"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chrome-foreground"
                  onClick={() => {
                    if (
                      (pathname === "/settings" ||
                        pathname.startsWith("/settings/")) &&
                      emitMobileWebSettingsSectionBack()
                    ) {
                      return
                    }
                    const fallback = phoneWebNavChrome.backHref
                    if (!fallback) return
                    followMobileWebBack(fallback, router)
                  }}
                >
                  <ChevronLeft className="h-6 w-6" strokeWidth={2.25} aria-hidden />
                </button>
              ) : null}
              {phoneWebNavChrome.leading === "calendar" ? (
                <IntentPrefetchLink
                  href="/calendar"
                  aria-label="Calendar"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chrome-foreground"
                >
                  <Calendar className="h-6 w-6" strokeWidth={1.9} aria-hidden />
                </IntentPrefetchLink>
              ) : null}
              {phoneWebNavChrome.leading === "settings" ? (
                <IntentPrefetchLink
                  href="/settings"
                  aria-label="Settings"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chrome-foreground"
                >
                  <Settings className="h-6 w-6" strokeWidth={1.9} aria-hidden />
                </IntentPrefetchLink>
              ) : null}
              {phoneWebNavChrome.leading == null &&
              !phoneWebNavChrome.suppressCenterTitle ? (
                <span className="inline-flex h-11 w-11 shrink-0" aria-hidden />
              ) : null}
              {phoneWebNavChrome.suppressCenterTitle ? (
                <>
                  <span className="min-w-0 flex-1" aria-hidden />
                  <h1 className="sr-only">{phoneWebNavChrome.title}</h1>
                </>
              ) : (
                <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold tracking-tight">
                  {phoneWebNavChrome.title}
                </h1>
              )}
            </div>
          ) : null}
          <IntentPrefetchLink
            href="/"
            onClick={handleLogoClick}
            className={`${NAVBAR_BRAND_LINK_CLASS}${
              phoneWebNavChrome ? " hidden lg:inline" : ""
            }`}
          >
            TradeTraxs
          </IntentPrefetchLink>

          {!user && !isHomePage ? (
            <IntentPrefetchLink href="/faq" className={`hidden md:inline text-sm transition ${NAV_LINK_SECONDARY_HOVER_ACCENT}`}>
              FAQ
            </IntentPrefetchLink>
          ) : null}

          {isHomePage && user ? (
            <div className="hidden min-w-0 items-center gap-3 text-sm lg:flex">
              <IntentPrefetchLink
                href="/faq"
                className={`shrink-0 rounded px-2 py-1 transition ${
                  isActive("/faq")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
              >
                FAQ
              </IntentPrefetchLink>
              {!earlyAccessPromotionEnabled ? (
                <IntentPrefetchLink
                  href="/pricing"
                  className={`shrink-0 rounded px-2 py-1 transition ${
                    isActive("/pricing")
                      ? NAV_ITEM_ACTIVE
                      : NAV_ITEM_INACTIVE
                  }`}
                >
                  Pricing
                </IntentPrefetchLink>
              ) : null}
            </div>
          ) : null}

          {!isHomePage && user ? (
            <div
              ref={desktopNavContainerRef}
              className="relative hidden min-w-0 flex-1 items-center gap-3 text-sm lg:flex"
            >
              {/* Off-screen measurers — keep widths in sync without affecting layout */}
              <div
                aria-hidden
                className="pointer-events-none fixed left-[-9999px] top-0 flex items-center gap-3 text-sm"
              >
                <button
                  ref={moreMeasureRef}
                  type="button"
                  tabIndex={-1}
                  className="shrink-0 rounded px-2 py-1"
                >
                  More ▾
                </button>
                <span
                  ref={setItemMeasureRef("messages")}
                  className="inline-flex shrink-0 items-center gap-2 rounded px-2 py-1"
                >
                  Messages
                  {unreadMessagesCount > 0 ? (
                    <span className={NAV_UNREAD_BADGE}>
                      {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
                    </span>
                  ) : null}
                </span>
                <span
                  ref={setItemMeasureRef("analytics")}
                  className="shrink-0 rounded px-2 py-1"
                >
                  Analytics ▾
                </span>
                <span
                  ref={setItemMeasureRef("community")}
                  className="shrink-0 rounded px-2 py-1"
                >
                  Community ▾
                </span>
              </div>

              <span ref={setPinnedRef("add-trade")} className="shrink-0">
                <CreateHubMenu
                  variant="navbar"
                  navTriggerClass={navTriggerClass}
                />
              </span>
              <span ref={setPinnedRef("dashboard")} className="shrink-0">
                <IntentPrefetchLink
                  href="/dashboard"
                  data-tt-tour-target="mainTabHome"
                  data-tt-tour-prefer="compact"
                  className={navTriggerClass(isActive("/dashboard"))}
                >
                  Dashboard
                </IntentPrefetchLink>
              </span>
              <span
                ref={setPinnedRef("trades")}
                className="shrink-0"
                data-tt-tour-target="dashboardTrades"
              >
                <IntentPrefetchLink
                  href="/trades"
                  className={navTriggerClass(isActive("/trades"))}
                >
                  Trades
                </IntentPrefetchLink>
              </span>
              <span ref={setPinnedRef("feed")} className="shrink-0">
                <IntentPrefetchLink
                  href="/feed"
                  data-tt-tour-target="mainTabFeed"
                  data-tt-tour-prefer="compact"
                  className={navTriggerClass(isActive("/feed"))}
                >
                  Feed
                </IntentPrefetchLink>
              </span>
              <span ref={setPinnedRef("profile")} className="shrink-0">
                {profileHref ? (
                  <IntentPrefetchLink
                    href={profileHref}
                    data-tt-tour-target="mainTabProfile"
                    data-tt-tour-prefer="compact"
                    className={navTriggerClass(isGroupActive(["/profile"]))}
                  >
                    Profile
                  </IntentPrefetchLink>
                ) : (
                  <span className="shrink-0 rounded px-2 py-1 text-muted-foreground">
                    Profile
                  </span>
                )}
              </span>

              {!isOverflowing("messages") ? (
                <IntentPrefetchLink
                  href="/messages"
                  data-tt-tour-target="mainTabMessages"
                  data-tt-tour-prefer="compact"
                  className={`inline-flex shrink-0 items-center gap-2 rounded px-2 py-1 transition ${
                    isMessagesSectionActive
                      ? NAV_ITEM_ACTIVE
                      : NAV_ITEM_INACTIVE
                  }`}
                  onClick={() => {
                    void import("@/lib/nativeHaptics").then(({ hapticLight }) => {
                      hapticLight("open-messages")
                    })
                    void handleToggleMessages()
                  }}
                >
                  Messages
                  {unreadMessagesCount > 0 ? (
                    <span className={NAV_UNREAD_BADGE}>
                      {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
                    </span>
                  ) : null}
                </IntentPrefetchLink>
              ) : null}

              {!isOverflowing("analytics") ? (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMenu("analytics")}
                    className={navTriggerClass(
                      isGroupActive([
                        "/analytics",
                        "/backtest",
                        "/calendar",
                        "/streaks",
                        "/achievements",
                        "/analyst",
                      ])
                    )}
                  >
                    Analytics ▾
                  </button>
                  {activeMenu === "analytics" ? (
                    <div className={NAV_DROPDOWN_PANEL}>
                      {renderAnalyticsDropdown("desktop")}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {!isOverflowing("community") ? (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMenu("community")}
                    className={navTriggerClass(
                      isGroupActive([
                        "/community",
                        "/trade-rooms",
                        "/leaderboard",
                        "/explore",
                      ])
                    )}
                  >
                    Community ▾
                  </button>
                  {activeMenu === "community" ? (
                    <div className={NAV_DROPDOWN_PANEL}>
                      {communityLinks.map((item) => (
                        <IntentPrefetchLink
                          key={item.href}
                          href={item.href}
                          data-tt-tour-target={
                            item.href === "/community"
                              ? "feedTradeRooms"
                              : item.href === "/explore"
                                ? "feedExplore"
                                : undefined
                          }
                          className={`block rounded px-3 py-2 ${
                            isActive(item.href)
                              ? NAV_ITEM_ACTIVE
                              : NAV_ITEM_INACTIVE_HOVER_SURFACE
                          }`}
                        >
                          {item.label}
                        </IntentPrefetchLink>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {overflowDisplayIds.length > 0 ? (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMenu("more")}
                    aria-expanded={activeMenu === "more"}
                    aria-haspopup="menu"
                    className={navTriggerClass(moreMenuActive)}
                  >
                    More ▾
                  </button>
                  {activeMenu === "more" ? (
                    <div className={NAV_DROPDOWN_PANEL}>
                      {overflowDisplayIds.map((id) =>
                        renderMoreOverflowItem(id)
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* RIGHT */}
        <div className="ml-auto flex shrink-0 items-center justify-end gap-2 md:gap-4">
        {showReturnToApp ? (
          <button
            type="button"
            onClick={handleReturnToApp}
            className={returnToAppButtonClassName}
          >
            Return to App
          </button>
        ) : null}
        {showMobileNav ? (
          <>
            {user && isAdmin ? (
              <IntentPrefetchLink
                href="/admin"
                className={`lg:hidden shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  isGroupActive(["/admin"])
                    ? NAV_ITEM_ACTIVE
                    : `${NAV_LINK_SECONDARY_HOVER_ACCENT}`
                }`}
              >
                Admin
              </IntentPrefetchLink>
            ) : null}

            <div className="flex shrink-0 items-center gap-0.5 lg:hidden">
              {phoneWebNavChrome?.showCompose ? (
                <button
                  type="button"
                  aria-label="New Chat"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#4EC4E0]"
                  onClick={() => openMobileWebCompose()}
                >
                  <PenSquare className="h-6 w-6" strokeWidth={1.9} aria-hidden />
                </button>
              ) : null}
              {phoneWebNavChrome?.showExplore ? (
                <IntentPrefetchLink
                  href="/explore"
                  aria-label="Explore"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chrome-foreground"
                >
                  <Search className="h-6 w-6" strokeWidth={1.9} aria-hidden />
                </IntentPrefetchLink>
              ) : null}
              {showPhoneWebShellNav ? (
                <MobileWebShellNavActions
                  showBell={showPhoneWebShellBell}
                  unreadCount={unreadCount}
                  onOpenNotifications={() => {
                    void handleToggleNotifications()
                    setAccountMenuOpen(false)
                    setActiveMenu(null)
                    setMoreSubmenu(null)
                    router.push("/notifications")
                  }}
                />
              ) : null}
            </div>

            {!isHomePage && user ? (
              <div className="hidden items-center gap-3 lg:flex">
                {isAdmin ? (
                  <IntentPrefetchLink href="/admin" className="text-sm hover:text-nav-link-hover">
                    Admin
                  </IntentPrefetchLink>
                ) : null}

                {notificationBellControl("text-xl", "mr-2")}

                <GettingStartedMobileEntry placement="desktop-nav" />

                <div className="profile-menu relative">
                  <button
                    type="button"
                    onClick={() => {
                      void handleToggleAccountMenu()
                    }}
                    className="tt-nav-account flex items-center gap-2 rounded border px-3 py-1"
                  >
                    {!profileChromePending ? (
                      <ProfileAvatarImg
                        src={profile?.avatar_url}
                        className="h-8 w-8"
                      />
                    ) : (
                      <div className={`h-8 w-8 ${NAV_SKELETON_PULSE}`} aria-hidden />
                    )}
                    {!profileChromePending ? (
                      <span>{profile?.username ?? user?.email?.split("@")[0]}</span>
                    ) : (
                      <div className={`h-4 w-20 ${NAV_SKELETON_PULSE}`} />
                    )}
                  </button>

                  {accountMenuOpen ? (
                    <div className={NAV_ACCOUNT_DROPDOWN_PANEL}>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false)
                          router.push("/settings#account")
                        }}
                        className={NAV_MENU_ROW}
                      >
                        Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false)
                          router.push(affiliateMenuItem.href)
                        }}
                        className={NAV_MENU_ROW}
                      >
                        {affiliateMenuItem.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false)
                          router.push("/help")
                        }}
                        className={NAV_MENU_ROW}
                      >
                        Help Center
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false)
                          setReviewModalOpen(true)
                        }}
                        className={NAV_MENU_ROW}
                      >
                        Leave a Review
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleSignOut()
                        }}
                        className={NAV_MENU_ROW_DESTRUCTIVE}
                      >
                        Sign Out
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        ) : isHomePage ? (
          loading ? null : (
          <IntentPrefetchLink
            href="/login"
            className={`shrink-0 px-4 py-2 ${NAV_CTA_PRIMARY}`}
          >
            Login
          </IntentPrefetchLink>
          )
        ) : loading ? null : (
          <div className="flex shrink-0 items-center gap-3">
            <IntentPrefetchLink href="/faq" className={`md:hidden text-sm transition ${NAV_LINK_SECONDARY_HOVER_ACCENT}`}>
              FAQ
            </IntentPrefetchLink>
            <button type="button" onClick={() => router.push("/login")} className="border px-4 py-2 rounded shrink-0">
              Login
            </button>
          </div>
        )}
        </div>
        </div>
      </div>

      {mobileMenuOpen && isNativeIos() ? (
        <div className={`${NAV_CHROME_MOBILE_SCROLL} [webkit-overflow-scrolling:touch]`}>
          <div className="flex w-full flex-col gap-1 px-4 pb-[calc(0.75rem+var(--safe-area-bottom)+var(--app-tab-bar-height))] pt-1.5 text-sm text-chrome-foreground md:px-6">
              {/* Native iOS: primary tabs live in the bottom bar — this is More. */}
              {showReturnToApp ? (
                <button
                  type="button"
                  onClick={handleReturnToApp}
                  className={`rounded-lg px-3 py-1.5 font-medium ${NAV_CTA_PRIMARY}`}
                >
                  Return to App
                </button>
              ) : null}
              {user ? <GettingStartedMobileEntry placement="menu" /> : null}

              <p className="px-3 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Trading
              </p>
              <IntentPrefetchLink
                href="/calendar"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/calendar")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Calendar
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/trades"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/trades")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Trades
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/backtest"
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 transition ${
                  isActive("/backtest")
                    ? NAV_ITEM_ACTIVE
                    : isProUser
                      ? NAV_ITEM_INACTIVE
                      : NAV_ITEM_MUTED_HOVER_SURFACE
                }`}
                onClick={closeMobile}
              >
                <span>Backtest Lab</span>
                {!isProUser ? proBadge : null}
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/analyst"
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 transition ${
                  isActive("/analyst")
                    ? NAV_ITEM_ACTIVE
                    : isProUser
                      ? NAV_ITEM_INACTIVE
                      : NAV_ITEM_MUTED_HOVER_SURFACE
                }`}
                onClick={closeMobile}
              >
                <span>AI Trade Analyst</span>
                {!isProUser ? proBadge : null}
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/import"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/import")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Import CSV
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/analytics/propfirm"
                className={`flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 transition ${
                  isActive("/analytics/propfirm")
                    ? NAV_ITEM_ACTIVE
                    : isProUser
                      ? NAV_ITEM_INACTIVE
                      : NAV_ITEM_MUTED_HOVER_SURFACE
                }`}
                onClick={closeMobile}
              >
                <span>Prop Firm Mode</span>
                {!isProUser ? proBadge : null}
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/achievements"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/achievements")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Achievements
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/streaks"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/streaks")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Streaks
              </IntentPrefetchLink>

              <p className="px-3 pb-0.5 pt-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Community
              </p>
              <IntentPrefetchLink
                href="/explore"
                data-tt-tour-target="feedExplore"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/explore")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Explore
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/community"
                data-tt-tour-target="feedTradeRooms"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/community") || pathname.startsWith("/room/")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Trade Rooms
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/leaderboard"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/leaderboard")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Leaderboard
              </IntentPrefetchLink>

              <p className="px-3 pb-0.5 pt-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Account
              </p>
              <button
                type="button"
                className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left transition ${NAV_ITEM_INACTIVE}`}
                onClick={() => {
                  void handleToggleNotifications()
                  closeMobile()
                  router.push("/notifications")
                }}
              >
                <span>Notifications</span>
                {unreadCount > 0 ? (
                  <span className={`px-2 py-0.5 text-xs tabular-nums ${NAV_UNREAD_BADGE}`}>
                    {badgeText(unreadCount)}
                  </span>
                ) : null}
              </button>
              <IntentPrefetchLink
                href="/settings#subscription"
                className={`rounded-lg px-3 py-1.5 transition ${NAV_ITEM_INACTIVE}`}
                onClick={closeMobile}
              >
                Billing / Subscription
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/referrals"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/referrals")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Referrals
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/settings#account"
                className={`rounded-lg px-3 py-1.5 transition ${NAV_ITEM_INACTIVE}`}
                onClick={closeMobile}
              >
                Settings
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href={affiliateMenuItem.href}
                className={`rounded-lg px-3 py-1.5 transition ${
                  isGroupActive([
                    "/affiliate",
                    "/affiliate/dashboard",
                    "/affiliate/payout-setup",
                    "/payouts",
                  ])
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                {affiliateMenuItem.label}
              </IntentPrefetchLink>

              <p className="px-3 pb-0.5 pt-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Support
              </p>
              <button
                type="button"
                className={`rounded-lg px-3 py-1.5 text-left transition ${NAV_ITEM_INACTIVE}`}
                onClick={() => {
                  closeMobile()
                  setReviewModalOpen(true)
                }}
              >
                Leave a Review
              </button>
              <button
                type="button"
                className={`rounded-lg px-3 py-1.5 text-left transition ${NAV_ITEM_INACTIVE}`}
                onClick={() => {
                  closeMobile()
                  setBugReportModalOpen(true)
                }}
              >
                Report Bug
              </button>
              <IntentPrefetchLink
                href="/feature-requests"
                className={`rounded-lg px-3 py-1.5 transition ${
                  isActive("/feature-requests")
                    ? NAV_ITEM_ACTIVE
                    : NAV_ITEM_INACTIVE
                }`}
                onClick={closeMobile}
              >
                Feature Requests
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/help"
                className={`rounded-lg px-3 py-1.5 transition ${NAV_ITEM_INACTIVE}`}
                onClick={closeMobile}
              >
                Help / Support
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/privacy"
                className={`rounded-lg px-3 py-1.5 transition ${NAV_ITEM_INACTIVE}`}
                onClick={closeMobile}
              >
                Privacy Policy
              </IntentPrefetchLink>
              <IntentPrefetchLink
                href="/terms"
                className={`rounded-lg px-3 py-1.5 transition ${NAV_ITEM_INACTIVE}`}
                onClick={closeMobile}
              >
                Terms of Service
              </IntentPrefetchLink>

              {isAdmin ? (
                <>
                  <p className="px-3 pb-0.5 pt-2.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Developer
                  </p>
                  <IntentPrefetchLink
                    href="/admin"
                    className="rounded-lg px-3 py-1.5 text-chrome-foreground hover:text-nav-link-hover"
                    onClick={closeMobile}
                  >
                    Admin
                  </IntentPrefetchLink>
                </>
              ) : null}

              <div className="mt-1 border-t border-border pt-1.5">
                <button
                  type="button"
                  className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-red-400 hover:text-red-300"
                  onClick={() => {
                    void handleSignOut()
                  }}
                >
                  Sign Out
                </button>
              </div>
          </div>
        </div>
      ) : null}

      <UserReviewModal
        open={reviewModalOpen}
        userId={user?.id ?? null}
        onClose={() => setReviewModalOpen(false)}
      />
      <BugReportModal
        open={bugReportModalOpen}
        onClose={() => setBugReportModalOpen(false)}
      />
    </div>
  )

  const phoneWebHamburgerPortal =
    mobileMenuOpen && !isNativeIos() && mounted ? (
      <>
        <button
          type="button"
          className="tt-mobile-web-hamburger-backdrop fixed inset-0 z-[9997] bg-black/45 lg:hidden"
          aria-label="Close menu"
          onClick={closeMobile}
        />
        <div
          className="tt-mobile-web-hamburger-panel fixed inset-x-0 z-[9998] overflow-y-auto overscroll-y-contain border-t border-chrome-border bg-chrome text-chrome-foreground lg:hidden"
          style={{
            top: "var(--app-header-offset)",
            bottom: "var(--app-tab-bar-offset)",
          }}
        >
          <div className="px-3 py-2 text-sm">
            <MobileWebHamburgerMenu
              header={
                <MobileWebHamburgerHeader
                  showReturnToApp={showReturnToApp}
                  onReturnToApp={handleReturnToApp}
                  gettingStarted={
                    user ? <GettingStartedMobileEntry placement="menu" /> : null
                  }
                />
              }
              navSections={mobileWebNavSections}
              openSection={openSection}
              onToggleSection={toggleSection}
              onNavigate={() => {
                queueMicrotask(() => dismissMobileMenu({ navigating: true }))
              }}
              isActive={isActive}
              isGroupActive={isGroupActive}
              isAdmin={isAdmin}
              onOpenReview={() => {
                closeMobile()
                setReviewModalOpen(true)
              }}
              onOpenBugReport={() => {
                closeMobile()
                setBugReportModalOpen(true)
              }}
              onSignOut={() => {
                void handleSignOut()
              }}
            />
          </div>
        </div>
      </>
    ) : null

  if (!mounted) return null

  return (
    <>
      {createPortal(navbar, document.body)}
      {phoneWebHamburgerPortal
        ? createPortal(phoneWebHamburgerPortal, document.body)
        : null}
    </>
  )
}