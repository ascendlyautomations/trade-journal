"use client"

import { Star } from "lucide-react"
import { memo } from "react"

type StarRatingInputProps = {
  value: number
  onChange: (rating: number) => void
  disabled?: boolean
  size?: "sm" | "md"
}

function StarRatingInput({
  value,
  onChange,
  disabled = false,
  size = "md",
}: StarRatingInputProps) {
  const iconClass = size === "sm" ? "h-5 w-5" : "h-7 w-7"

  return (
    <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={filled}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            disabled={disabled}
            onClick={() => onChange(star)}
            className="rounded-md p-1 text-[color:var(--tt-accent)] transition hover:scale-110 hover:bg-[color:var(--tt-surface-hover)] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:hover:scale-100"
          >
            <Star
              className={iconClass}
              strokeWidth={1.75}
              aria-hidden
              fill={filled ? "currentColor" : "none"}
            />
          </button>
        )
      })}
    </div>
  )
}

export default memo(StarRatingInput)
