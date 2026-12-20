const BLOCKED_COLOR_PREFIXES = [
  "text-red-",
  "text-green-",
  "text-emerald-",
  "text-blue-",
  "text-sky-",
  "text-gray-",
  "text-slate-",
  "text-white",
  "text-black",
  "text-amber-",
  "text-yellow-",
  "text-purple-",
] as const

/** Strip Tailwind / arbitrary color utilities so layout className cannot override semantic foreground. */
export function stripSemanticColorClasses(className: string | undefined): string {
  if (!className) return ""
  return className
    .split(/\s+/)
    .filter((token) => {
      if (!token) return false
      if (token.startsWith("text-[color:")) return false
      if (token.startsWith("text-[var(")) return false
      if (token === "text-white" || token === "text-black") return false
      return !BLOCKED_COLOR_PREFIXES.some((prefix) => token.startsWith(prefix))
    })
    .join(" ")
}

export function mergePresentationClasses(
  roleClasses: string,
  layoutClassName?: string,
): string {
  const layout = stripSemanticColorClasses(layoutClassName)
  return layout ? `${roleClasses} ${layout}`.trim() : roleClasses
}