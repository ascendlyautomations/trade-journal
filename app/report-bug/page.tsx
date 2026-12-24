"use client"

import "../utilityDesktopTheme.css"
import BugReportForm from "@/app/components/support/BugReportForm"
import SupportSubmissionShell from "@/app/components/support/SupportSubmissionShell"

export default function ReportBugPage() {
  return (
    <SupportSubmissionShell>
      <BugReportForm />
    </SupportSubmissionShell>
  )
}