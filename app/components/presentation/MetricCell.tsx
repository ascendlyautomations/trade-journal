"use client"

import type { ReactNode } from "react"
import { mergePresentationClasses } from "@/lib/webAppearance/presentationClassMerge"
import {
  PRESENTATION_BODY_CLASS,
  PRESENTATION_METRIC_LABEL_CLASS,
  PRESENTATION_METRIC_VALUE_CLASS,
  PRESENTATION_ROLE_ATTR,
} from "@/lib/webAppearance/presentationRoles"
import SignedFinancialText from "./SignedFinancialText"

export type MetricCellProps = {
  label: string
  value?: ReactNode
  /** When set, value renders via signed financial presentation (ignores `value`). */
  financialValue?: number | null | undefined
  formatFinancial?: (amount: number) => string
  labelClassName?: string
  valueClassName?: string
  className?: string
  /** Supporting description — secondary text, not muted metadata. */
  supportingText?: string
}

export default function MetricCell({
  label,
  value,
  financialValue,
  formatFinancial,
  labelClassName,
  valueClassName,
  className,
  supportingText,
}: MetricCellProps) {
  return (
    <div className={mergePresentationClasses("flex min-w-0 flex-col gap-0.5", className)}>
      <span
        {...{ [PRESENTATION_ROLE_ATTR]: "metric-label" }}
        className={mergePresentationClasses(PRESENTATION_METRIC_LABEL_CLASS, labelClassName)}
        data-testid="presentation.metric-label"
      >
        {label}
      </span>
      {financialValue !== undefined ? (
        <SignedFinancialText
          value={financialValue}
          format={formatFinancial}
          className={valueClassName}
        />
      ) : (
        <span
          {...{ [PRESENTATION_ROLE_ATTR]: "metric-value" }}
          className={mergePresentationClasses(
            PRESENTATION_METRIC_VALUE_CLASS,
            valueClassName,
          )}
          data-testid="presentation.metric-value"
        >
          {value ?? "—"}
        </span>
      )}
      {supportingText ? (
        <span
          {...{ [PRESENTATION_ROLE_ATTR]: "body" }}
          className={PRESENTATION_BODY_CLASS}
        >
          {supportingText}
        </span>
      ) : null}
    </div>
  )
}