"use client"

import Link from "next/link"
import {
  ArrowUpDown,
  BarChart3,
  Clock,
  LineChart,
  type LucideIcon,
} from "lucide-react"
import EmptyState from "@/app/components/ui/EmptyState"

export type DashboardWidgetEmptyVariant =
  | "no-trades"
  | "needs-more-trades"
  | "needs-direction"
  | "needs-duration"

const COPY: Record<
  DashboardWidgetEmptyVariant,
  { icon: LucideIcon; title: string; description: string }
> = {
  "no-trades": {
    icon: LineChart,
    title: "Upload your first trade to unlock this insight",
    description:
      "Add a trade manually or import your history to start tracking performance.",
  },
  "needs-more-trades": {
    icon: BarChart3,
    title: "Complete more trades to unlock this statistic",
    description:
      "Keep journaling to reveal trends, patterns, and performance breakdowns.",
  },
  "needs-direction": {
    icon: ArrowUpDown,
    title: "Add trade direction to unlock this comparison",
    description:
      "Include long or short on your trades to compare side performance.",
  },
  "needs-duration": {
    icon: Clock,
    title: "Add hold time to unlock this insight",
    description:
      "Include entry and exit times to analyze how long your winners and losers run.",
  },
}

type DashboardWidgetEmptyStateProps = {
  variant: DashboardWidgetEmptyVariant
  showImportCsv?: boolean
  className?: string
}

export default function DashboardWidgetEmptyState({
  variant,
  showImportCsv = false,
  className,
}: DashboardWidgetEmptyStateProps) {
  const { icon: Icon, title, description } = COPY[variant]

  return (
    <EmptyState
      icon={
        <Icon
          className="h-6 w-6 text-[color:var(--tt-text-accent)]"
          strokeWidth={1.75}
          aria-hidden
        />
      }
      title={title}
      description={description}
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link href="/app" className="tt-v2-btn-primary text-sm">
            Add Trade
          </Link>
          {showImportCsv ? (
            <Link href="/import" className="tt-v2-btn-secondary text-sm">
              Import CSV
            </Link>
          ) : null}
        </div>
      }
      className={className}
    />
  )
}