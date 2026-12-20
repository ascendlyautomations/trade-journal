"use client"

import type { ReactNode } from "react"
import { cn } from "@/app/components/ui/cn"
import { stripSemanticColorClasses } from "@/lib/webAppearance/presentationClassMerge"
import {
  PRESENTATION_CARD_SURFACE_CLASS,
  PRESENTATION_NESTED_SURFACE_CLASS,
} from "@/lib/webAppearance/presentationRoles"

export type AppCardProps = {
  children: ReactNode
  nested?: boolean
  className?: string
  "data-testid"?: string
}

export default function AppCard({
  children,
  nested = false,
  className,
  "data-testid": testId,
}: AppCardProps) {
  const surface = nested ? PRESENTATION_NESTED_SURFACE_CLASS : PRESENTATION_CARD_SURFACE_CLASS
  return (
    <div
      className={cn(surface, stripSemanticColorClasses(className))}
      data-tt-pres-surface-level={nested ? "nested" : "card"}
      data-testid={testId ?? (nested ? "presentation.nested-surface" : "presentation.card-surface")}
    >
      {children}
    </div>
  )
}