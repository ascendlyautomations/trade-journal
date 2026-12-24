"use client"

import type { ReactNode } from "react"
import {
  submissionHistoryCard,
  submissionHistorySubtitle,
  submissionHistoryTitle,
} from "@/lib/submissionFormStyles"

type Props = {
  title: string
  subtitle: string
  children: ReactNode
}

export default function SubmissionHistorySection({
  title,
  subtitle,
  children,
}: Props) {
  return (
    <section className={submissionHistoryCard}>
      <h2 className={submissionHistoryTitle}>{title}</h2>
      <p className={submissionHistorySubtitle}>{subtitle}</p>
      {children}
    </section>
  )
}