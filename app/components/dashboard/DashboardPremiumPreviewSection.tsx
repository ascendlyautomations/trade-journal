import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import { cn } from "@/app/components/ui"

type DashboardPremiumPreviewSectionProps = {
  className?: string
}

/**
 * Entry to interactive dashboard preview (sample journal analytics).
 * Replaces static blurred placeholders — mirrors iOS `presentDashboardPreview`.
 */
export default function DashboardPremiumPreviewSection({
  className = "",
}: DashboardPremiumPreviewSectionProps) {
  return (
    <section
      className={cn("border-t border-[color:var(--tt-border)] pt-6 lg:pt-8", className)}
      aria-labelledby="premium-dashboard-preview-title"
      data-testid="dashboard.premiumPreview.gate"
    >
      <h2 id="premium-dashboard-preview-title" className="sr-only">
        Premium dashboard preview
      </h2>
      <TraxProFeaturePreviewCard
        title="Premium dashboard analytics"
        message="Explore session and weekday charts, behavior insights, and psychology summaries with sample trades — your real stats stay unchanged until you upgrade."
        feature="premium_analytics"
        previewFeature="dashboard"
        testId="dashboard.premiumPreview"
      />
    </section>
  )
}