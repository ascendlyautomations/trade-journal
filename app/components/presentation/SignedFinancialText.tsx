"use client"

import type { ReactNode } from "react"
import { formatCurrency } from "@/lib/formatCurrency"
import { mergePresentationClasses } from "@/lib/webAppearance/presentationClassMerge"
import { PRESENTATION_ROLE_ATTR } from "@/lib/webAppearance/presentationRoles"
import { signedFinancialPresentation } from "@/lib/webAppearance/signedFinancialPresentation"

export type SignedFinancialTextProps = {
  value: number | null | undefined
  format?: (amount: number) => string
  missingDisplay?: ReactNode
  className?: string
}

export default function SignedFinancialText({
  value,
  format = formatCurrency,
  missingDisplay = "—",
  className,
}: SignedFinancialTextProps) {
  const pres = signedFinancialPresentation(value)
  const text =
    pres.isMissing
      ? missingDisplay
      : typeof format === "function"
        ? format(value as number)
        : String(value)

  return (
    <span
      {...{ [PRESENTATION_ROLE_ATTR]: pres.role }}
      className={mergePresentationClasses(pres.className, className)}
      data-testid={`presentation.financial.${pres.role}`}
    >
      {text}
    </span>
  )
}