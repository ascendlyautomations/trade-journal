"use client"

import "../utilityDesktopTheme.css"
import UserReviewForm from "@/app/components/support/UserReviewForm"
import SupportSubmissionShell from "@/app/components/support/SupportSubmissionShell"

export default function LeaveReviewPage() {
  return (
    <SupportSubmissionShell>
      <UserReviewForm />
    </SupportSubmissionShell>
  )
}