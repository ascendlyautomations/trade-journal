"use client"

import "../utilityDesktopTheme.css"
import Link from "next/link"
import ContextualTourReplayButton from "@/app/components/contextualTour/ContextualTourReplayButton"
import SupportSubmissionShell from "@/app/components/support/SupportSubmissionShell"
import {
  submissionHelpCard,
  submissionHelpCardButton,
  submissionHelpCardIcon,
} from "@/lib/submissionFormStyles"
import {
  Bug,
  Headset,
  Lightbulb,
  Map,
  MessageSquare,
} from "lucide-react"

const HELP_LINK_OPTIONS = [
  {
    href: "/support",
    title: "Contact Support",
    description:
      "Need help using TradeTraxs or having an issue? Reach out and we'll get back to you as soon as possible.",
    cta: "Contact Support",
    Icon: Headset,
  },
  {
    href: "/feedback",
    title: "Submit Feedback",
    description:
      "Tell us what you love, what could be improved, or how we can make TradeTraxs even better.",
    cta: "Submit Feedback",
    Icon: MessageSquare,
  },
  {
    href: "/feature-requests",
    title: "Feature Requests",
    description:
      "Have an idea for a new feature? Share it with us and help shape the future of TradeTraxs.",
    cta: "Submit Feature Request",
    Icon: Lightbulb,
  },
  {
    href: "/report-bug",
    title: "Report a Bug",
    description:
      "Found something broken? Report it so we can investigate and fix the issue quickly.",
    cta: "Report a Bug",
    Icon: Bug,
  },
] as const

function HelpOptionCard({
  href,
  title,
  description,
  cta,
  Icon,
}: (typeof HELP_LINK_OPTIONS)[number]) {
  return (
    <Link href={href} className={submissionHelpCard}>
      <div className={submissionHelpCardIcon}>
        <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
      </div>
      <h2 className="text-base font-semibold text-[color:var(--tt-text)]">{title}</h2>
      <p className="mt-2 mb-4 flex-1 text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
        {description}
      </p>
      <span className={submissionHelpCardButton}>{cta}</span>
    </Link>
  )
}

export default function HelpCenterPage() {
  return (
    <SupportSubmissionShell>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {HELP_LINK_OPTIONS.map((option) => (
          <HelpOptionCard key={option.href} {...option} />
        ))}
        <div className={`${submissionHelpCard} text-left`}>
          <div className={submissionHelpCardIcon}>
            <Map className="h-5 w-5" strokeWidth={1.75} aria-hidden />
          </div>
          <h2 className="text-base font-semibold text-[color:var(--tt-text)]">
            App walkthrough
          </h2>
          <p className="mt-2 mb-4 flex-1 text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
            Replay the guided tour of Dashboard, Feed, Profile, broker connections,
            and appearance settings.
          </p>
          <ContextualTourReplayButton className={submissionHelpCardButton} />
        </div>
      </div>
    </SupportSubmissionShell>
  )
}