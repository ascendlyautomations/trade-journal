"use client"

import type { ReactNode } from "react"
import { authUtilityPresentationRootProps } from "@/lib/authenticatedUtilityPageShell"
import {
  submissionPageContainer,
  submissionPageShell,
} from "@/lib/submissionFormStyles"

type Props = {
  children: ReactNode
}

export default function SupportSubmissionShell({ children }: Props) {
  return (
    <div
      {...authUtilityPresentationRootProps}
      className={`tt-phase4-dark ${submissionPageShell}`}
    >
      <div className={submissionPageContainer}>{children}</div>
    </div>
  )
}