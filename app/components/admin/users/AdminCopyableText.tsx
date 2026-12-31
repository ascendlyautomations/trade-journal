"use client"

import { useState } from "react"
import { Copy, Check } from "lucide-react"

export function AdminCopyableText({
  value,
  display,
  label,
  className,
}: {
  value: string
  /** Visible text; defaults to value */
  display?: string
  label: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const shown = display ?? value

  async function copy() {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      /* ignore */
    }
  }

  if (!value) {
    return <span className={className}>—</span>
  }

  return (
    <span className={`inline-flex max-w-full items-center gap-1 ${className ?? ""}`}>
      <span className="min-w-0 truncate font-mono text-xs" title={value}>
        {shown}
      </span>
      <button
        type="button"
        className="tt-admin-queue-btn shrink-0 px-1.5 py-0.5"
        aria-label={`Copy ${label}`}
        onClick={() => void copy()}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden />
        )}
      </button>
    </span>
  )
}