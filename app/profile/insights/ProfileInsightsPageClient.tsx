"use client"

import "./profileInsightsV2Canvas.css"
import { useCallback, useEffect, useMemo, useState } from "react"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { READABLE_SECTION_TITLE_CLASS } from "@/lib/readableTextStyles"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Info } from "lucide-react"
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import ChartWhenSized from "@/app/components/dashboard/ChartWhenSized"
import {
  chartAxisTick,
  chartStrokePositive,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import { supabase } from "@/lib/supabaseClient"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import { fetchProfileInsightsBootstrap } from "@/lib/profileInsights/bootstrapRepository"
import type {
  ProfileInsightsBootstrapV1,
  ProfileInsightsDayRange,
  ProfileInsightsQuery,
  TopContentRow,
} from "@/lib/profileInsights/contract"

type ProfileInsightsScope =
  | { kind: "preset"; days: ProfileInsightsDayRange }
  | { kind: "custom"; startYmd: string; endYmd: string }

const PRESET_RANGES: { days: ProfileInsightsDayRange; label: string }[] = [
  { days: 7, label: "7 Days" },
  { days: 30, label: "30 Days" },
  { days: 90, label: "90 Days" },
]

function scopeToQuery(scope: ProfileInsightsScope): ProfileInsightsQuery {
  if (scope.kind === "custom") {
    return { kind: "custom", startYmd: scope.startYmd, endYmd: scope.endYmd }
  }
  return { kind: "preset", days: scope.days }
}

type TopSort = "views" | "engagement"

function pctChange(current?: number, prior?: number): string | null {
  if (current == null || prior == null || prior <= 0) return null
  const pct = ((current - prior) / prior) * 100
  const sign = pct >= 0 ? "+" : ""
  return `${sign}${Math.round(pct)}% vs prior period`
}

function engagementRateInfoBody(
  bootstrap: ProfileInsightsBootstrapV1
): string {
  return (
    bootstrap.meta.engagement_rate_definition ??
    "Total engagement divided by content views in this period. Self-views are excluded. Stories are included in content views."
  )
}

function MetricTitleWithInfo({
  title,
  infoBody,
}: {
  title: string
  infoBody: string
}) {
  const [showsInfo, setShowsInfo] = useState(false)

  return (
    <div className="relative flex items-baseline gap-0.5">
      <p className="tt-profile-insights-v2-muted text-xs">{title}</p>
      <button
        type="button"
        className="rounded-full p-0.5 text-[color:var(--tt-text-muted)] hover:text-[color:var(--tt-text)]"
        aria-label={`About ${title}`}
        aria-expanded={showsInfo}
        onClick={() => setShowsInfo((open) => !open)}
      >
        <Info className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden />
      </button>
      {showsInfo ? (
        <div
          role="tooltip"
          className="tt-profile-insights-v2-tooltip absolute left-0 top-full z-20 mt-2 w-60 p-3 text-left"
        >
          <p className="text-xs font-semibold text-[color:var(--tt-text)]">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-[color:var(--tt-text-secondary)]">
            {infoBody}
          </p>
        </div>
      ) : null}
    </div>
  )
}

function MetricCard({
  title,
  value,
  priorPct,
  infoBody,
}: {
  title: string
  value: string
  priorPct?: string | null
  infoBody?: string
}) {
  return (
    <div className="tt-profile-insights-v2-card">
      {infoBody ? (
        <MetricTitleWithInfo title={title} infoBody={infoBody} />
      ) : (
        <p className="tt-profile-insights-v2-muted text-xs">{title}</p>
      )}
      <p className="tt-profile-insights-v2-metric-value">{value}</p>
      {priorPct ? (
        <p
          className={`mt-1 text-xs ${
            priorPct.startsWith("-")
              ? "tt-profile-insights-v2-negative"
              : "tt-profile-insights-v2-positive"
          }`}
        >
          {priorPct}
        </p>
      ) : null}
    </div>
  )
}

function kindLabel(raw: string) {
  switch (raw) {
    case "post":
      return "Trades"
    case "profile_post":
      return "Posts"
    case "reel":
      return "Clips"
    case "achievement_post":
      return "Achievements"
    case "story":
      return "Stories"
    default:
      return raw
  }
}

function contentHref(row: TopContentRow): string | null {
  switch (row.content_kind) {
    case "post":
      return `/post/${row.content_id}`
    case "profile_post":
      return `/post/${row.content_id}`
    case "reel":
      return `/reel/${row.content_id}`
    case "achievement_post":
      return `/achievement/${row.content_id}`
    default:
      return null
  }
}

function ChartBlock({
  title,
  subtitle,
  points,
}: {
  title: string
  subtitle?: string
  points: { day: string; count: number }[]
}) {
  const data = useMemo(
    () =>
      points.map((p) => ({
        day: p.day.slice(5),
        count: p.count,
      })),
    [points]
  )
  if (!data.length) return null
  return (
    <section className="tt-profile-insights-v2-card">
      <h3 className={`text-sm ${READABLE_SECTION_TITLE_CLASS}`}>{title}</h3>
      {subtitle ? (
        <p className="tt-profile-insights-v2-muted mt-1 text-xs">{subtitle}</p>
      ) : null}
      <div className="mt-3 w-full">
        <ChartWhenSized height={160} className="h-40 w-full">
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="day" {...chartAxisTick(10)} />
            <YAxis {...chartAxisTick(10)} width={28} />
            <Tooltip {...chartTooltipStyles} />
            <Line type="monotone" dataKey="count" stroke={chartStrokePositive} dot={false} />
          </LineChart>
        </ResponsiveContainer>
        </ChartWhenSized>
      </div>
    </section>
  )
}

export default function ProfileInsightsPageClient() {
  const router = useRouter()
  const { user, loading: authLoading } = useUserProfile()
  const [scope, setScope] = useState<ProfileInsightsScope>({
    kind: "preset",
    days: 30,
  })
  const [bootstrap, setBootstrap] =
    useState<ProfileInsightsBootstrapV1 | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [topSort, setTopSort] = useState<TopSort>("views")
  const [showsCustomRange, setShowsCustomRange] = useState(false)
  const [customDraftStart, setCustomDraftStart] = useState("")
  const [customDraftEnd, setCustomDraftEnd] = useState("")

  const query = useMemo(() => scopeToQuery(scope), [scope])

  const enabled =
    isBackendV2Enabled("profileInsights") ||
    isBackendV2Enabled("feedRotatingRank")

  const load = useCallback(async () => {
    if (!user?.id || !enabled) return
    const isRefresh = bootstrap != null
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await fetchProfileInsightsBootstrap(supabase, query)
      if (data.meta.viewer_id !== user.id) {
        setError("Insights are only available for your own profile.")
        if (!isRefresh) setBootstrap(null)
        return
      }
      setBootstrap(data)
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not load insights."
      setError(message)
      if (!isRefresh) setBootstrap(null)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [bootstrap, enabled, query, user?.id])

  const openCustomRange = useCallback(() => {
    if (scope.kind === "custom") {
      setCustomDraftStart(scope.startYmd)
      setCustomDraftEnd(scope.endYmd)
    } else {
      setCustomDraftStart("")
      setCustomDraftEnd("")
    }
    setShowsCustomRange(true)
  }, [scope])

  const applyCustomRange = useCallback(() => {
    if (!customDraftStart.trim() || !customDraftEnd.trim()) return
    const start = customDraftStart.trim()
    const end = customDraftEnd.trim()
    const orderedStart = start <= end ? start : end
    const orderedEnd = start <= end ? end : start
    setScope({ kind: "custom", startYmd: orderedStart, endYmd: orderedEnd })
    setShowsCustomRange(false)
  }, [customDraftEnd, customDraftStart])

  useEffect(() => {
    if (authLoading) return
    if (!user?.id) {
      router.replace("/login")
      return
    }
    if (!enabled) return
    void load()
  }, [authLoading, enabled, load, router, user?.id])

  const topItems = useMemo(() => {
    if (!bootstrap) return []
    return topSort === "engagement"
      ? bootstrap.data.top_content_by_engagement ??
          bootstrap.data.top_content ??
          []
      : bootstrap.data.top_content_by_views ??
          bootstrap.data.top_content ??
          []
  }, [bootstrap, topSort])

  if (!enabled) {
    return (
      <main
        data-tt-profile-insights-v2
        className={`tt-profile-insights-v2-page mx-auto max-w-3xl px-4 py-8 text-[color:var(--tt-text-secondary)] ${AUTH_PAGE_CONTAINER_CLASS}`}
      >
        Profile Insights is not enabled for this environment.
      </main>
    )
  }

  return (
    <main
      data-tt-profile-insights-v2
      className={`tt-profile-insights-v2-page tt-profile-insights-v2-stack mx-auto max-w-3xl px-4 py-6 pb-24 ${AUTH_PAGE_CONTAINER_CLASS}`}
    >
      <header className="flex items-center justify-between gap-4">
        <div>
          <Link href="/profile" className="tt-profile-insights-v2-link">
            ← Profile
          </Link>
          <h1 className="tt-profile-insights-v2-title">Insights</h1>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        {PRESET_RANGES.map(({ days, label }) => (
          <button
            key={days}
            type="button"
            onClick={() => setScope({ kind: "preset", days })}
            className={`tt-profile-insights-v2-chip ${
              scope.kind === "preset" && scope.days === days
                ? "tt-profile-insights-v2-chip--selected"
                : ""
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={openCustomRange}
          className={`tt-profile-insights-v2-chip ${
            scope.kind === "custom" ? "tt-profile-insights-v2-chip--selected" : ""
          }`}
        >
          Custom
        </button>
      </div>

      {showsCustomRange ? (
        <div className="tt-profile-insights-v2-card">
          <p className="tt-profile-insights-v2-muted mb-2 text-sm">Custom Range</p>
          <div className="flex flex-wrap items-center gap-2">
            <NativeDateInput
              value={customDraftStart}
              onChange={(e) => setCustomDraftStart(e.target.value)}
              className="tt-v2-input h-11 min-w-0 flex-1 rounded-[var(--tt-radius-md)] px-3 text-sm"
              aria-label="Range start date"
            />
            <NativeDateInput
              value={customDraftEnd}
              onChange={(e) => setCustomDraftEnd(e.target.value)}
              className="tt-v2-input h-11 min-w-0 flex-1 rounded-[var(--tt-radius-md)] px-3 text-sm"
              aria-label="Range end date"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyCustomRange}
              className="tt-v2-btn-primary px-4 py-2 text-sm font-medium"
            >
              Apply Range
            </button>
            <button
              type="button"
              onClick={() => setShowsCustomRange(false)}
              className="tt-v2-btn-secondary px-4 py-2 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {loading && !bootstrap ? (
        <p className="tt-profile-insights-v2-muted text-sm">Loading insights…</p>
      ) : null}
      {refreshing ? (
        <p className="tt-profile-insights-v2-muted text-xs">Updating insights…</p>
      ) : null}
      {error ? (
        <div className="tt-profile-insights-v2-error">
          {error}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => void load()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {bootstrap ? (
        <>
          <section className="tt-profile-insights-v2-muted space-y-2 text-xs">
            {bootstrap.data.coverage.profile_visits_since ? (
              <p>
                Profile visits tracked since{" "}
                {new Date(
                  bootstrap.data.coverage.profile_visits_since
                ).toLocaleDateString()}
                .
              </p>
            ) : null}
            {bootstrap.data.coverage.content_views_since ? (
              <p>
                Content views tracked since{" "}
                {new Date(
                  bootstrap.data.coverage.content_views_since
                ).toLocaleDateString()}
                .
              </p>
            ) : (
              <p>Content view history starts when tracking is deployed.</p>
            )}
            {!bootstrap.data.coverage.follower_events_since ? (
              <p>
                Follower unfollows are tracked from deployment forward; earlier
                net growth may be incomplete.
              </p>
            ) : null}
          </section>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <MetricCard
              title="Profile visits"
              value={String(bootstrap.data.summary.profile_views ?? "—")}
              priorPct={pctChange(
                bootstrap.data.summary.profile_views,
                bootstrap.data.summary_prior.profile_views
              )}
            />
            <MetricCard
              title="Unique visitors"
              value={String(bootstrap.data.summary.unique_visitors ?? "—")}
              priorPct={pctChange(
                bootstrap.data.summary.unique_visitors,
                bootstrap.data.summary_prior.unique_visitors
              )}
            />
            <MetricCard
              title="Content views"
              value={String(bootstrap.data.summary.content_views ?? "—")}
              priorPct={pctChange(
                bootstrap.data.summary.content_views,
                bootstrap.data.summary_prior.content_views
              )}
            />
            <MetricCard
              title="Net followers"
              value={String(bootstrap.data.summary.net_followers ?? "—")}
              priorPct={pctChange(
                bootstrap.data.summary.net_followers,
                bootstrap.data.summary_prior.net_followers
              )}
            />
            <MetricCard
              title="Engagement"
              value={String(bootstrap.data.summary.total_engagement ?? "—")}
              priorPct={pctChange(
                bootstrap.data.summary.total_engagement,
                bootstrap.data.summary_prior.total_engagement
              )}
            />
            <MetricCard
              title="Engagement rate"
              value={
                bootstrap.data.summary.engagement_rate != null
                  ? `${(bootstrap.data.summary.engagement_rate * 100).toFixed(1)}%`
                  : "—"
              }
              infoBody={engagementRateInfoBody(bootstrap)}
            />
          </div>

          <ChartBlock
            title="Net follower growth"
            subtitle="Follows minus unfollows per day after follower event tracking started."
            points={bootstrap.data.series.follower_net_per_day ?? []}
          />
          <ChartBlock
            title="New followers"
            points={bootstrap.data.series.new_followers_per_day ?? []}
          />
          <ChartBlock
            title="Unfollows"
            points={bootstrap.data.series.unfollows_per_day ?? []}
          />

          <section className="tt-profile-insights-v2-card">
            <h3 className={`text-sm ${READABLE_SECTION_TITLE_CLASS}`}>
              Content views by type
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[color:var(--tt-text-secondary)]">
              {Object.entries(bootstrap.data.content_views_by_kind ?? {})
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([k, n]) => (
                  <li key={k} className="flex justify-between">
                    <span>{kindLabel(k)}</span>
                    <span className="tt-profile-insights-v2-muted tabular-nums">{n}</span>
                  </li>
                ))}
            </ul>
          </section>

          <section className="tt-profile-insights-v2-card">
            <h3 className={`text-sm ${READABLE_SECTION_TITLE_CLASS}`}>
              Engagement breakdown
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-[color:var(--tt-text-secondary)]">
              <li className="flex justify-between">
                <span>Likes</span>
                <span>{bootstrap.data.summary.likes ?? "—"}</span>
              </li>
              <li className="flex justify-between">
                <span>Comments</span>
                <span>{bootstrap.data.summary.comments ?? "—"}</span>
              </li>
              <li className="flex justify-between">
                <span>Saves</span>
                <span>{bootstrap.data.summary.saves ?? "—"}</span>
              </li>
              <li className="flex justify-between">
                <span>Shares (initiated)</span>
                <span>{bootstrap.data.summary.shares_initiated ?? "—"}</span>
              </li>
              <li className="flex justify-between">
                <span>Shares (completed)</span>
                <span>{bootstrap.data.summary.shares_completed ?? "—"}</span>
              </li>
            </ul>
          </section>

          <section className="tt-profile-insights-v2-card">
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-sm ${READABLE_SECTION_TITLE_CLASS}`}>Top content</h3>
              <select
                value={topSort}
                onChange={(e) => setTopSort(e.target.value as TopSort)}
                className="tt-profile-insights-v2-select"
              >
                <option value="views">Views</option>
                <option value="engagement">Engagement</option>
              </select>
            </div>
            {topItems.length === 0 ? (
              <p className="tt-profile-insights-v2-muted mt-3 text-sm">
                No ranked content in this period yet.
              </p>
            ) : (
              <ul className="tt-profile-insights-v2-list-divider mt-3">
                {topItems.map((row) => {
                  const href = contentHref(row)
                  const inner = (
                    <>
                      <span className="font-medium text-[color:var(--tt-text)]">
                        {kindLabel(row.content_kind)}
                      </span>
                      <span className="tt-profile-insights-v2-muted text-xs">
                        {row.views} views · {row.engagement} engagement
                      </span>
                    </>
                  )
                  return (
                    <li key={`${row.content_kind}:${row.content_id}`}>
                      {href ? (
                        <Link
                          href={href}
                          className="flex flex-col gap-0.5 py-3 hover:bg-[color:var(--tt-surface-hover)]"
                        >
                          {inner}
                        </Link>
                      ) : (
                        <div className="flex flex-col gap-0.5 py-3">{inner}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </main>
  )
}