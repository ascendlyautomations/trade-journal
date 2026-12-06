/** Escape ILIKE wildcards — mirrors native `SearchQueryNormalization`. */
export function sanitizeExploreIlikeTerm(term: string): string {
  return term.replace(/[%_\\]/g, "").trim()
}

export function buildExploreProfileSearchFilter(term: string): string | null {
  const safe = sanitizeExploreIlikeTerm(term)
  if (safe.length < 2) return null
  return `username.ilike.%${safe}%,name.ilike.%${safe}%`
}