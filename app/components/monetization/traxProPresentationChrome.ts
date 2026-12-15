import { cn } from "@/app/components/ui"

/** Primary gated-feature card — mirrors iOS `experienceDashboardCard` on preview cards. */
export const traxProGateCardClassName =
  "rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)]"

/** Active interactive preview chrome — mirrors iOS `TraxsProSampleDataHeader` container. */
export const traxProPreviewBannerClassName = cn(
  traxProGateCardClassName,
  "border-b border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] px-4 py-3 text-sm shadow-none"
)

export const traxProPreviewCalloutClassName = cn(
  traxProGateCardClassName,
  "border border-[color:var(--tt-accent)]/25 bg-[color:var(--tt-accent)]/5 px-4 py-3 text-sm"
)