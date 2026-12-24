import { SafeProfileAvatar } from "@/app/components/SafeProfileAvatar"
import StarRatingDisplay from "@/app/components/beta/StarRatingDisplay"
import {
  computeUserReviewStats,
  formatUserReviewDisplayName,
  formatUserReviewUsername,
  resolvePublicReviewAvatar,
  selectFeaturedHomepageReviews,
  type PublicUserReview,
} from "@/lib/userReviewDisplay"

function formatReviewDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      year: "numeric",
    })
  } catch {
    return ""
  }
}

function TestimonialCard({ testimonial }: { testimonial: PublicUserReview }) {
  const displayName = formatUserReviewDisplayName(testimonial)
  const username = formatUserReviewUsername(testimonial)
  const dateLabel = formatReviewDate(testimonial.created_at)
  const avatarSrc = resolvePublicReviewAvatar(testimonial)

  return (
    <article className="tt-mkt-card tt-testimonial-card">
      <div className="flex items-start justify-between gap-2 md:gap-3">
        <StarRatingDisplay rating={testimonial.rating} className="text-sm md:text-lg" />
        <span className="tt-mkt-badge tt-mkt-badge--warm">Verified Beta Tester</span>
      </div>

      {testimonial.title?.trim() ? (
        <h3 className="mt-3 text-base font-semibold text-white md:mt-4 md:text-lg">
          {testimonial.title}
        </h3>
      ) : null}
      <p
        className={`${testimonial.title?.trim() ? "mt-2" : "mt-3 md:mt-4"} flex-1 text-sm leading-relaxed text-gray-300 md:text-base`}
      >
        &ldquo;{testimonial.review}&rdquo;
      </p>

      <footer className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3 md:mt-6 md:pt-4">
        <SafeProfileAvatar
          src={avatarSrc}
          alt={displayName}
          className="h-10 w-10 shrink-0 rounded-full"
        />
        <div className="min-w-0">
          <p className="truncate font-medium text-white">{displayName}</p>
          <p className="mt-0.5 truncate text-sm text-gray-400">
            {[username, dateLabel].filter(Boolean).join(" · ")}
          </p>
        </div>
      </footer>
    </article>
  )
}

type LandingTestimonialsSectionProps = {
  reviews: PublicUserReview[]
}

export default function LandingTestimonialsSection({
  reviews,
}: LandingTestimonialsSectionProps) {
  const stats = computeUserReviewStats(reviews)
  const featuredLive = selectFeaturedHomepageReviews(reviews, 3)
  if (featuredLive.length === 0) {
    return null
  }

  return (
    <section
      id="testimonials"
      className="tt-section tt-section--testimonials relative z-10"
      aria-labelledby="testimonials-heading"
    >
      <div className="tt-section-inner">
        <div className="tt-section-head tt-section-head--center">
          <h2 id="testimonials-heading" className="tt-section-title">
            Traders who wanted more than a log
          </h2>
          <p className="tt-section-lede tt-section-lede--center">
            Approved reviews from beta testers — what changed when journal, stats, and community
            lived in one place.
          </p>

          {stats.count > 0 ? (
            <div className="mt-5 flex flex-col items-center gap-1.5 md:mt-8 md:gap-2">
              <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
                <StarRatingDisplay
                  rating={Math.round(stats.averageRating)}
                  className="text-lg md:text-xl"
                />
                <span className="text-base font-semibold text-white tabular-nums md:text-lg">
                  {stats.averageRating.toFixed(1)}/5
                </span>
              </div>
              <p className="text-sm text-gray-400">
                Based on {stats.count} approved review{stats.count === 1 ? "" : "s"}
              </p>
            </div>
          ) : null}
        </div>

        <div className="tt-testimonials-grid">
          {featuredLive.map((testimonial) => (
            <TestimonialCard key={testimonial.id} testimonial={testimonial} />
          ))}
        </div>
      </div>
    </section>
  )
}
