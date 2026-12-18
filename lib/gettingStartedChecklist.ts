import { DAILY_CHECK_IN_DASHBOARD_HREF } from "./dailyCheckIn/constants.ts"

export type GettingStartedChecklistItemId =
  | "profile"
  | "trade"
  | "dailyCheckIn"
  | "post"
  | "follow"
  | "room"
  | "public"

export type GettingStartedChecklistItem = {
  id: GettingStartedChecklistItemId
  label: string
  complete: boolean
}

export type GettingStartedSignals = {
  onboardingCompleted: boolean
  tradeCount: number
  /** Profile wall posts (`profile_posts`) — not auto-generated trade feed rows. */
  profilePostCount: number
  followCount: number
  /** Ever joined a room the user does not own (includes left memberships). */
  hasEverJoinedOtherRoom: boolean
  hasPublicTrade: boolean
  hasCompletedDailyCheckIn: boolean
}

export type GettingStartedItemHelp = {
  body: string
}

export const GETTING_STARTED_ITEM_HELP: Record<
  GettingStartedChecklistItemId,
  GettingStartedItemHelp
> = {
  profile: {
    body:
      "Finish the guided profile onboarding after sign-up. This task completes when that flow is done—not from adding an avatar or bio alone.",
  },
  trade: {
    body:
      "Click Add Trade and enter your entry, exit, and result. Your dashboard analytics unlock after your first trade.",
  },
  dailyCheckIn: {
    body:
      "Open Daily Check-In from the dashboard and log sleep, mood, and focus. It takes about a minute and helps correlate mindset with your results.",
  },
  follow: {
    body:
      "Visit Explore and click Follow on a trader. Their trades, posts, and activity will start appearing in your feed.",
  },
  room: {
    body:
      "Trade Rooms are communities where traders share ideas, charts, setups, and market discussions. Click this task to browse popular rooms and join one.",
  },
  post: {
    body:
      "Click this task to go to your profile and open the post creator.\n\nShare a chart, lesson learned, or market idea with the community. Posts appear on your profile and in the feed.",
  },
  public: {
    body:
      "Open one of your trades and enable the Public setting. Public trades can appear on your profile, the feed, and the leaderboard.",
  },
}

export type GettingStartedProgress = {
  items: GettingStartedChecklistItem[]
  completedCount: number
  totalCount: number
  allComplete: boolean
}

const TOTAL_ITEMS = 7

export const GETTING_STARTED_COLLAPSED_STORAGE_KEY =
  "tradetraxs_getting_started_collapsed_v1"

function collapsedStorageKey(userId: string): string {
  return `${GETTING_STARTED_COLLAPSED_STORAGE_KEY}:${userId}`
}

export function readGettingStartedCollapsedPreference(userId: string): boolean {
  if (typeof window === "undefined") return false
  try {
    return (
      window.localStorage.getItem(collapsedStorageKey(userId)) === "1"
    )
  } catch {
    return false
  }
}

export function writeGettingStartedCollapsedPreference(
  userId: string,
  collapsed: boolean
) {
  if (typeof window === "undefined") return
  try {
    if (collapsed) {
      window.localStorage.setItem(collapsedStorageKey(userId), "1")
    } else {
      window.localStorage.removeItem(collapsedStorageKey(userId))
    }
  } catch {
    /* ignore quota / private mode */
  }
}

const SESSION_DISMISS_STORAGE_KEY =
  "tradetraxs_getting_started_dismissed_session_v1"

function sessionDismissStorageKey(userId: string): string {
  return `${SESSION_DISMISS_STORAGE_KEY}:${userId}`
}

/** True when the user collapsed/closed the checklist this browser session. */
export function readGettingStartedSessionDismissed(userId: string): boolean {
  if (typeof window === "undefined") return false
  try {
    return (
      window.sessionStorage.getItem(sessionDismissStorageKey(userId)) === "1"
    )
  } catch {
    return false
  }
}

export function writeGettingStartedSessionDismissed(userId: string) {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(sessionDismissStorageKey(userId), "1")
  } catch {
    /* ignore quota / private mode */
  }
}

/** Intro popup is never shown automatically — onboarding_completed gates all auto UI. */
export function shouldShowGettingStartedIntroPopup(_options: {
  onboardingCompleted: boolean
  hasSeenGettingStartedIntro: boolean
}): boolean {
  return false
}

/**
 * Whether the checklist can be opened from the navbar (desktop chip / mobile menu).
 * Shared completion state for desktop + mobile: hide only when every task is done.
 * `hasSeenOnboardingCompletePopup` must NOT hide the entry while tasks remain —
 * that flag only controls the completion celebration popup.
 */
export function shouldOfferGettingStartedChecklist(
  userId: string | null | undefined,
  options: {
    allComplete: boolean
    /** @deprecated Ignored for navbar visibility; kept for call-site compatibility. */
    hasSeenOnboardingCompletePopup?: boolean
  }
): boolean {
  return Boolean(userId && !options.allComplete)
}

/**
 * Whether the dashboard should embed the checklist automatically.
 * Show after profile onboarding is complete, only until the first trade is logged.
 * After the first trade, remaining tasks live in the navbar entry.
 */
export function shouldAutoShowGettingStartedChecklist(
  userId: string | null | undefined,
  options: {
    onboardingCompleted: boolean
    allComplete?: boolean
    /** @deprecated Ignored for dashboard card visibility while tasks remain. */
    hasSeenOnboardingCompletePopup?: boolean
    /** When the user already has a trade, keep the checklist off the dashboard. */
    tradeCount?: number
  }
): boolean {
  if (!userId || !options.onboardingCompleted) {
    return false
  }

  if (options.allComplete) {
    return false
  }

  if ((options.tradeCount ?? 0) > 0) {
    return false
  }

  if (readGettingStartedSessionDismissed(userId)) {
    return false
  }

  return true
}

/** @deprecated Use shouldOfferGettingStartedChecklist or shouldAutoShowGettingStartedChecklist */
export function shouldShowGettingStartedChecklist(
  userId: string | null | undefined,
  options: {
    hasSeenOnboardingCompletePopup: boolean
    allComplete: boolean
  }
): boolean {
  return shouldOfferGettingStartedChecklist(userId, options)
}

export function computeGettingStartedProgress(
  signals: GettingStartedSignals
): GettingStartedProgress {
  const items: GettingStartedChecklistItem[] = [
    {
      id: "profile",
      label: "Complete your profile",
      complete: signals.onboardingCompleted,
    },
    {
      id: "trade",
      label: "Add your first trade",
      complete: signals.tradeCount > 0,
    },
    {
      id: "dailyCheckIn",
      label: "Complete your first daily check-in",
      complete: signals.hasCompletedDailyCheckIn,
    },
    {
      id: "follow",
      label: "Follow another trader",
      complete: signals.followCount > 0,
    },
    {
      id: "room",
      label: "Join a trade room",
      complete: signals.hasEverJoinedOtherRoom,
    },
    {
      id: "public",
      label: "Make your first trade public",
      complete: signals.hasPublicTrade,
    },
    {
      id: "post",
      label: "Create your first post",
      complete: signals.profilePostCount > 0,
    },
  ]

  const completedCount = items.filter((item) => item.complete).length

  return {
    items,
    completedCount,
    totalCount: TOTAL_ITEMS,
    allComplete: completedCount === TOTAL_ITEMS,
  }
}

/** Tasks that flipped incomplete → complete between two progress snapshots. */
export function detectNewlyCompletedTasks(
  previous: GettingStartedProgress | null,
  next: GettingStartedProgress
): GettingStartedChecklistItem[] {
  if (!previous) return []
  const newly: GettingStartedChecklistItem[] = []
  for (const item of next.items) {
    const prior = previous.items.find((row) => row.id === item.id)
    if (item.complete && !prior?.complete) {
      newly.push(item)
    }
  }
  return newly
}

export function gettingStartedItemHref(
  id: GettingStartedChecklistItemId,
  options: { profileId?: string; firstPrivateTradeId?: string | null } = {}
): string | undefined {
  const { profileId, firstPrivateTradeId } = options
  switch (id) {
    case "profile":
      return "/settings"
    case "trade":
      return "/app"
    case "dailyCheckIn":
      return DAILY_CHECK_IN_DASHBOARD_HREF
    case "post":
      return profileId
        ? `/profile/${profileId}?tab=posts&createPost=1`
        : undefined
    case "follow":
      return "/explore"
    case "public":
      if (firstPrivateTradeId) {
        return `/trades?edit=${encodeURIComponent(firstPrivateTradeId)}`
      }
      return "/trades"
    default:
      return undefined
  }
}
