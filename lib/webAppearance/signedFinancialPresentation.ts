import { signedPnlTextClass } from "../financialPresentation.ts"
import { TT_TEXT_PRIMARY_CLASS, TT_TEXT_MUTED_CLASS } from "./semanticColorContract.ts"
import type { PresentationFinancialRole } from "./presentationRoles.ts"

export type SignedFinancialPresentation = {
  role: PresentationFinancialRole
  className: string
  isMissing: boolean
}

/** Map numeric P/L (or null) to presentation role + class — does not format values. */
export function signedFinancialPresentation(
  value: number | null | undefined,
): SignedFinancialPresentation {
  if (value == null || !Number.isFinite(value)) {
    return {
      role: "financial-missing",
      className: `${TT_TEXT_MUTED_CLASS} tabular-nums`,
      isMissing: true,
    }
  }
  if (value > 0) {
    return {
      role: "financial-positive",
      className: `${signedPnlTextClass(value)} tabular-nums`,
      isMissing: false,
    }
  }
  if (value < 0) {
    return {
      role: "financial-negative",
      className: `${signedPnlTextClass(value)} tabular-nums`,
      isMissing: false,
    }
  }
  return {
    role: "financial-neutral",
    className: `${TT_TEXT_PRIMARY_CLASS} tabular-nums`,
    isMissing: false,
  }
}