"use client"

import type { FormHTMLAttributes, ReactNode } from "react"
import { MOBILE_WEB_FORM_SUBMIT, MOBILE_WEB_SHELL_HIDE_DESKTOP } from "@/lib/mobileWebDesignStandards"

type MobileWebFormShellProps = FormHTMLAttributes<HTMLFormElement> & {
  children: ReactNode
  submitLabel?: string
  submitDisabled?: boolean
  onSubmit: FormHTMLAttributes<HTMLFormElement>["onSubmit"]
  footerExtra?: ReactNode
}

/**
 * Stacked mobile form: scrollable fields + sticky full-width submit (shell viewport only).
 */
export default function MobileWebFormShell({
  children,
  submitLabel = "Save",
  submitDisabled,
  onSubmit,
  footerExtra,
  className = "",
  ...formProps
}: MobileWebFormShellProps) {
  return (
    <form
      {...formProps}
      onSubmit={onSubmit}
      className={`tt-mobile-web-form flex min-h-0 flex-col gap-4 ${className}`.trim()}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">{children}</div>
      <div
        className={`sticky bottom-0 z-10 -mx-1 flex flex-col gap-2 border-t border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] ${MOBILE_WEB_SHELL_HIDE_DESKTOP}`}
      >
        {footerExtra}
        <button
          type="submit"
          disabled={submitDisabled}
          className={`${MOBILE_WEB_FORM_SUBMIT} bg-[color:var(--tt-accent)] text-[color:var(--tt-accent-foreground,#0b1f3a)] disabled:opacity-50`}
        >
          {submitLabel}
        </button>
      </div>
    </form>
  )
}