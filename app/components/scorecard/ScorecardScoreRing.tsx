"use client"

import { cn } from "@/app/components/ui/cn"

export type ScorecardScoreRingProps = {
  score: number | null
  buildingProgress?: number | null
  buildingCaption?: string
  size?: number
  lineWidth?: number
  className?: string
  testId?: string
  /** Center label layout: default (score + "Score"), outOf100 (/ 100), or percent (72%). */
  centerVariant?: "default" | "outOf100" | "percent"
}

export default function ScorecardScoreRing({
  score,
  buildingProgress,
  buildingCaption = "Building",
  size = 96,
  lineWidth = 10,
  className,
  testId,
  centerVariant = "default",
}: ScorecardScoreRingProps) {
  const radius = (size - lineWidth) / 2
  const circumference = 2 * Math.PI * radius

  const targetFill =
    score != null
      ? Math.min(Math.max(score / 100, 0), 1)
      : buildingProgress != null
        ? Math.min(Math.max(buildingProgress, 0), 1)
        : 0

  const strokeDashoffset = circumference * (1 - targetFill)
  const ringStroke = score != null ? "var(--tt-accent)" : "var(--tt-scorecard-ring-building, var(--tt-accent))"

  return (
    <div
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
      data-testid={testId}
      role="img"
      aria-label={
        score != null
          ? `Plan adherence score ${score} out of 100`
          : "Score building"
      }
    >
      <svg width={size} height={size} className="block -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--tt-border)"
          strokeWidth={lineWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringStroke}
          strokeWidth={lineWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
          style={{ opacity: score != null || targetFill > 0 ? 1 : 0.35 }}
        />
      </svg>
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
        style={{ padding: lineWidth }}
      >
        {score != null ? (
          centerVariant === "outOf100" ? (
            <>
              <span
                className="tt-v2-metric font-bold leading-none"
                style={{ fontSize: size * 0.26 }}
              >
                {score}
              </span>
              <span
                className="font-medium leading-none text-[color:var(--tt-text-muted)]"
                style={{ fontSize: Math.max(size * 0.11, 10) }}
              >
                / 100
              </span>
            </>
          ) : centerVariant === "percent" ? (
            <span
              className="tt-v2-metric font-bold leading-none tabular-nums"
              style={{ fontSize: size * 0.24 }}
            >
              {score}%
            </span>
          ) : (
            <>
              <span
                className="tt-v2-metric font-bold leading-none"
                style={{ fontSize: size * 0.28 }}
              >
                {score}
              </span>
              <span className="mt-0.5 text-[10px] font-medium text-[color:var(--tt-text-muted)]">
                Score
              </span>
            </>
          )
        ) : (
          <span
            className="text-center text-xs font-semibold leading-tight text-[color:var(--tt-text-secondary)]"
            style={{ fontSize: Math.max(size * 0.14, 11) }}
          >
            {buildingCaption}
          </span>
        )}
      </div>
    </div>
  )
}