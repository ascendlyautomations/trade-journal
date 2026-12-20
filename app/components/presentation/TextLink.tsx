"use client"

import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { mergePresentationClasses } from "@/lib/webAppearance/presentationClassMerge"
import {
  PRESENTATION_ROLE_ATTR,
  PRESENTATION_TEXT_ACTION_CLASS,
} from "@/lib/webAppearance/presentationRoles"

type TextLinkProps = {
  children: ReactNode
  className?: string
} & (
  | ({ href: string } & Omit<ComponentProps<typeof Link>, "className" | "children">)
  | ({ href?: undefined } & ComponentProps<"button">)
)

export default function TextLink(props: TextLinkProps) {
  const { children, className, ...rest } = props
  const classes = mergePresentationClasses(PRESENTATION_TEXT_ACTION_CLASS, className)

  if ("href" in rest && rest.href) {
    const { href, ...linkRest } = rest
    return (
      <Link
        href={href}
        {...linkRest}
        {...{ [PRESENTATION_ROLE_ATTR]: "text-action" }}
        className={classes}
        data-testid="presentation.text-action"
      >
        {children}
      </Link>
    )
  }

  const buttonRest = rest as ComponentProps<"button">
  return (
    <button
      type="button"
      {...buttonRest}
      {...{ [PRESENTATION_ROLE_ATTR]: "text-action" }}
      className={classes}
      data-testid="presentation.text-action"
    >
      {children}
    </button>
  )
}