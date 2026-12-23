"use client"

import { ACCOUNT_VIEW_ONLY_BADGE } from "@/lib/freePlanAccountSlots"
import { joinTradingAccountSelectorSegments } from "@/lib/tradeAccountDisplay"
import {
  READABLE_ACCOUNT_DROPDOWN_META_CLASS,
  READABLE_PRIMARY_CLASS,
  READABLE_VIEW_ONLY_BADGE_CLASS,
} from "@/lib/readableTextStyles"
import { cn } from "@/app/components/ui/cn"

function splitViewOnlySuffix(suffix: string): {
  badge: string | null
} {
  const badgeNeedle = ` • ${ACCOUNT_VIEW_ONLY_BADGE}`
  if (!suffix.includes(badgeNeedle)) return { badge: null }
  return { badge: badgeNeedle }
}

/** Owner account picker — `Name · size/type ·` **masked tail** on one line. */
export function TradingAccountSelectorLabel({
  name,
  accountNumberTail = null,
  secondary = "",
  suffix = "",
  className,
  viewOnly = false,
  title,
  truncate = false,
}: {
  name: string
  accountNumberTail?: string | null
  secondary?: string
  suffix?: string
  className?: string
  viewOnly?: boolean
  /** Native tooltip — defaults to the full composed label. */
  title?: string
  /** Ellipsize when the menu/trigger is narrower than the label. */
  truncate?: boolean
}) {
  const { badge } =
    viewOnly || suffix ? splitViewOnlySuffix(suffix) : { badge: null }

  const hoverTitle =
    title ??
  [
      joinTradingAccountSelectorSegments({ name, secondary, accountNumberTail }),
      badge ?? "",
    ]
      .filter(Boolean)
      .join("")
      .replace(/\s+/g, " ")
      .trim()

  const secondaryText = String(secondary ?? "").trim()
  const tail = accountNumberTail ? String(accountNumberTail).trim() : ""

  return (
    <span
      title={hoverTitle}
      className={cn(
        "block min-w-0 max-w-full text-left",
        truncate && "truncate whitespace-nowrap",
        !truncate && "whitespace-nowrap",
        READABLE_PRIMARY_CLASS,
        className
      )}
    >
      <span className="font-normal">{name}</span>
      {secondaryText ? (
        <>
          <span
            className={cn("font-normal", READABLE_ACCOUNT_DROPDOWN_META_CLASS)}
            aria-hidden
          >
            {" "}
            ·{" "}
          </span>
          <span className={cn("font-normal", READABLE_ACCOUNT_DROPDOWN_META_CLASS)}>
            {secondaryText}
          </span>
        </>
      ) : null}
      {tail ? (
        <>
          <span
            className={cn("font-normal", READABLE_ACCOUNT_DROPDOWN_META_CLASS)}
            aria-hidden
          >
            {" "}
            ·{" "}
          </span>
          <span className="font-semibold tabular-nums">{tail}</span>
        </>
      ) : null}
      {badge ? (
        <span className={cn("font-normal", READABLE_VIEW_ONLY_BADGE_CLASS)}>
          {badge}
        </span>
      ) : null}
    </span>
  )
}