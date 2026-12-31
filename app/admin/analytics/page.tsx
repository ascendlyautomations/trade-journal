"use client"

import { useEffect, useMemo, useState } from "react"
import {
  DAU_DEFINITION,
  type AdminAnalyticsBundle,
  type DailyCountPoint,
  fetchAdminAnalyticsBundle,
} from "@/lib/adminAnalytics"
import {
  LEGACY_ACTIVITY_DAU_DEFINITION,
  PRODUCT_DAU_DEFINITION,
  type AdminProductAnalyticsBundle,
  type ProductDailyCountPoint,
  fetchAdminProductAnalyticsBundle,
  formatMetricUnavailable,
  retentionRateLabel,
  formatPercent,
} from "@/lib/adminProductAnalytics"
import {
  HISTORICAL_ENGAGEMENT_DEFINITION,
  HISTORICAL_EXECUTION_DATE_DEFINITION,
  fetchAdminHistoricalEngagementBundle,
  historicalRetentionRateLabel,
  type AdminHistoricalEngagementBundle,
} from "@/lib/adminHistoricalEngagement"
import {
  loadHistoricalEngagementQuery,
  saveHistoricalEngagementQuery,
  validateHistoricalEngagementQuery,
  type HistoricalEngagementQuery,
} from "@/lib/adminHistoricalEngagementFilters"
import { HistoricalEngagementFiltersBar } from "@/components/admin/HistoricalEngagementFiltersBar"
import {
  fetchAdminLifecycleAnalyticsBundle,
  retentionRateLabel as lifecycleRetentionLabel,
  type AdminLifecycleAnalyticsBundle,
} from "@/lib/adminLifecycleAnalytics"
import {
  loadLifecycleAnalyticsQuery,
  saveLifecycleAnalyticsQuery,
  validateLifecycleAnalyticsQuery,
  type AdminLifecycleAnalyticsQuery,
} from "@/lib/adminLifecycleAnalyticsFilters"
import { LifecycleAnalyticsFiltersBar } from "@/components/admin/LifecycleAnalyticsFiltersBar"
import { FunnelStagesTable } from "@/components/admin/FunnelStagesTable"
import { AdminMetricCard } from "@/app/components/admin/AdminMetricCard"
import {
  AdminAnalyticsLineChartCard,
  AdminProductActiveUsersChart,
  adminAnalyticsChartColors,
  chartDataOrPlaceholder,
} from "@/app/components/admin/analytics/AdminAnalyticsCharts"
import {
  AdminAnalyticsRangeToggle,
  AdminAnalyticsTabBar,
} from "@/app/components/admin/analytics/AdminAnalyticsTabBar"
import { AdminDataTable } from "@/app/components/admin/queue/AdminDataTable"
import { AdminPageHeader } from "@/app/components/admin/queue/AdminQueuePrimitives"
import {
  adminAnalyticsTabFetchFlags,
  type AdminAnalyticsTabId,
} from "@/lib/adminAnalyticsTabs"
import { useAdminPageAccess } from "@/lib/useAdminPageAccess"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
type SeriesRange = 7 | 30 | 90

export default function AdminAnalyticsPage() {
  const { checking, allowed } = useAdminPageAccess("analytics")
  const [activeTab, setActiveTab] = useState<AdminAnalyticsTabId>("overview")
  const [seriesDays, setSeriesDays] = useState<SeriesRange>(30)
  const fetchFlags = useMemo(() => adminAnalyticsTabFetchFlags(activeTab), [activeTab])
  const [bundle, setBundle] = useState<AdminAnalyticsBundle | null>(null)
  const [productBundle, setProductBundle] = useState<AdminProductAnalyticsBundle | null>(null)
  const [historicalQuery, setHistoricalQuery] = useState<HistoricalEngagementQuery>(() =>
    loadHistoricalEngagementQuery()
  )
  const [historicalBundle, setHistoricalBundle] = useState<AdminHistoricalEngagementBundle | null>(null)
  const [historicalLoading, setHistoricalLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [productLoadError, setProductLoadError] = useState<string | null>(null)
  const [historicalLoadError, setHistoricalLoadError] = useState<string | null>(null)
  const [lifecycleQuery, setLifecycleQuery] = useState<AdminLifecycleAnalyticsQuery>(() =>
    loadLifecycleAnalyticsQuery()
  )
  const [lifecycleBundle, setLifecycleBundle] = useState<AdminLifecycleAnalyticsBundle | null>(null)
  const [lifecycleLoading, setLifecycleLoading] = useState(false)
  const [lifecycleLoadError, setLifecycleLoadError] = useState<string | null>(null)

  const lifecycleValidation = useMemo(
    () => validateLifecycleAnalyticsQuery(lifecycleQuery),
    [lifecycleQuery]
  )

  const historicalValidation = useMemo(
    () => validateHistoricalEngagementQuery(historicalQuery),
    [historicalQuery]
  )

  const showTradingCharts =
    historicalQuery.activityFilter === "all" || historicalQuery.activityFilter === "trading"
  const showSocialCharts =
    historicalQuery.activityFilter === "all" || historicalQuery.activityFilter === "social"

  useEffect(() => {
    if (!allowed || !fetchFlags.legacy) return
    let cancelled = false
    void (async () => {
      setLoadError(null)
      const legacy = await fetchAdminAnalyticsBundle(supabase, seriesDays)
      if (cancelled) return
      if (legacy.error) {
        setLoadError(toUserFacingErrorMessage(legacy.error))
        setBundle(null)
      } else {
        setBundle(legacy.data)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [allowed, seriesDays, fetchFlags.legacy])

  useEffect(() => {
    if (!allowed || !fetchFlags.product) return
    let cancelled = false
    void (async () => {
      setProductLoadError(null)
      const product = await fetchAdminProductAnalyticsBundle(supabase, seriesDays)
      if (cancelled) return
      if (product.error) {
        setProductLoadError(toUserFacingErrorMessage(product.error))
        setProductBundle(null)
      } else {
        setProductBundle(product.data)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [allowed, seriesDays, fetchFlags.product])

  useEffect(() => {
    saveHistoricalEngagementQuery(historicalQuery)
  }, [historicalQuery])

  useEffect(() => {
    saveLifecycleAnalyticsQuery(lifecycleQuery)
  }, [lifecycleQuery])

  useEffect(() => {
    if (!allowed || !fetchFlags.lifecycle) return
    if (!lifecycleValidation.valid) {
      setLifecycleBundle(null)
      setLifecycleLoadError(null)
      setLifecycleLoading(false)
      return
    }
    let cancelled = false
    void (async () => {
      setLifecycleLoading(true)
      setLifecycleLoadError(null)
      const result = await fetchAdminLifecycleAnalyticsBundle(supabase, lifecycleQuery)
      if (cancelled) return
      setLifecycleLoading(false)
      if (result.error) {
        setLifecycleLoadError(toUserFacingErrorMessage(result.error))
        setLifecycleBundle(null)
      } else {
        setLifecycleBundle(result.data)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [allowed, lifecycleQuery, lifecycleValidation.valid, fetchFlags.lifecycle])

  useEffect(() => {
    if (!allowed || !fetchFlags.historical) return
    if (!historicalValidation.valid) {
      setHistoricalBundle(null)
      setHistoricalLoadError(null)
      setHistoricalLoading(false)
      return
    }
    let cancelled = false
    void (async () => {
      setHistoricalLoading(true)
      setHistoricalLoadError(null)
      const historical = await fetchAdminHistoricalEngagementBundle(supabase, historicalQuery)
      if (cancelled) return
      setHistoricalLoading(false)
      if (historical.error) {
        setHistoricalLoadError(toUserFacingErrorMessage(historical.error))
        setHistoricalBundle(null)
      } else {
        setHistoricalBundle(historical.data)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [allowed, historicalQuery, historicalValidation.valid, fetchFlags.historical])

  const usersChartData = useMemo(
    () => (bundle ? chartDataOrPlaceholder(bundle.series.usersPerDay) : []),
    [bundle]
  )
  const tradesChartData = useMemo(
    () => (bundle ? chartDataOrPlaceholder(bundle.series.tradesPerDay) : []),
    [bundle]
  )
  const postsChartData = useMemo(
    () => (bundle ? chartDataOrPlaceholder(bundle.series.postsPerDay) : []),
    [bundle]
  )

  if (checking || !allowed) {
    return (
      <p className="tt-admin-page-message">
        Checking admin access…
      </p>
    )
  }

  return (
    <div className="tt-admin-page tt-admin-queue-page space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <AdminPageHeader
          title="Platform analytics"
          subtitle="Product sessions, legacy activity, engagement history, and lifecycle funnels (UTC)."
        />
        <AdminAnalyticsRangeToggle seriesDays={seriesDays} onChange={setSeriesDays} />
      </div>
      <AdminAnalyticsTabBar active={activeTab} onChange={setActiveTab} />

      <div className="tt-admin-queue-panel space-y-6 p-3 md:p-4">
        {(activeTab === "overview" ||
          activeTab === "user-growth" ||
          activeTab === "product-usage" ||
          activeTab === "lifecycle") &&
        productLoadError ? (
          <div className="tt-admin-callout tt-admin-callout--warning">
            Product analytics unavailable. Deploy migration{" "}
            <code className="rounded bg-black/30 px-1">20261123160000_admin_product_analytics_bundle_audit_fixes.sql</code>{" "}
            after product analytics phase 1. {productLoadError}
          </div>
        ) : null}

        {productBundle &&
        (activeTab === "overview" ||
          activeTab === "user-growth" ||
          activeTab === "product-usage" ||
          activeTab === "lifecycle") ? (
          <>
            {activeTab === "overview" && productBundle.meta.notes.length > 0 ? (
              <section className="tt-admin-callout tt-admin-callout--info">
                <h2 className="font-semibold">Tracking notes</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--tt-text-muted)]">
                  {productBundle.meta.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {activeTab === "overview" ? (
            <section className="space-y-3">
              <h2 className="tt-admin-analytics-section-title">Product active users (tracked)</h2>
              <p className="tt-admin-analytics-section-sub">{PRODUCT_DAU_DEFINITION}</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <AdminMetricCard label="Total users" value={productBundle.overview.totalUsers} />
                <AdminMetricCard label="New signups today" value={productBundle.overview.newSignupsToday} />
                <AdminMetricCard
                  label="Product DAU"
                  value={formatMetricUnavailable(productBundle.overview.productDau)}
                  hint={PRODUCT_DAU_DEFINITION}
                />
                <AdminMetricCard
                  label="Product WAU"
                  value={formatMetricUnavailable(productBundle.overview.productWau)}
                />
                <AdminMetricCard
                  label="Product MAU"
                  value={formatMetricUnavailable(productBundle.overview.productMau)}
                />
                <AdminMetricCard
                  label="DAU / MAU"
                  value={
                    productBundle.overview.dauMauRatio != null
                      ? productBundle.overview.dauMauRatio.toFixed(2)
                      : "—"
                  }
                />
              </div>
            </section>
            ) : null}

            {activeTab === "user-growth" ? (
            <section className="space-y-3">
              <h2 className="tt-admin-analytics-section-title">Growth ({seriesDays}D)</h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AdminAnalyticsLineChartCard
                  title="Signups / day"
                  data={productBundle.growth.signupsPerDay}
                  color="#34d399"
                />
                <AdminProductActiveUsersChart
                  title="Product active users / day"
                  points={productBundle.growth.productActiveUsersPerDay}
                  trackingStart={productBundle.meta.productTrackingStartDate}
                />
              </div>
            </section>
            ) : null}

            {activeTab === "lifecycle" ? (
            <section className="space-y-3">
              <h2 className="tt-admin-analytics-section-title">Product retention</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <AdminMetricCard
                  label="D1 retention"
                  value={retentionRateLabel(
                    productBundle.retention.d1Rate,
                    productBundle.retention.d1MatureCohortSize,
                    productBundle.retention.insufficientData
                  )}
                  hint={`Mature cohort (≥1d): ${productBundle.retention.d1MatureCohortSize}`}
                />
                <AdminMetricCard
                  label="D7 retention"
                  value={retentionRateLabel(
                    productBundle.retention.d7Rate,
                    productBundle.retention.d7MatureCohortSize,
                    productBundle.retention.insufficientData
                  )}
                  hint={`Mature cohort (≥7d): ${productBundle.retention.d7MatureCohortSize}`}
                />
                <AdminMetricCard
                  label="D30 retention"
                  value={retentionRateLabel(
                    productBundle.retention.d30Rate,
                    productBundle.retention.d30MatureCohortSize,
                    productBundle.retention.insufficientData
                  )}
                  hint={`Mature cohort (≥30d): ${productBundle.retention.d30MatureCohortSize}`}
                />
              </div>
              <AdminAnalyticsLineChartCard
                title="Returning users / day"
                data={productBundle.retention.returningUsersPerDay}
                color="#a78bfa"
              />
            </section>
            ) : null}

            {activeTab === "product-usage" ? (
            <>
            <section className="space-y-3">
              <h2 className="tt-admin-analytics-section-title">Trading activity</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <AdminMetricCard
                  label="Trades / active trader (today)"
                  value={formatMetricUnavailable(productBundle.trading.tradesPerActiveTraderLatestDay)}
                />
                <AdminMetricCard
                  label="Manually entered trades"
                  value={productBundle.trading.importTotalsInPeriod.manualEntered}
                  hint="import_source = manual"
                />
                <AdminMetricCard
                  label="Legacy trades (unset source)"
                  value={productBundle.trading.importTotalsInPeriod.unsetImportSource}
                  hint="Missing import_source on older rows"
                />
                <AdminMetricCard label="CSV trades" value={productBundle.trading.importTotalsInPeriod.csv} />
                <AdminMetricCard label="Broker trades" value={productBundle.trading.importTotalsInPeriod.broker} />
              </div>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AdminAnalyticsLineChartCard title="Trades created / day" data={productBundle.trading.tradesCreatedPerDay} color="#60a5fa" />
                <AdminAnalyticsLineChartCard title="Active traders / day" data={productBundle.trading.activeTradersPerDay} color="#f472b6" />
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-white">Social & feature engagement</h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AdminAnalyticsLineChartCard title="Profile views / day" data={productBundle.social.profileViewsPerDay} color="#fbbf24" />
                <AdminAnalyticsLineChartCard
                  title="Unique profile viewers / day"
                  data={productBundle.social.uniqueProfileViewersPerDay}
                  color="#f59e0b"
                />
                <AdminAnalyticsLineChartCard title="Posts / day" data={productBundle.social.postsPerDay} color="#34d399" />
                <AdminAnalyticsLineChartCard
                  title="Feature engagement events / day"
                  data={productBundle.social.featureEngagementPerDay}
                  color="#38bdf8"
                />
              </div>
              {productBundle.features.topFeatures.length > 0 ? (
                <AdminDataTable>
                  <thead>
                    <tr>
                      <th>Feature</th>
                      <th>Uses</th>
                      <th>Unique users</th>
                      <th>Web</th>
                      <th>iOS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productBundle.features.topFeatures.map((row) => (
                      <tr key={row.feature}>
                        <td className="font-medium">{row.feature || "—"}</td>
                        <td className="tabular-nums">{row.useCount}</td>
                        <td className="tabular-nums">{row.uniqueUsers}</td>
                        <td className="tabular-nums">{row.webUniqueUsers}</td>
                        <td className="tabular-nums">{row.iosUniqueUsers}</td>
                      </tr>
                    ))}
                  </tbody>
                </AdminDataTable>
              ) : null}
            </section>

            {productBundle.traxsProPreview.available ? (
              <section className="space-y-3">
                <h2 className="text-lg font-semibold text-white">TraxsPro interactive preview</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <AdminMetricCard label="Preview starts" value={productBundle.traxsProPreview.funnelTotals.starts} />
                  <AdminMetricCard label="Preview exits" value={productBundle.traxsProPreview.funnelTotals.exits} />
                  <AdminMetricCard label="Upgrade taps" value={productBundle.traxsProPreview.funnelTotals.upgradeTaps} />
                  <AdminMetricCard
                    label="Start → upgrade"
                    value={formatPercent(productBundle.traxsProPreview.funnelTotals.startToUpgradeRate)}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <AdminAnalyticsLineChartCard title="Preview starts / day" data={productBundle.traxsProPreview.startsPerDay} color="#818cf8" />
                  <AdminAnalyticsLineChartCard title="Preview exits / day" data={productBundle.traxsProPreview.exitsPerDay} color="#94a3b8" />
                  <AdminAnalyticsLineChartCard
                    title="Upgrade taps / day"
                    data={productBundle.traxsProPreview.upgradeTapsPerDay}
                    color="#4ade80"
                  />
                </div>
              </section>
            ) : null}
            </>
            ) : null}
          </>
        ) : fetchFlags.product && !productLoadError && !productBundle ? (
          <p className="text-sm text-[var(--tt-text-muted)]">Loading product metrics…</p>
        ) : null}

        {(activeTab === "user-growth" || activeTab === "lifecycle") && (
        <section className="space-y-6 border-t border-[color:var(--tt-border-subtle)] pt-6">
          <LifecycleAnalyticsFiltersBar query={lifecycleQuery} onChange={setLifecycleQuery} />
          {activeTab === "user-growth" ? (
          <>
            <h2 className="tt-admin-analytics-section-title">User growth &amp; activation</h2>
            <p className="tt-admin-analytics-section-sub">
              Signup cohort funnel with conversion, drop-off, and median hours to each milestone (UTC).
            </p>
          {lifecycleLoadError ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-100">
              Lifecycle analytics unavailable. Deploy migrations{" "}
              <code className="rounded bg-black/30 px-1">20261123230000</code> and{" "}
              <code className="rounded bg-black/30 px-1">20261123230100_admin_lifecycle_analytics_bundle.sql</code>.{" "}
              {lifecycleLoadError}
            </div>
          ) : null}
          {lifecycleBundle ? (
            <>
              {lifecycleBundle.meta.notes.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-xs text-gray-400">
                  {lifecycleBundle.meta.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : null}
              <p className="text-xs text-gray-500">
                Cohort signups: {lifecycleBundle.userGrowthActivation.cohortSignups.toLocaleString()}
                {lifecycleBundle.meta.periodStart && lifecycleBundle.meta.periodEnd
                  ? ` · ${lifecycleBundle.meta.periodStart} → ${lifecycleBundle.meta.periodEnd} UTC`
                  : null}
              </p>
              <FunnelStagesTable stages={lifecycleBundle.userGrowthActivation.stages} />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <AdminMetricCard
                  label="Median hrs → onboarding"
                  value={lifecycleBundle.userGrowthActivation.medianHoursToStage.onboarding ?? "—"}
                />
                <AdminMetricCard
                  label="Median hrs → account"
                  value={lifecycleBundle.userGrowthActivation.medianHoursToStage.firstAccount ?? "—"}
                />
                <AdminMetricCard
                  label="Median hrs → trade"
                  value={lifecycleBundle.userGrowthActivation.medianHoursToStage.firstTrade ?? "—"}
                />
                <AdminMetricCard
                  label="Median hrs → social"
                  value={lifecycleBundle.userGrowthActivation.medianHoursToStage.firstSocial ?? "—"}
                />
                <AdminMetricCard
                  label="Median hrs → return"
                  value={lifecycleBundle.userGrowthActivation.medianHoursToStage.firstReturnVisit ?? "—"}
                  hint="Tracked sessions only"
                />
              </div>
            </>
          ) : lifecycleLoading && lifecycleValidation.valid ? (
            <p className="text-sm text-[var(--tt-text-muted)]">Loading activation funnel…</p>
          ) : null}
          </>
          ) : null}

          {activeTab === "lifecycle" ? (
          <>
            <h2 className="tt-admin-analytics-section-title">TraxsPro conversion</h2>
            <p className="tt-admin-analytics-section-sub">
              Preview, paywall, and billing-backed subscription steps — not inferred from upgrade clicks alone.
            </p>
          {lifecycleBundle ? (
            <>
              <FunnelStagesTable stages={lifecycleBundle.traxsProConversion.stages} />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <AdminMetricCard
                  label="Paywall views (web)"
                  value={lifecycleBundle.traxsProConversion.platform.paywallViews.web}
                />
                <AdminMetricCard
                  label="Paywall views (iOS)"
                  value={lifecycleBundle.traxsProConversion.platform.paywallViews.ios}
                />
                <AdminMetricCard
                  label="Upgrade clicks (web)"
                  value={lifecycleBundle.traxsProConversion.platform.upgradeClicks.web}
                />
                <AdminMetricCard
                  label="Upgrade clicks (iOS)"
                  value={lifecycleBundle.traxsProConversion.platform.upgradeClicks.ios}
                />
              </div>
            </>
          ) : null}

          <div>
            <h2 className="text-lg font-semibold text-white">Retention &amp; churn</h2>
            <p className="mt-1 text-sm text-gray-400">
              Session retention from product rollups. Content retention stays under Historical Engagement; paid churn uses billing records.
            </p>
          </div>
          {lifecycleBundle ? (
            <>
              <span className="text-xs text-gray-500">{lifecycleBundle.retentionChurn.sessionRetention.definition}</span>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <AdminMetricCard
                  label="Session D1"
                  value={lifecycleRetentionLabel(
                    lifecycleBundle.retentionChurn.sessionRetention.d1Rate,
                    lifecycleBundle.retentionChurn.sessionRetention.d1MatureCohortSize,
                    lifecycleBundle.retentionChurn.sessionRetention.insufficientData
                  )}
                />
                <AdminMetricCard
                  label="Session D7"
                  value={lifecycleRetentionLabel(
                    lifecycleBundle.retentionChurn.sessionRetention.d7Rate,
                    lifecycleBundle.retentionChurn.sessionRetention.d7MatureCohortSize,
                    lifecycleBundle.retentionChurn.sessionRetention.insufficientData
                  )}
                />
                <AdminMetricCard
                  label="Session D30"
                  value={lifecycleRetentionLabel(
                    lifecycleBundle.retentionChurn.sessionRetention.d30Rate,
                    lifecycleBundle.retentionChurn.sessionRetention.d30MatureCohortSize,
                    lifecycleBundle.retentionChurn.sessionRetention.insufficientData
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <AdminMetricCard
                  label="Inactive 7d"
                  value={lifecycleBundle.retentionChurn.inactiveUsers.inactive7Days}
                  hint={`As of ${lifecycleBundle.retentionChurn.inactiveUsers.asOfDate} UTC`}
                />
                <AdminMetricCard
                  label="Inactive 14d"
                  value={lifecycleBundle.retentionChurn.inactiveUsers.inactive14Days}
                />
                <AdminMetricCard
                  label="Inactive 30d"
                  value={lifecycleBundle.retentionChurn.inactiveUsers.inactive30Days}
                />
                <AdminMetricCard
                  label="Pro subscribers (now)"
                  value={lifecycleBundle.retentionChurn.subscriberChurn.activeSubscribersAtPeriodEnd}
                  hint={lifecycleBundle.retentionChurn.subscriberChurn.definition}
                />
              </div>
              <p className="text-xs text-gray-500">
                Cancellations in period: {lifecycleBundle.traxsProConversion.billingInPeriod.cancellations} · Apple
                expired: {lifecycleBundle.traxsProConversion.billingInPeriod.appleExpired} · New Apple subs:{" "}
                {lifecycleBundle.traxsProConversion.billingInPeriod.newSubscriptions}
              </p>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AdminAnalyticsLineChartCard
                  title="Weekly returning users"
                  data={lifecycleBundle.retentionChurn.weeklyReturningUsers}
                  color="#a78bfa"
                />
                <AdminAnalyticsLineChartCard
                  title="New session users / day"
                  data={lifecycleBundle.retentionChurn.newVsReturningUsersPerDay.map((d) => ({
                    day: d.day,
                    count: d.newUsers,
                  }))}
                  color="#34d399"
                />
                <AdminAnalyticsLineChartCard
                  title="Returning session users / day"
                  data={lifecycleBundle.retentionChurn.newVsReturningUsersPerDay.map((d) => ({
                    day: d.day,
                    count: d.returningUsers,
                  }))}
                  color="#60a5fa"
                />
              </div>
            </>
          ) : null}
          </>
          ) : null}
        </section>
        )}

        {activeTab === "engagement" && (
        <section className="space-y-4 border-t border-[color:var(--tt-border-subtle)] pt-6">
          <div>
            <h2 className="tt-admin-analytics-section-title">Historical engagement</h2>
            <p className="mt-1 max-w-3xl text-sm text-gray-400">{HISTORICAL_ENGAGEMENT_DEFINITION}</p>
            <p className="mt-1 text-xs text-amber-200/90">
              Content activity only — not product sessions. No historical web/iOS platform data.
            </p>
          </div>

          <HistoricalEngagementFiltersBar
            query={historicalQuery}
            onChange={setHistoricalQuery}
          />

          {historicalLoadError ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-100">
              Historical engagement unavailable. Deploy migrations{" "}
              <code className="rounded bg-black/30 px-1">20261123180000</code> and{" "}
              <code className="rounded bg-black/30 px-1">20261123210000_admin_historical_engagement_bundle_filters.sql</code>.{" "}
              {historicalLoadError}
            </div>
          ) : null}

          {!historicalValidation.valid && historicalQuery.preset === "custom" ? (
            <p className="text-sm text-gray-400">Select a valid custom UTC date range to load metrics.</p>
          ) : null}

          {historicalBundle ? (
            <>
              {historicalBundle.meta.notes.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5 text-xs text-gray-400">
                  {historicalBundle.meta.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <AdminMetricCard label="Engaged DAU" value={historicalBundle.overview.engagedDau} hint={HISTORICAL_ENGAGEMENT_DEFINITION} />
                <AdminMetricCard label="Engaged WAU" value={historicalBundle.overview.engagedWau} />
                <AdminMetricCard label="Engaged MAU" value={historicalBundle.overview.engagedMau} />
                <AdminMetricCard
                  label="Active traders (period end)"
                  value={historicalBundle.overview.activeTradersDau}
                  hint="Organic trades logged on last UTC day of range"
                />
                <AdminMetricCard
                  label="Active creators (period end)"
                  value={historicalBundle.overview.activeCreatorsDau}
                />
                <AdminMetricCard
                  label="Messengers (period end)"
                  value={historicalBundle.overview.activeMessengersDau}
                />
                <AdminMetricCard label="Signups in period" value={historicalBundle.overview.newSignupsInPeriod} />
                <AdminMetricCard label="Accounts created" value={historicalBundle.overview.accountsCreatedInPeriod} />
              </div>

              <section className="space-y-3">
                <h3 className="text-base font-semibold text-white">Historical content retention</h3>
                <p className="text-xs text-gray-400">{historicalBundle.retention.definition}</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <AdminMetricCard
                    label="D1 content retention"
                    value={historicalRetentionRateLabel(
                      historicalBundle.retention.d1Rate,
                      historicalBundle.retention.d1MatureCohortSize,
                      historicalBundle.retention.insufficientData
                    )}
                    hint={`Mature cohort: ${historicalBundle.retention.d1MatureCohortSize}`}
                  />
                  <AdminMetricCard
                    label="D7 content retention"
                    value={historicalRetentionRateLabel(
                      historicalBundle.retention.d7Rate,
                      historicalBundle.retention.d7MatureCohortSize,
                      historicalBundle.retention.insufficientData
                    )}
                    hint={`Mature cohort: ${historicalBundle.retention.d7MatureCohortSize}`}
                  />
                  <AdminMetricCard
                    label="D30 content retention"
                    value={historicalRetentionRateLabel(
                      historicalBundle.retention.d30Rate,
                      historicalBundle.retention.d30MatureCohortSize,
                      historicalBundle.retention.insufficientData
                    )}
                    hint={`Mature cohort: ${historicalBundle.retention.d30MatureCohortSize} · signups tracked: ${historicalBundle.retention.cohortSignupsTotal}`}
                  />
                </div>
              </section>

              {showTradingCharts ? (
                <section className="space-y-3">
                  <h3 className="text-base font-semibold text-white">
                    Trade import quality ({historicalBundle.seriesDays} UTC days)
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <AdminMetricCard label="Manual entered" value={historicalBundle.trading.importQuality.manualEntered} />
                    <AdminMetricCard label="Unset import source" value={historicalBundle.trading.importQuality.unsetImportSource} />
                    <AdminMetricCard label="Bulk initial import" value={historicalBundle.trading.importQuality.bulkInitialImportRows} />
                    <AdminMetricCard label="Organic trades logged" value={historicalBundle.trading.importQuality.organicTradesLogged} />
                    <AdminMetricCard
                      label="Execution before logged"
                      value={historicalBundle.trading.importQuality.tradeDateBeforeCreatedDayRows}
                    />
                    <AdminMetricCard label="Missing trade_date" value={historicalBundle.trading.importQuality.nullTradeDateRows} />
                  </div>
                </section>
              ) : null}

              <section className="space-y-4">
                <h3 className="text-base font-semibold text-white">
                  Activity charts
                  {historicalBundle.meta.periodStart && historicalBundle.meta.periodEnd
                    ? ` (${historicalBundle.meta.periodStart} → ${historicalBundle.meta.periodEnd} UTC)`
                    : ` (${historicalBundle.seriesDays}D)`}
                </h3>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <AdminAnalyticsLineChartCard title="Engaged users / day" data={historicalBundle.engagement.engagedUsersPerDay} color="#a78bfa" />
                  <AdminAnalyticsLineChartCard
                    title="Returning engaged users / day"
                    data={historicalBundle.engagement.returningEngagedUsersPerDay}
                    color="#c4b5fd"
                  />
                  {showSocialCharts ? (
                    <AdminAnalyticsLineChartCard
                      title="Returning creators / day"
                      data={historicalBundle.engagement.returningCreatorsPerDay}
                      color="#f472b6"
                    />
                  ) : null}
                  {showTradingCharts ? (
                    <>
                      <AdminAnalyticsLineChartCard title="Active traders / day" data={historicalBundle.trading.activeTradersPerDay} color="#60a5fa" />
                      <AdminAnalyticsLineChartCard
                        title="Returning traders / day"
                        data={historicalBundle.trading.returningTradersPerDay}
                        color="#38bdf8"
                      />
                      <AdminAnalyticsLineChartCard title="Trades logged / day (all)" data={historicalBundle.trading.tradesLoggedPerDay} color="#3b82f6" />
                      <AdminAnalyticsLineChartCard
                        title="Organic trades logged / day"
                        data={historicalBundle.trading.organicTradesLoggedPerDay}
                        color="#2563eb"
                      />
                      <AdminAnalyticsLineChartCard
                        title="Bulk import trades / day"
                        data={historicalBundle.trading.bulkImportTradesPerDay}
                        color="#64748b"
                      />
                      <AdminAnalyticsLineChartCard
                        title="Trades by execution date / day"
                        data={historicalBundle.trading.tradesByExecutionDatePerDay}
                        color="#475569"
                      />
                    </>
                  ) : null}
                  <AdminAnalyticsLineChartCard title="Signups / day" data={historicalBundle.growth.signupsPerDay} color="#34d399" />
                  <AdminAnalyticsLineChartCard
                    title="Trading accounts created / day"
                    data={historicalBundle.growth.accountsCreatedPerDay}
                    color="#10b981"
                  />
                  {showSocialCharts ? (
                    <>
                      <AdminAnalyticsLineChartCard title="Posts / day" data={historicalBundle.social.postsPerDay} color="#fbbf24" />
                      <AdminAnalyticsLineChartCard title="Profile posts / day" data={historicalBundle.social.profilePostsPerDay} color="#f59e0b" />
                      <AdminAnalyticsLineChartCard title="Reels / day" data={historicalBundle.social.reelsPerDay} color="#fb923c" />
                      <AdminAnalyticsLineChartCard title="Comments / day" data={historicalBundle.social.commentsPerDay} color="#fcd34d" />
                      <AdminAnalyticsLineChartCard title="Likes / day" data={historicalBundle.social.likesPerDay} color="#fde047" />
                      <AdminAnalyticsLineChartCard title="Follows / day" data={historicalBundle.social.followsPerDay} color="#4ade80" />
                      <AdminAnalyticsLineChartCard title="Messages sent / day" data={historicalBundle.social.messagesPerDay} color="#22d3ee" />
                      <AdminAnalyticsLineChartCard
                        title="Active creators / day"
                        data={historicalBundle.social.activeCreatorsPerDay}
                        color="#e879f9"
                      />
                      <AdminAnalyticsLineChartCard
                        title="Active messengers / day"
                        data={historicalBundle.social.activeMessengersPerDay}
                        color="#2dd4bf"
                      />
                    </>
                  ) : null}
                </div>
                {showTradingCharts ? (
                  <p className="text-xs text-gray-500">{HISTORICAL_EXECUTION_DATE_DEFINITION}</p>
                ) : null}
              </section>
            </>
          ) : historicalLoading && historicalValidation.valid ? (
            <p className="text-sm text-gray-400">Loading historical engagement…</p>
          ) : null}
        </section>
        )}

        {activeTab === "overview" && (
        <>
        <section className="border-t border-[color:var(--tt-border-subtle)] pt-6">
          <h2 className="tt-admin-analytics-section-title">Legacy activity metrics</h2>
          <p className="tt-admin-analytics-section-sub">{LEGACY_ACTIVITY_DAU_DEFINITION}</p>
        </section>

        {loadError ? (
          <div className="tt-admin-callout tt-admin-callout--error">
            Could not load legacy analytics. {loadError}
          </div>
        ) : null}

        {bundle ? (
          <>
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <AdminMetricCard label="Total users" value={bundle.totalUsers} />
              <AdminMetricCard label="New users today" value={bundle.newUsersToday} />
              <AdminMetricCard label="New users this week" value={bundle.newUsersWeek} hint="UTC week" />
              <AdminMetricCard
                label="Daily active users (legacy)"
                value={bundle.dailyActiveUsers}
                hint="Rolling 24h trade/post activity"
              />
              <AdminMetricCard label="Weekly active users (legacy)" value={bundle.weeklyActiveUsers} />
              <AdminMetricCard label="Trades logged today" value={bundle.tradesToday} />
              <AdminMetricCard label="Trades logged this week" value={bundle.tradesWeek} />
              <AdminMetricCard label="Posts created today" value={bundle.postsToday} />
              <AdminMetricCard label="Posts created this week" value={bundle.postsWeek} />
              <AdminMetricCard label="Total trades" value={bundle.totalTrades} />
              <AdminMetricCard label="Total posts" value={bundle.totalPosts} />
              <AdminMetricCard label="Total feedback" value={bundle.totalFeedback} />
              <AdminMetricCard label="Total support tickets" value={bundle.totalSupport} />
              <AdminMetricCard label="Open support tickets" value={bundle.openSupport} />
              <AdminMetricCard label="Open feedback items" value={bundle.openFeedback} />
              <AdminMetricCard label="Banned users" value={bundle.bannedUsers} />
            </section>

            <section className="tt-admin-callout tt-admin-callout--info">
              <h2 className="tt-admin-analytics-section-title">Legacy DAU / WAU (not product active users)</h2>
              <p className="tt-admin-analytics-section-sub mt-2">{DAU_DEFINITION}</p>
            </section>

            <section className="space-y-4">
              <h2 className="tt-admin-analytics-section-title">Legacy daily trends ({bundle.seriesDays} days)</h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <AdminAnalyticsLineChartCard title="New users / day" data={usersChartData} color="#34d399" />
                <AdminAnalyticsLineChartCard title="Trades / day" data={tradesChartData} color="#60a5fa" />
                <AdminAnalyticsLineChartCard title="Posts / day" data={postsChartData} color="#fbbf24" />
              </div>
            </section>
          </>
        ) : fetchFlags.legacy && !loadError && !bundle ? (
          <p className="text-sm text-[var(--tt-text-muted)]">Loading legacy metrics…</p>
        ) : null}
        </>
        )}
      </div>
    </div>
  )
}