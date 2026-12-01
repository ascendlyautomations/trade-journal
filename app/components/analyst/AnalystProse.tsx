"use client"

import { prepareCoachMarkdownForDisplay } from "@/lib/normalizeCoachMarkdownProse"

export default function AnalystProse({ text }: { text: string }) {
  const prepared = prepareCoachMarkdownForDisplay(text)
  const lines = prepared.split("\n")
  return (
    <div className="space-y-2">
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (trimmed.startsWith("## ")) {
          return (
            <p key={i} className="tt-analyst-v2-prose-heading">
              {trimmed.slice(3)}
            </p>
          )
        }
        if (trimmed.startsWith("- ")) {
          return (
            <p key={i} className="tt-analyst-v2-prose-li">
              • {trimmed.slice(2)}
            </p>
          )
        }
        if (!trimmed) return <br key={i} />
        return (
          <p key={i} className="tt-analyst-v2-prose-body">
            {trimmed}
          </p>
        )
      })}
    </div>
  )
}