"use client"

import { cn } from "@/app/components/ui/cn"

export type PerformanceShareButtonProps = {
  onClick: () => void
  className?: string
  /** `dashboard` matches 34px mobile header controls; default `trades` toolbar sizing. */
  size?: "trades" | "dashboard"
  /** Web V2 dashboard toolbar ghost button */
  variant?: "default" | "v2"
  disabled?: boolean
  title?: string
}

export function PerformanceShareIcon({
  className,
}: {
  className?: string
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-4 w-4", className ?? "text-blue-300")}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4m0 0L8 6m4-4v12"
      />
    </svg>
  )
}

/** Performance share control used on /trades and dashboard filter bars. */
export default function PerformanceShareButton({
  onClick,
  className,
  size = "trades",
  variant = "default",
  disabled = false,
  title,
}: PerformanceShareButtonProps) {
  if (variant === "v2") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={cn(
          "tt-dash-v2-btn-ghost tt-dash-v2-toolbar-control inline-flex gap-1.5",
          className
        )}
        title={title ?? "Share performance"}
        aria-label="Share performance"
      >
        <PerformanceShareIcon className="text-[color:var(--tt-text-secondary)]" />
        <span>Share</span>
      </button>
    )
  }

  const mobileClass =
    size === "dashboard"
      ? "inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md bg-white/10 transition hover:bg-white/20"
      : "order-3 flex h-10 w-10 items-center justify-center rounded bg-white/10 hover:bg-white/20"

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        mobileClass,
        "md:order-2 md:h-[34px] md:w-auto md:rounded-md md:px-3 md:py-1 md:text-sm md:text-white disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/10",
        className
      )}
      title={title ?? "Share performance"}
      aria-label="Share performance"
    >
      <PerformanceShareIcon />
    </button>
  )
}
