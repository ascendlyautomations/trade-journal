"use client"

import { buttonVariants, cn } from "@/app/components/ui"

type Props = {
  status: "idle" | "loading" | "ready" | "error"
  onRetry?: () => void
  className?: string
}

export default function EntitlementStatusNotice({
  status,
  onRetry,
  className,
}: Props) {
  const failed = status === "error"
  return (
    <div
      className={cn(
        "rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-4 py-4 text-sm text-[color:var(--tt-text)]",
        className
      )}
      role={failed ? "alert" : "status"}
    >
      <p className="font-medium text-[color:var(--tt-text)]">
        {failed ? "Could not verify your plan" : "Checking your plan"}
      </p>
      <p className="mt-1 text-[color:var(--tt-text-secondary)]">
        {failed
          ? "TradeTraxs could not confirm Pro access. Nothing was charged. Try again."
          : "Confirming your subscription before showing plan options."}
      </p>
      {failed && onRetry ? (
        <button
          type="button"
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "mt-3")}
          onClick={onRetry}
        >
          Try again
        </button>
      ) : null}
    </div>
  )
}
