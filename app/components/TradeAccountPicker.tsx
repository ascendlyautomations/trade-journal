"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { Settings } from "lucide-react"
import { placePhoneWebAnchoredMenu } from "@/lib/mobileWebKeyboard"
import { isPhoneWebTouchTarget } from "@/lib/mobileWebTouch"
import {
  navigateToManageAccounts,
} from "./TradeFilterBar"
import {
  formatTradingAccountSelectorHoverTitle,
  formatTradingAccountSelectorParts,
} from "@/lib/tradeAccountDisplay"
import { READABLE_PRIMARY_CLASS } from "@/lib/readableTextStyles"
import { TradingAccountSelectorLabel } from "@/app/components/TradingAccountSelectorLabel"
import type { CopyTradingGroup } from "@/lib/copyTradingGroups"
import {
  COPY_TRADING_ALL_FILTER_KEY,
  copyGroupFilterValue,
  findCopyGroupByFilterValue,
  findCopyGroupById,
  isCopyGroupFilterValue,
  isCopyTradingAllFilterValue,
  MANAGE_COPY_GROUPS_SETTINGS_HREF,
} from "@/lib/tradeAccountSelection"
import {
  ACCOUNT_DROPDOWN_ACTION_CLASS,
  ACCOUNT_DROPDOWN_DIVIDER_CLASS,
  ACCOUNT_DROPDOWN_FILTER_TRIGGER_CLASS,
  ACCOUNT_DROPDOWN_DASHBOARD_FILTER_TRIGGER_CLASS,
  ACCOUNT_DROPDOWN_DASHBOARD_FILTER_WRAPPER_CLASS,
  ACCOUNT_DROPDOWN_FILTER_WRAPPER_CLASS,
  ACCOUNT_DROPDOWN_ITEM_CLASS,
  ACCOUNT_DROPDOWN_VIEW_ONLY_ITEM_CLASS,
  ACCOUNT_DROPDOWN_MANAGE_CLASS,
  ACCOUNT_DROPDOWN_PORTAL_MENU_CLASS,
  ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS,
  ACCOUNT_DROPDOWN_ROW_TEXT_CLASS,
  ACCOUNT_DROPDOWN_SUBMISSION_WRAPPER_CLASS,
  ACCOUNT_DROPDOWN_TRIGGER_CLASS,
  ACCOUNT_DROPDOWN_V2_FILTER_TRIGGER_CLASS,
  ACCOUNT_DROPDOWN_V2_FILTER_WRAPPER_CLASS,
} from "@/lib/accountDropdownStyles"
import { cn } from "@/app/components/ui/cn"
import {
  buildTradeAccountPickerMenuEntries,
  sliceTradeAccountPickerMenuEntries,
  tradeAccountPickerMenuAccountCount,
  type TradeAccountPickerScope,
} from "@/lib/tradeAccountPickerGroups"

type MenuPosition = {
  top: number
  left: number
  width: number
  maxHeight?: number
}

/** Mirrors `InputTradeForm` account row shape after `accounts` fetch. */
export type TradeAccountOption = {
  name: string
  size: string
  id: string
  account_number?: string | null
  mode: string | null
  category?: string | null
  /** Prop Firm rule fields — optional; used by Passed Eval continuance. */
  consistency?: number | string | null
  max_drawdown?: number | string | null
  daily_drawdown?: number | string | null
  profit_target?: number | string | null
  winning_days?: number | string | null
  winning_day_threshold?: number | string | null
  show_in_account_dropdowns?: boolean | null
}

type FilterOption = {
  value: string
  label: string
  labelName?: string
  labelAccountNumberTail?: string | null
  labelSecondary?: string
  labelSuffix?: string
  readOnly?: boolean
}

type MenuView = "accounts" | "copy-groups"

type TradeAccountPickerProps = {
  accounts: TradeAccountOption[]
  className?: string
  triggerId?: string
  triggerClassName?: string
  /** Extra classes on the body-portaled account menu (e.g. trade-entry V2 tokens). */
  portalMenuClassName?: string
  /** Enables Copy Trading navigation when true. */
  isPro?: boolean
  copyGroups?: CopyTradingGroup[]
  /** Submission mode */
  selectedAccount?: TradeAccountOption | null
  selectedCopyGroupId?: string | null
  onSelect?: (acc: TradeAccountOption | null) => void
  onSelectCopyGroup?: (groupId: string | null) => void
  onOpenCreate?: () => void
  disableCreate?: boolean
  showExternalCreateButton?: boolean
  /** Filter mode (dashboard / trades) */
  filterValue?: string
  filterOptions?: FilterOption[]
  onFilterChange?: (value: string) => void
  filterPlaceholder?: string
  /** Lazy-load hook for copy trading groups when the menu opens. */
  onPickerOpen?: () => void
  /** Dashboard filter bar — wider desktop trigger. */
  filterLayout?: "default" | "dashboard" | "v2"
  /** Restrict visible accounts (Backtest Lab entry). */
  accountScope?: TradeAccountPickerScope
  /** Account rows shown before "View More Accounts" (headers excluded). */
  collapsedAccountLimit?: number
}

function RowText({ children }: { children: React.ReactNode }) {
  return <span className={ACCOUNT_DROPDOWN_ROW_TEXT_CLASS}>{children}</span>
}

function ManageRow({
  children,
  onClick,
}: {
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={ACCOUNT_DROPDOWN_MANAGE_CLASS}
    >
      {typeof children === "string" || typeof children === "number" ? (
        <RowText>{children}</RowText>
      ) : (
        children
      )}
    </div>
  )
}

function ActionRow({
  children,
  onClick,
}: {
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={ACCOUNT_DROPDOWN_ACTION_CLASS}
    >
      <RowText>{children}</RowText>
    </div>
  )
}

function ItemRow({
  children,
  onClick,
  className,
}: {
  children: React.ReactNode
  onClick: () => void
  className?: string
}) {
  const content =
    typeof children === "string" || typeof children === "number" ? (
      <RowText>{children}</RowText>
    ) : (
      children
    )
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={cn(className ?? ACCOUNT_DROPDOWN_ITEM_CLASS, "min-w-0 overflow-hidden")}
    >
      {content}
    </div>
  )
}

/** Collapsed account list shows this many account rows before "View More Accounts". */
const DEFAULT_COLLAPSED_ACCOUNT_LIMIT = 8

function DropdownDivider() {
  return (
    <div className={ACCOUNT_DROPDOWN_DIVIDER_CLASS} aria-hidden="true">
      <div className="h-px w-full bg-[color:var(--tt-border)]" />
    </div>
  )
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div
      className={`${ACCOUNT_DROPDOWN_ROW_HEIGHT_CLASS} px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400`}
      aria-hidden="true"
    >
      {label}
    </div>
  )
}

export default function TradeAccountPicker({
  accounts,
  className = "",
  triggerId,
  triggerClassName,
  portalMenuClassName,
  isPro = false,
  copyGroups = [],
  selectedAccount = null,
  selectedCopyGroupId = null,
  onSelect,
  onSelectCopyGroup,
  onOpenCreate,
  disableCreate = false,
  showExternalCreateButton = true,
  filterValue,
  filterOptions = [],
  onFilterChange,
  filterPlaceholder = "All Accounts",
  onPickerOpen,
  filterLayout = "default",
  accountScope = "default",
  collapsedAccountLimit = DEFAULT_COLLAPSED_ACCOUNT_LIMIT,
}: TradeAccountPickerProps) {
  const router = useRouter()
  const isFilterMode = onFilterChange != null
  /** Filter bars: view historical trades by copy group on Free (view-only). */
  const showCopyTradingInFilter =
    isFilterMode && accountScope !== "backtest_only"
  /** Add trade / quick trade: Pro-only copy group journaling. */
  const showCopyTradingForEntry =
    !isFilterMode && isPro && accountScope !== "backtest_only"
  const showCopyTrading = showCopyTradingInFilter || showCopyTradingForEntry
  const resolvedTriggerClassName =
    triggerClassName ??
    (isFilterMode
      ? filterLayout === "v2"
        ? ACCOUNT_DROPDOWN_V2_FILTER_TRIGGER_CLASS
        : filterLayout === "dashboard"
          ? ACCOUNT_DROPDOWN_DASHBOARD_FILTER_TRIGGER_CLASS
          : ACCOUNT_DROPDOWN_FILTER_TRIGGER_CLASS
      : ACCOUNT_DROPDOWN_TRIGGER_CLASS)

  const [open, setOpen] = useState(false)
  const [menuView, setMenuView] = useState<MenuView>("accounts")
  const [accountsExpanded, setAccountsExpanded] = useState(false)
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  function updateMenuPosition() {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const viewportPad = 8
    const phonePlacement = placePhoneWebAnchoredMenu({
      triggerTop: rect.top,
      triggerBottom: rect.bottom,
      triggerLeft: rect.left,
      triggerWidth: rect.width,
      preferredMaxHeight: 360,
      minUsableBelow: 120,
    })
    if (phonePlacement) {
      setMenuPosition({
        ...phonePlacement,
        width: rect.width,
        left: Math.min(
          rect.left,
          Math.max(viewportPad, window.innerWidth - rect.width - viewportPad)
        ),
      })
      return
    }
    const menuWidth = rect.width
    setMenuPosition({
      top: rect.bottom + 4,
      left: Math.min(
        rect.left,
        Math.max(viewportPad, window.innerWidth - menuWidth - viewportPad)
      ),
      width: menuWidth,
    })
  }


  const selectedCopyGroup = useMemo(
    () =>
      isFilterMode
        ? findCopyGroupByFilterValue(filterValue, copyGroups)
        : findCopyGroupById(selectedCopyGroupId, copyGroups),
    [copyGroups, filterValue, isFilterMode, selectedCopyGroupId]
  )

  const selectedAccountParts = useMemo(() => {
    if (!selectedAccount) return null
    return formatTradingAccountSelectorParts({
      name: selectedAccount.name,
      size: selectedAccount.size,
      account_number: selectedAccount.account_number,
      mode: selectedAccount.mode,
    })
  }, [selectedAccount])

  const triggerLabel = useMemo(() => {
    if (isFilterMode) {
      if (!filterValue || filterValue === "all") {
        return { kind: "text" as const, text: filterPlaceholder }
      }
      if (isCopyTradingAllFilterValue(filterValue)) {
        return { kind: "text" as const, text: "All Copy Trading Accounts" }
      }
      if (selectedCopyGroup) {
        return { kind: "text" as const, text: selectedCopyGroup.name }
      }
      const option = filterOptions.find((opt) => opt.value === filterValue)
      if (option?.labelName != null) {
        return {
          kind: "parts" as const,
          name: option.labelName,
          accountNumberTail: option.labelAccountNumberTail ?? null,
          secondary: option.labelSecondary ?? "",
          suffix: option.labelSuffix ?? "",
          viewOnly: option.readOnly === true,
        }
      }
      return {
        kind: "text" as const,
        text: option?.label ?? filterPlaceholder,
      }
    }

    if (selectedCopyGroup) {
      return { kind: "text" as const, text: selectedCopyGroup.name }
    }
    if (selectedAccountParts) {
      return {
        kind: "parts" as const,
        name: selectedAccountParts.name,
        accountNumberTail: selectedAccountParts.accountNumberTail,
        secondary: selectedAccountParts.secondary,
        suffix: selectedAccountParts.suffix,
      }
    }
    return { kind: "text" as const, text: "Select Account" }
  }, [
    filterOptions,
    filterPlaceholder,
    filterValue,
    isFilterMode,
    selectedAccountParts,
    selectedCopyGroup,
  ])

  const triggerPartsHoverTitle = useMemo(() => {
    if (triggerLabel.kind !== "parts") return undefined
    if (isFilterMode && filterValue) {
      const option = filterOptions.find((opt) => opt.value === filterValue)
      if (option?.label) return option.label
    }
    if (selectedAccount) {
      return formatTradingAccountSelectorHoverTitle({
        name: selectedAccount.name,
        size: selectedAccount.size,
        account_number: selectedAccount.account_number,
        mode: selectedAccount.mode,
      })
    }
    return undefined
  }, [
    filterOptions,
    filterValue,
    isFilterMode,
    selectedAccount,
    triggerLabel,
  ])

  useLayoutEffect(() => {
    if (!open) {
      setMenuPosition(null)
      return
    }
    updateMenuPosition()
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    const vv = isPhoneWebTouchTarget() ? window.visualViewport : null
    vv?.addEventListener("resize", updateMenuPosition)
    vv?.addEventListener("scroll", updateMenuPosition)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
      vv?.removeEventListener("resize", updateMenuPosition)
      vv?.removeEventListener("scroll", updateMenuPosition)
    }
  }, [open, menuView, accountsExpanded, filterLayout, isFilterMode])

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node
      if (rootRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      setMenuView("accounts")
      setAccountsExpanded(false)
    }
  }, [open])

  function closeMenu() {
    setOpen(false)
    setMenuView("accounts")
    setAccountsExpanded(false)
  }

  function handleManageAccounts() {
    navigateToManageAccounts(router)
    closeMenu()
  }

  function handleManageCopyGroups() {
    router.push(MANAGE_COPY_GROUPS_SETTINGS_HREF)
    closeMenu()
  }

  function handleSelectAccount(acc: TradeAccountOption) {
    if (isFilterMode) {
      onFilterChange?.(
        filterOptions.find((opt) => opt.value.includes(`|${acc.id}`))?.value ??
          acc.id
      )
    } else {
      onSelectCopyGroup?.(null)
      onSelect?.(acc)
    }
    closeMenu()
  }

  function handleSelectFilterOption(value: string) {
    onFilterChange?.(value)
    closeMenu()
  }

  function handleSelectCopyGroup(group: CopyTradingGroup) {
    if (isFilterMode) {
      onFilterChange?.(copyGroupFilterValue(group.id))
    } else {
      onSelect?.(null)
      onSelectCopyGroup?.(group.id)
    }
    closeMenu()
  }

  const groupedMenuEntries = useMemo(
    () =>
      isFilterMode
        ? []
        : buildTradeAccountPickerMenuEntries(accounts, accountScope),
    [accounts, accountScope, isFilterMode]
  )

  const totalAccountRows = isFilterMode
    ? filterOptions.length
    : tradeAccountPickerMenuAccountCount(groupedMenuEntries)

  const visibleGroupedEntries = useMemo(
    () =>
      sliceTradeAccountPickerMenuEntries(
        groupedMenuEntries,
        collapsedAccountLimit,
        accountsExpanded
      ),
    [groupedMenuEntries, collapsedAccountLimit, accountsExpanded]
  )

  const showViewMoreAccounts =
    !isFilterMode &&
    !accountsExpanded &&
    totalAccountRows > collapsedAccountLimit

  const filterAccountRows = isFilterMode
    ? filterOptions.map((opt) => ({
        key: opt.value,
        labelName: opt.labelName ?? opt.label,
        labelAccountNumberTail: opt.labelAccountNumberTail ?? null,
        labelSecondary: opt.labelSecondary ?? "",
        labelSuffix: opt.labelSuffix ?? "",
        onClick: () => handleSelectFilterOption(opt.value),
      }))
    : []

  const showViewMoreFilterAccounts =
    isFilterMode &&
    !accountsExpanded &&
    filterAccountRows.length > collapsedAccountLimit

  const visibleFilterAccountRows = showViewMoreFilterAccounts
    ? filterAccountRows.slice(0, collapsedAccountLimit)
    : filterAccountRows

  const accountListBeforeDivider =
    (isFilterMode || showCopyTrading) &&
    (isFilterMode ? filterAccountRows.length > 0 : totalAccountRows > 0)

  const accountListScrollClassName = cn(
    "tt-trade-account-picker-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain",
    menuPosition?.maxHeight == null && "max-h-60"
  )

  const accountsPanelFooter = (
    <div
      className="tt-trade-account-picker-footer shrink-0 bg-[color:var(--tt-surface)]"
      data-tt-account-picker-footer=""
    >
      <DropdownDivider />
      <ManageRow onClick={handleManageAccounts}>
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Settings className="size-4 shrink-0 opacity-80" aria-hidden />
          <span className="min-w-0 truncate">Manage Accounts</span>
        </span>
      </ManageRow>
      {!isFilterMode && onOpenCreate ? (
        !disableCreate ? (
          <ItemRow
            onClick={() => {
              onOpenCreate()
              closeMenu()
            }}
            className="cursor-pointer px-3 py-2 text-sm text-green-400 hover:bg-[#1f2937]"
          >
            <RowText>➕ Add Account</RowText>
          </ItemRow>
        ) : (
          <div className="px-3 py-2 text-sm text-amber-300/90">
            Upgrade to Pro to add more accounts
          </div>
        )
      ) : null}
    </div>
  )

  const accountsPanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0">
        {isFilterMode ? (
          <ItemRow onClick={() => handleSelectFilterOption("all")}>
            {filterPlaceholder}
          </ItemRow>
        ) : null}

        {showCopyTradingInFilter || showCopyTradingForEntry ? (
          <ActionRow onClick={() => setMenuView("copy-groups")}>
            Copy Trading
            {showCopyTradingInFilter && !isPro ? (
              <span className="ml-1.5 text-xs font-normal text-gray-400">
                (view only)
              </span>
            ) : null}
          </ActionRow>
        ) : null}

        {accountListBeforeDivider ? <DropdownDivider /> : null}
      </div>

      <div className={accountListScrollClassName}>
        {isFilterMode ? (
          <>
            {visibleFilterAccountRows.map((row) => {
              const opt = filterOptions.find((o) => o.value === row.key)
              return (
                <ItemRow
                  key={row.key}
                  onClick={row.onClick}
                  className={
                    opt?.readOnly
                      ? ACCOUNT_DROPDOWN_VIEW_ONLY_ITEM_CLASS
                      : ACCOUNT_DROPDOWN_ITEM_CLASS
                  }
                >
                  <TradingAccountSelectorLabel
                    name={row.labelName}
                    accountNumberTail={row.labelAccountNumberTail}
                    secondary={row.labelSecondary ?? ""}
                    suffix={row.labelSuffix ?? ""}
                    viewOnly={opt?.readOnly}
                    title={opt?.label}
                    truncate
                  />
                </ItemRow>
              )
            })}
            {showViewMoreFilterAccounts ? (
              <ActionRow onClick={() => setAccountsExpanded(true)}>
                View More Accounts
              </ActionRow>
            ) : null}
          </>
        ) : totalAccountRows === 0 ? (
          <div className="space-y-2 px-3 py-2">
            <p className="text-sm text-gray-400">
              {accountScope === "backtest_only"
                ? "No Backtest accounts yet. Create a Backtest account to log simulated trades."
                : "No accounts available. Add an account to continue."}
            </p>
          </div>
        ) : (
          <>
            {visibleGroupedEntries.map((entry) => {
              if (entry.type === "section") {
                return <SectionHeader key={entry.id} label={entry.label} />
              }
              const parts = formatTradingAccountSelectorParts({
                name: entry.account.name,
                size: entry.account.size,
                account_number: entry.account.account_number,
                mode: entry.account.mode,
              })
              return (
                <ItemRow
                  key={String(entry.account.id)}
                  onClick={() => handleSelectAccount(entry.account)}
                >
                  <TradingAccountSelectorLabel
                    name={parts.name}
                    accountNumberTail={parts.accountNumberTail}
                    secondary={parts.secondary}
                    suffix={parts.suffix}
                    title={formatTradingAccountSelectorHoverTitle({
                      name: entry.account.name,
                      size: entry.account.size,
                      account_number: entry.account.account_number,
                      mode: entry.account.mode,
                    })}
                    truncate
                  />
                </ItemRow>
              )
            })}
            {showViewMoreAccounts ? (
              <ActionRow onClick={() => setAccountsExpanded(true)}>
                View More Accounts
              </ActionRow>
            ) : null}
          </>
        )}
      </div>

      {accountsPanelFooter}
    </div>
  )

  const copyGroupsPanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0">
        <ItemRow onClick={() => setMenuView("accounts")}>
          ← Single Accounts
        </ItemRow>

        <DropdownDivider />

        {isFilterMode ? (
          <ItemRow
            onClick={() => {
              onFilterChange?.(COPY_TRADING_ALL_FILTER_KEY)
              closeMenu()
            }}
          >
            All Copy Trading Accounts
          </ItemRow>
        ) : null}

        {isFilterMode && copyGroups.length > 0 ? <DropdownDivider /> : null}
      </div>

      <div className={accountListScrollClassName}>
        {copyGroups.length === 0 ? (
          <div className="px-3 py-2 text-sm text-gray-400">
            No copy trading groups yet.
          </div>
        ) : (
          copyGroups.map((group) => (
            <ItemRow
              key={group.id}
              onClick={() => handleSelectCopyGroup(group)}
              className={
                isFilterMode && !isPro
                  ? ACCOUNT_DROPDOWN_VIEW_ONLY_ITEM_CLASS
                  : ACCOUNT_DROPDOWN_ITEM_CLASS
              }
            >
              <span
                className={cn(
                  ACCOUNT_DROPDOWN_ROW_TEXT_CLASS,
                  isFilterMode && !isPro && READABLE_PRIMARY_CLASS
                )}
              >
                {group.name}
              </span>
            </ItemRow>
          ))
        )}
      </div>

      <div className="shrink-0 bg-[color:var(--tt-surface)]">
        <DropdownDivider />
        <ManageRow onClick={handleManageCopyGroups}>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Settings className="size-4 shrink-0 opacity-80" aria-hidden />
            <span className="min-w-0 truncate">Manage Copy Trading Groups</span>
          </span>
        </ManageRow>
      </div>
    </div>
  )

  return (
    <div
      className={cn(
        isFilterMode
          ? filterLayout === "v2"
            ? ACCOUNT_DROPDOWN_V2_FILTER_WRAPPER_CLASS
            : filterLayout === "dashboard"
              ? ACCOUNT_DROPDOWN_DASHBOARD_FILTER_WRAPPER_CLASS
              : ACCOUNT_DROPDOWN_FILTER_WRAPPER_CLASS
          : "flex min-w-0 flex-col gap-2 sm:flex-row sm:items-stretch",
        !isFilterMode && ACCOUNT_DROPDOWN_SUBMISSION_WRAPPER_CLASS,
        className
      )}
    >
      <div
        ref={rootRef}
        className={cn(
          "relative w-full min-w-0 trade-account-picker",
          !isFilterMode && "flex-1 md:flex-none"
        )}
      >
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => {
            if (!open) onPickerOpen?.()
            setOpen((prev) => !prev)
          }}
          className={resolvedTriggerClassName}
        >
          <span className="flex min-w-0 flex-1 items-center text-left">
            {triggerLabel.kind === "parts" ? (
              <TradingAccountSelectorLabel
                name={triggerLabel.name}
                accountNumberTail={triggerLabel.accountNumberTail}
                secondary={
                  "secondary" in triggerLabel ? triggerLabel.secondary : ""
                }
                suffix={triggerLabel.suffix}
                viewOnly={"viewOnly" in triggerLabel && triggerLabel.viewOnly}
                title={triggerPartsHoverTitle}
                truncate
              />
            ) : (
              <span className={cn(ACCOUNT_DROPDOWN_ROW_TEXT_CLASS, "text-left")}>
                {triggerLabel.text}
              </span>
            )}
          </span>
          <span className="shrink-0 text-gray-400" aria-hidden="true">
            ▾
          </span>
        </button>

        {open && menuPosition
          ? createPortal(
              <div
                ref={menuRef}
                className={cn(
                  ACCOUNT_DROPDOWN_PORTAL_MENU_CLASS,
                  portalMenuClassName,
                  isFilterMode && "tt-trades-v2-portaled-menu",
                  "tt-trade-account-picker-portal flex min-h-0 max-h-none flex-col overflow-hidden p-0"
                )}
                style={{
                  top: menuPosition.top,
                  left: menuPosition.left,
                  width: menuPosition.width,
                  minWidth: menuPosition.width,
                  maxWidth: menuPosition.width,
                  boxSizing: "border-box",
                  maxHeight: menuPosition.maxHeight,
                  height:
                    menuPosition.maxHeight != null
                      ? menuPosition.maxHeight
                      : undefined,
                }}
              >
                {showCopyTrading ? (
                  <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
                    <div
                      className={cn(
                        "flex h-full min-h-0 w-[200%] max-w-[200%] flex-1 transition-transform duration-200 ease-out",
                        menuView === "copy-groups"
                          ? "-translate-x-1/2"
                          : "translate-x-0"
                      )}
                    >
                      <div className="flex h-full min-h-0 w-1/2 shrink-0 flex-col">
                        {accountsPanel}
                      </div>
                      <div className="flex h-full min-h-0 w-1/2 shrink-0 flex-col">
                        {copyGroupsPanel}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col">{accountsPanel}</div>
                )}
              </div>,
              document.body
            )
          : null}
      </div>

      {!isFilterMode && showExternalCreateButton && onOpenCreate ? (
        <button
          type="button"
          onClick={onOpenCreate}
          disabled={disableCreate}
          className="shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed whitespace-normal text-center sm:whitespace-nowrap"
        >
          {disableCreate ? "Upgrade to Pro to add more accounts" : "+ Create Account"}
        </button>
      ) : null}
    </div>
  )
}

export {
  copyGroupFilterValue,
  isCopyGroupFilterValue,
  MANAGE_COPY_GROUPS_SETTINGS_HREF,
}
