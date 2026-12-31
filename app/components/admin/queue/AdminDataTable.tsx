import type { ReactNode } from "react"

export function AdminDataTable({
  children,
}: {
  children: ReactNode
}) {
  return (
    <div className="tt-admin-data-table-wrap">
      <table className="tt-admin-data-table">{children}</table>
    </div>
  )
}