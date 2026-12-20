"use client"

import type { ElementType, ReactNode } from "react"
import { mergePresentationClasses } from "@/lib/webAppearance/presentationClassMerge"
import {
  PRESENTATION_HEADING_ROLE_CLASS,
  PRESENTATION_ROLE_ATTR,
  type PresentationHeadingRole,
} from "@/lib/webAppearance/presentationRoles"

const DEFAULT_TAG: Record<PresentationHeadingRole, ElementType> = {
  "page-heading": "h1",
  "section-heading": "h2",
  "card-heading": "h3",
  "subsection-heading": "h4",
}

export type PresentationHeadingProps = {
  level: PresentationHeadingRole
  children: ReactNode
  as?: ElementType
  className?: string
}

export default function PresentationHeading({
  level,
  children,
  as,
  className,
}: PresentationHeadingProps) {
  const Component = as ?? DEFAULT_TAG[level]
  return (
    <Component
      {...{ [PRESENTATION_ROLE_ATTR]: level }}
      className={mergePresentationClasses(PRESENTATION_HEADING_ROLE_CLASS[level], className)}
      data-testid={`presentation.heading.${level}`}
    >
      {children}
    </Component>
  )
}