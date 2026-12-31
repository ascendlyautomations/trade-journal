"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, ChevronRight } from "lucide-react"
import {
  ADMIN_NAV_CATEGORIES,
  adminNavItemIsActive,
  type AdminNavCategory,
  type AdminNavItem,
} from "@/lib/adminNavConfig"
import { adminNavBadgeDisplay } from "@/lib/adminNavCounts"
import { useAdminNavCategoryExpansion } from "@/lib/useAdminNavCategoryExpansion"
import { useAdminNavCounts } from "@/app/components/admin/AdminNavCountsProvider"
import { ADMIN_NAV_ITEM_ICONS } from "@/app/components/admin/adminNavIcons"

function NavItemLink({
  item,
  pathname,
  collapsed,
}: {
  item: AdminNavItem
  pathname: string
  collapsed: boolean
}) {
  const { getCount } = useAdminNavCounts()
  const active = adminNavItemIsActive(pathname, item)
  const Icon = ADMIN_NAV_ITEM_ICONS[item.id]
  const badge = item.badgeKey
    ? adminNavBadgeDisplay(getCount(item.badgeKey))
    : { show: false, text: "", variant: "count" as const }

  return (
    <Link
      href={item.href}
      className={`tt-admin-nav-item${active ? " tt-admin-nav-item--active" : ""}${
        collapsed ? " tt-admin-nav-item--collapsed" : ""
      }`}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
    >
      <span className="tt-admin-nav-item__main">
        {Icon ? (
          <Icon className="tt-admin-nav-item__icon" aria-hidden />
        ) : (
          <span className="tt-admin-nav-item__icon-placeholder" aria-hidden />
        )}
        {!collapsed ? <span className="tt-admin-nav-item__label">{item.label}</span> : null}
      </span>
      {badge.show ? (
        <span
          className={`tt-admin-nav-badge tt-admin-nav-badge--${badge.variant}${
            collapsed ? " tt-admin-nav-badge--collapsed" : ""
          }`}
          title={
            badge.variant === "unavailable"
              ? "Queue count unavailable"
              : badge.variant === "loading"
                ? "Loading queue count"
                : collapsed
                  ? `${item.label}: ${badge.text}`
                  : undefined
          }
        >
          {badge.text}
        </span>
      ) : null}
    </Link>
  )
}

function NavCategoryBlock({
  category,
  pathname,
  collapsed,
  open,
  onToggle,
}: {
  category: AdminNavCategory
  pathname: string
  collapsed: boolean
  open: boolean
  onToggle: () => void
}) {
  if (collapsed) {
    return (
      <section className="tt-admin-nav-category tt-admin-nav-category--collapsed">
        <div className="tt-admin-nav-category__divider" role="presentation" />
        <ul className="tt-admin-nav-list tt-admin-nav-list--collapsed">
          {category.items.map((item) => (
            <li key={item.id}>
              <NavItemLink item={item} pathname={pathname} collapsed />
            </li>
          ))}
        </ul>
      </section>
    )
  }

  return (
    <section className="tt-admin-nav-category">
      <button
        type="button"
        className="tt-admin-nav-category__btn"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span>{category.label}</span>
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
        )}
      </button>
      {open ? (
        <ul className="tt-admin-nav-list">
          {category.items.map((item) => (
            <li key={item.id}>
              <NavItemLink item={item} pathname={pathname} collapsed={false} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

export function AdminSidebarNav({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void
  collapsed?: boolean
}) {
  const pathname = usePathname() || "/admin"
  const { isOpen, toggle } = useAdminNavCategoryExpansion(pathname)

  return (
    <nav aria-label="Admin" onClick={onNavigate}>
      {ADMIN_NAV_CATEGORIES.map((category) => (
        <NavCategoryBlock
          key={category.id}
          category={category}
          pathname={pathname}
          collapsed={collapsed}
          open={isOpen(category.id)}
          onToggle={() => toggle(category.id)}
        />
      ))}
    </nav>
  )
}