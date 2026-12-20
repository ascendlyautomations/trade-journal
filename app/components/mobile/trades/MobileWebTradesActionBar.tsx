"use client"

import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import PlatformPageHeader from "@/app/components/platform/PlatformPageHeader"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import { MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS } from "@/lib/mobileWebDashboardToolbar"
import { NATIVE_IOS_PAGE_HEADER_ACTION_CLASS } from "@/app/components/platform/PlatformPageHeader"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import { hapticLight } from "@/lib/nativeHaptics"
import { useUserProfile } from "@/lib/useUserProfile"
import { useSocialNotificationUnreadCount } from "@/lib/useSocialNotificationUnreadCount"

type MobileWebTradesActionBarProps = {
  accounts: Array<{ value: string; label: string; accountType?: string | null }>
  accountFilter: string
  onAccountChange: (value: string) => void
  isPro?: boolean
  copyGroups?: CopyTradingGroup[]
  onAccountPickerOpen?: () => void
  onOpenFilters: () => void
  activeFilterCount?: number
}

export default function MobileWebTradesActionBar({
  accounts,
  accountFilter,
  onAccountChange,
  isPro = false,
  copyGroups = [],
  onAccountPickerOpen,
  onOpenFilters,
  activeFilterCount = 0,
}: MobileWebTradesActionBarProps) {
  const { isNativeIos } = usePlatformPresentation()
  const { user } = useUserProfile()
  const { count: shellNavUnreadCount } = useSocialNotificationUnreadCount(user?.id)
  const filterClass = isNativeIos
    ? NATIVE_IOS_PAGE_HEADER_ACTION_CLASS
    : MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS

  return (
    <PlatformPageHeader
      shellNavActions={!isNativeIos}
      shellNavBell={!isNativeIos}
      shellNavUnreadCount={shellNavUnreadCount}
      leftContent={
        <div className="min-w-0 w-full max-w-[min(100%,19rem)]">
          <TradeAccountPicker
            accounts={[]}
            isPro={isPro}
            copyGroups={copyGroups}
            filterValue={accountFilter}
            filterOptions={accounts}
            onFilterChange={onAccountChange}
            filterPlaceholder="All Accounts"
            showExternalCreateButton={false}
            onPickerOpen={onAccountPickerOpen}
            triggerClassName="inline-flex min-h-9 w-full max-w-full items-center justify-between rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 text-[14px] font-medium text-[color:var(--tt-text)]"
          />
        </div>
      }
      rightActions={
        <button
          type="button"
          onClick={() => {
            hapticLight("filters")
            onOpenFilters()
          }}
          aria-label="Filters"
          className={`relative ${filterClass}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <line x1="4" x2="4" y1="21" y2="14" />
            <line x1="4" x2="4" y1="10" y2="3" />
            <line x1="12" x2="12" y1="21" y2="12" />
            <line x1="12" x2="12" y1="8" y2="3" />
            <line x1="20" x2="20" y1="21" y2="16" />
            <line x1="20" x2="20" y1="12" y2="3" />
            <line x1="2" x2="6" y1="14" y2="14" />
            <line x1="10" x2="14" y1="8" y2="8" />
            <line x1="18" x2="22" y1="16" y2="16" />
          </svg>
          {activeFilterCount > 0 ? (
            <span
              className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[color:var(--tt-accent)]"
              aria-hidden
            />
          ) : null}
        </button>
      }
    />
  )
}