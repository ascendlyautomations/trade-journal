"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react"
import { ArrowLeft, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
import {
  findAdminNavCategoryForPath,
  findAdminNavItemForPath,
} from "@/lib/adminNavConfig"
import { useAdminSidebarCollapsed } from "@/lib/useAdminSidebarCollapsed"
import { AdminNavCountsProvider } from "@/app/components/admin/AdminNavCountsProvider"
import { AdminSidebarNav } from "@/app/components/admin/AdminSidebarNav"
import "@/app/components/admin/adminCanvas.css"
import "@/app/components/admin/queue/adminQueue.css"
import "@/app/admin/demo/adminDemo.css"

function AdminExitLink({
  className,
  iconOnly = false,
}: {
  className?: string
  iconOnly?: boolean
}) {
  return (
    <Link href="/dashboard" className={className ?? "tt-admin-exit-link"}>
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
      {iconOnly ? <span className="sr-only">Back to TradeTraxs</span> : "Back to TradeTraxs"}
    </Link>
  )
}

function AdminSidebarBrand({
  collapsed,
  showCollapseToggle = true,
}: {
  collapsed: boolean
  showCollapseToggle?: boolean
}) {
  const { toggle } = useAdminSidebarCollapsed()
  return (
    <div className="tt-admin-brand">
      {collapsed ? (
        <p className="tt-admin-brand__monogram" aria-label="TradeTraxs Admin">
          TT
        </p>
      ) : (
        <p className="tt-admin-brand__title">TradeTraxs Admin</p>
      )}
      <div className="tt-admin-brand__actions">
        {showCollapseToggle ? (
          <button
            type="button"
            className="tt-admin-sidebar-collapse-btn"
            onClick={toggle}
            aria-label={collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden />
            )}
          </button>
        ) : null}
      </div>
      {!collapsed ? (
        <AdminExitLink className="tt-admin-exit-link tt-admin-exit-link--brand" />
      ) : (
        <AdminExitLink
          className="tt-admin-exit-link tt-admin-exit-link--icon-only"
          iconOnly
        />
      )}
    </div>
  )
}

function useAdminDrawerState(pathname: string): [boolean, Dispatch<SetStateAction<boolean>>] {
  const [openForPath, setOpenForPath] = useState<string | null>(null)
  const drawerOpen = openForPath === pathname
  const setDrawerOpen: Dispatch<SetStateAction<boolean>> = (value) => {
    setOpenForPath((prev) => {
      const wasOpen = prev === pathname
      const nextOpen = typeof value === "function" ? value(wasOpen) : value
      return nextOpen ? pathname : null
    })
  }
  return [drawerOpen, setDrawerOpen]
}

function AdminTopBreadcrumb() {
  const pathname = usePathname() || "/admin"
  const item = findAdminNavItemForPath(pathname)
  const category = findAdminNavCategoryForPath(pathname)
  const title = item?.label ?? "Admin"

  return (
    <p className="tt-admin-breadcrumb">
      Admin
      {category && item ? (
        <>
          {" "}
          / <span>{category.label}</span> / <strong>{title}</strong>
        </>
      ) : (
        <>
          {" "}
          / <strong>{title}</strong>
        </>
      )}
    </p>
  )
}

export default function AdminClientShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/admin"
  const [drawerOpen, setDrawerOpen] = useAdminDrawerState(pathname)
  const { collapsed } = useAdminSidebarCollapsed()

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-tt-admin-chrome", "1")
    return () => {
      root.removeAttribute("data-tt-admin-chrome")
    }
  }, [])

  const closeDrawer = () => setDrawerOpen(false)

  return (
    <AdminNavCountsProvider>
      <div data-tt-admin="" data-tt-admin-sidebar-collapsed={collapsed ? "1" : "0"}>
        <div className="tt-admin-root">
          <aside
            className="tt-admin-sidebar tt-admin-sidebar--desktop"
            aria-label="Admin sidebar"
          >
            <AdminSidebarBrand collapsed={collapsed} />
            <div className="tt-admin-sidebar__scroll">
              <AdminSidebarNav collapsed={collapsed} />
            </div>
          </aside>

          <div className="tt-admin-main-column">
            <header className="tt-admin-mobile-topbar">
              <button
                type="button"
                className="tt-admin-menu-btn"
                aria-label={drawerOpen ? "Close admin menu" : "Open admin menu"}
                onClick={() => setDrawerOpen((v) => !v)}
              >
                {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <AdminTopBreadcrumb />
              <AdminExitLink className="tt-admin-exit-link tt-admin-exit-link--compact" />
            </header>

            <header className="tt-admin-desktop-topbar">
              <AdminTopBreadcrumb />
            </header>

            <main className="tt-admin-main">{children}</main>
          </div>
        </div>

        {drawerOpen ? (
          <>
            <button
              type="button"
              className="tt-admin-drawer-backdrop"
              aria-label="Close admin menu"
              onClick={closeDrawer}
            />
            <aside className="tt-admin-drawer" aria-label="Admin navigation">
              <AdminSidebarBrand collapsed={false} showCollapseToggle={false} />
              <div className="tt-admin-sidebar__scroll">
                <AdminSidebarNav onNavigate={closeDrawer} collapsed={false} />
              </div>
            </aside>
          </>
        ) : null}
      </div>
    </AdminNavCountsProvider>
  )
}