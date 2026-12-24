/** True when `path` is exactly `prefix` or a nested route under `prefix/`. */
export function pathMatchesPrefix(path: string, prefix: string): boolean {
  if (path === prefix) return true
  if (!prefix.endsWith("/")) {
    return path.startsWith(`${prefix}/`)
  }
  return path.startsWith(prefix)
}