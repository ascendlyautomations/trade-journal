import {
  ADMIN_NAV_CATEGORIES,
  adminNavItemIsActive,
} from "@/lib/adminNavConfig"

export const ADMIN_NAV_EXPANSION_STORAGE_KEY = "tt-admin-nav-expanded-categories"

const listeners = new Set<() => void>()

/** In-memory mirror of sessionStorage (client only). Cleared on test reset. */
let persistedCategoryIds: Set<string> | null = null

const serverSnapshotByPathname = new Map<string, Set<string>>()
const serverSnapshotKeyByPathname = new Map<string, string>()

let clientSnapshotCache: {
  pathname: string
  persistedKey: string
  snapshot: Set<string>
} | null = null

export function subscribeAdminNavCategoryExpansion(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function notifyAdminNavCategoryExpansion() {
  for (const listener of listeners) listener()
}

function expansionKey(ids: Iterable<string>): string {
  return [...ids].sort().join("\0")
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false
  for (const id of a) {
    if (!b.has(id)) return false
  }
  return true
}

/** Categories that contain the active route — deterministic for SSR. */
export function adminNavCategoriesOpenForPathname(pathname: string): ReadonlySet<string> {
  const open = new Set<string>()
  for (const category of ADMIN_NAV_CATEGORIES) {
    const active = category.items.some((item) => adminNavItemIsActive(pathname, item))
    if (active) open.add(category.id)
  }
  return open
}

function pathnameActiveKey(pathname: string): string {
  return expansionKey(adminNavCategoriesOpenForPathname(pathname))
}

function mergeExpansionIds(pathname: string, persisted: ReadonlySet<string>): Set<string> {
  const merged = new Set(persisted)
  for (const id of adminNavCategoriesOpenForPathname(pathname)) {
    merged.add(id)
  }
  return merged
}

export function readAdminNavExpandedCategoryIds(): Set<string> {
  if (typeof window === "undefined") {
    return persistedCategoryIds !== null ? new Set(persistedCategoryIds) : new Set()
  }
  if (persistedCategoryIds !== null) {
    return new Set(persistedCategoryIds)
  }
  try {
    const raw = window.sessionStorage.getItem(ADMIN_NAV_EXPANSION_STORAGE_KEY)
    if (!raw) {
      persistedCategoryIds = new Set()
      return new Set(persistedCategoryIds)
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      persistedCategoryIds = new Set()
      return new Set(persistedCategoryIds)
    }
    persistedCategoryIds = new Set(parsed.filter((v) => typeof v === "string"))
    return new Set(persistedCategoryIds)
  } catch {
    persistedCategoryIds = new Set()
    return new Set(persistedCategoryIds)
  }
}

export function writeAdminNavExpandedCategoryIds(ids: Set<string>): void {
  const previous = persistedCategoryIds ?? new Set<string>()
  const unchanged = setsEqual(previous, ids)
  persistedCategoryIds = new Set(ids)
  clientSnapshotCache = null

  if (unchanged) return

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(ADMIN_NAV_EXPANSION_STORAGE_KEY, JSON.stringify([...ids]))
    } catch {
      /* ignore */
    }
  }
  notifyAdminNavCategoryExpansion()
}

/** Server + hydration snapshot: pathname only (no sessionStorage). Cached per pathname. */
export function getAdminNavExpansionServerSnapshot(pathname: string): Set<string> {
  const key = pathnameActiveKey(pathname)
  const cachedKey = serverSnapshotKeyByPathname.get(pathname)
  const cached = serverSnapshotByPathname.get(pathname)
  if (cached && cachedKey === key) {
    return cached
  }

  const next = adminNavCategoriesOpenForPathname(pathname)
  const snapshot = new Set(next)
  serverSnapshotByPathname.set(pathname, snapshot)
  serverSnapshotKeyByPathname.set(pathname, key)
  return snapshot
}

/** Client snapshot: persisted toggles plus active route categories. Cached until storage or path changes. */
export function getAdminNavExpansionClientSnapshot(pathname: string): Set<string> {
  const isBrowser = typeof window !== "undefined"
  if (!isBrowser && persistedCategoryIds === null) {
    return getAdminNavExpansionServerSnapshot(pathname)
  }

  const persisted = isBrowser ? readAdminNavExpandedCategoryIds() : new Set(persistedCategoryIds)
  const persistedKey = expansionKey(persisted)

  if (
    clientSnapshotCache &&
    clientSnapshotCache.pathname === pathname &&
    clientSnapshotCache.persistedKey === persistedKey
  ) {
    return clientSnapshotCache.snapshot
  }

  const snapshot = mergeExpansionIds(pathname, persisted)
  clientSnapshotCache = { pathname, persistedKey, snapshot }
  return snapshot
}

export function isAdminNavCategoryOpen(
  _pathname: string,
  categoryId: string,
  expanded: Set<string>
): boolean {
  return expanded.has(categoryId)
}

export function toggleAdminNavCategoryExpanded(pathname: string, categoryId: string): void {
  const stored = readAdminNavExpandedCategoryIds()
  const next = new Set(stored)
  if (next.has(categoryId)) {
    next.delete(categoryId)
  } else {
    next.add(categoryId)
  }
  for (const id of adminNavCategoriesOpenForPathname(pathname)) {
    next.add(id)
  }
  writeAdminNavExpandedCategoryIds(next)
}

/** Persist merged expansion when route changes (keeps active sections open). */
export function syncAdminNavExpansionForPathname(pathname: string): void {
  const stored = readAdminNavExpandedCategoryIds()
  const next = new Set(stored)
  let changed = false
  for (const id of adminNavCategoriesOpenForPathname(pathname)) {
    if (!next.has(id)) {
      next.add(id)
      changed = true
    }
  }
  if (changed) writeAdminNavExpandedCategoryIds(next)
}

/** Test-only: reset module caches (no sessionStorage). */
export function __resetAdminNavCategoryExpansionForTests(): void {
  persistedCategoryIds = null
  clientSnapshotCache = null
  serverSnapshotByPathname.clear()
  serverSnapshotKeyByPathname.clear()
}

/** Test-only: simulate sessionStorage-backed preferences on the client. */
export function __setAdminNavPersistedCategoriesForTests(ids: Iterable<string>): void {
  persistedCategoryIds = new Set(ids)
  clientSnapshotCache = null
}