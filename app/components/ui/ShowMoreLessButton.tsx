"use client"

type Props = {
  expanded: boolean
  onToggle: () => void
  className?: string
}

export default function ShowMoreLessButton({
  expanded,
  onToggle,
  className = "",
}: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`tt-show-more-less text-sm font-semibold text-[color:var(--tt-accent)] hover:underline ${className}`.trim()}
    >
      {expanded ? "Show Less" : "Show More"}
    </button>
  )
}