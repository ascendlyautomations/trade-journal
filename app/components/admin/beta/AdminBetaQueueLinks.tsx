"use client"

import Link from "next/link"

const LINKS = [
  { href: "/admin/bug-reports", label: "Bug reports" },
  { href: "/admin/feature-requests", label: "Feature requests" },
  { href: "/admin/feedback", label: "Feedback" },
] as const

export function AdminBetaQueueLinks() {
  return (
    <div className="flex flex-wrap gap-2">
      {LINKS.map((link) => (
        <Link key={link.href} href={link.href} className="tt-admin-queue-btn">
          {link.label}
        </Link>
      ))}
    </div>
  )
}