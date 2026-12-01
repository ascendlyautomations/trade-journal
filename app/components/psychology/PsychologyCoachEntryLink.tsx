"use client"

import Link from "next/link"

type PsychologyCoachEntryLinkProps = {
  href?: string
  className?: string
  variant?: "legacy" | "v2"
}

/** Primary coach entry — always shown on analytics detail (iOS coach route). */
export default function PsychologyCoachEntryLink({
  href = "/psychology/coach",
  className,
  variant = "legacy",
}: PsychologyCoachEntryLinkProps) {
  const defaultClass =
    variant === "v2"
      ? "tt-psych-v2-coach-btn"
      : "flex w-full items-center justify-center rounded-lg bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 max-md:min-h-11"
  return (
    <Link
      href={href}
      className={className ?? defaultClass}
      data-testid="psychologyCoach.open"
    >
      Open Psychology Coach
    </Link>
  )
}
