/**
 * True for TradeTraxs web admin app routes (`/admin`, `/admin/...` only).
 * Does not match API paths (`/api/admin/*`) or notification routes (`/api/admin-notify/*`).
 */
export function isAdminAppPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  if (pathname === "/admin") return true
  if (!pathname.startsWith("/admin/")) return false
  return true
}