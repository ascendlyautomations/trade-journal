import Link from "next/link"
import type { ReactNode } from "react"

export function AdminDashboardSection({
  title,
  meta,
  href,
  linkLabel,
  children,
}: {
  title: string
  meta?: string
  href?: string
  linkLabel?: string
  children: ReactNode
}) {
  return (
    <section className="tt-admin-dash-section">
      <div className="tt-admin-dash-section__head">
        <div>
          <h2 className="tt-admin-dash-section__title">{title}</h2>
          {meta ? <p className="tt-admin-dash-section__meta">{meta}</p> : null}
        </div>
        {href && linkLabel ? (
          <Link href={href} className="tt-admin-dash-section__link">
            {linkLabel}
          </Link>
        ) : null}
      </div>
      <div className="tt-admin-dash-section__body">{children}</div>
    </section>
  )
}