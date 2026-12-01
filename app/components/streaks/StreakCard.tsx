import type { StreakStats } from "@/lib/userStreaksLogic"

type StreakCardProps = {
  icon: string
  title: string
  description: string
  stats: StreakStats
  loading?: boolean
  variant?: "default" | "primary"
}

export default function StreakCard({
  icon,
  title,
  description,
  stats,
  loading = false,
  variant = "default",
}: StreakCardProps) {
  const progressPct = Math.round(stats.progressRatio * 100)
  const nextLabel =
    stats.nextMilestone != null
      ? `${stats.current} / ${stats.nextMilestone}`
      : `${stats.current}`

  return (
    <article
      className={`tt-streak-card${variant === "primary" ? " tt-streak-card--primary" : ""}`}
    >
      <div className="mb-4">
        <h2 className="tt-streak-card-title">
          <span aria-hidden>{icon}</span> {title}
        </h2>
        <p className="tt-streak-card-desc">{description}</p>
      </div>

      {loading ? (
        <div className="tt-streak-card-skeleton flex-1">
          <div className="tt-streak-card-skeleton-bar" />
          <div className="tt-streak-card-skeleton-line" />
        </div>
      ) : (
        <div className="mt-auto space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
            <div>
              <p className="tt-streak-card-stat-label">Current</p>
              <p className="tt-streak-card-stat-value">{stats.current}</p>
              <p className="tt-streak-card-stat-unit">{stats.unitLabel}</p>
            </div>
            <div>
              <p className="tt-streak-card-stat-label">Longest</p>
              <p className="tt-streak-card-stat-value tt-streak-card-stat-value--longest">
                {stats.longest}
              </p>
              <p className="tt-streak-card-stat-unit">{stats.unitLabel}</p>
            </div>
            <div>
              <p className="tt-streak-card-stat-label">Next goal</p>
              <p className="tt-streak-card-stat-value tt-streak-card-stat-value--goal">
                {stats.nextMilestone ?? "—"}
              </p>
              <p className="tt-streak-card-stat-unit">
                {stats.nextMilestone != null ? stats.unitLabel : "Maxed"}
              </p>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--tt-text-secondary)]">
              <span>Progress</span>
              <span className="font-medium tabular-nums text-[var(--tt-text)]">
                {nextLabel}
              </span>
            </div>
            <div className="tt-streak-card-progress-track">
              <div
                className="tt-streak-card-progress-fill"
                style={{ width: `${progressPct}%` }}
                role="progressbar"
                aria-valuenow={progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progress toward next milestone for ${title}`}
              />
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
