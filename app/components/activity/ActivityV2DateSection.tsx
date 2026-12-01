"use client"

import type { ReactNode } from "react"

type ActivityV2DateSectionProps = {
  label: string
  children: ReactNode
}

export default function ActivityV2DateSection({
  label,
  children,
}: ActivityV2DateSectionProps) {
  return (
    <section className="tt-activity-v2-date-stack">
      <h2 className="tt-activity-v2-date-heading">{label}</h2>
      <div className="flex flex-col gap-2 max-md:gap-0">{children}</div>
    </section>
  )
}