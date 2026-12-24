"use client"

import Link from "next/link"
import { ChevronRight, type LucideIcon } from "lucide-react"
import {
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_LIST_ROW,
  SETTINGS_V2_LIST_ROW_TITLE,
  SETTINGS_V2_LIST_ROW_SUB,
} from "@/app/components/settings/settingsV2Chrome"

const LIST_BUTTON = "tt-settings-v2-list-button"

type Props = {
  title: string
  description: string
  icon?: LucideIcon
  href?: string
  newTab?: boolean
  onAction?: () => void
  disabled?: boolean
}

export default function SettingsSupportActionRow({
  title,
  description,
  icon: Icon,
  href,
  newTab,
  onAction,
  disabled,
}: Props) {
  const content = (
    <>
      {Icon ? (
        <Icon
          className={`h-[1.125rem] w-[1.125rem] shrink-0 ${SETTINGS_V2_BODY_MUTED}`}
          strokeWidth={1.75}
          aria-hidden
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className={SETTINGS_V2_LIST_ROW_TITLE}>{title}</p>
        <p className={SETTINGS_V2_LIST_ROW_SUB}>{description}</p>
      </div>
      <ChevronRight
        className={`h-4 w-4 shrink-0 ${SETTINGS_V2_BODY_MUTED}`}
        aria-hidden
      />
    </>
  )

  if (href) {
    return (
      <li className={SETTINGS_V2_LIST_ROW}>
        <Link
          href={href}
          target={newTab ? "_blank" : undefined}
          rel={newTab ? "noopener noreferrer" : undefined}
          className={LIST_BUTTON}
        >
          {content}
        </Link>
      </li>
    )
  }

  return (
    <li className={SETTINGS_V2_LIST_ROW}>
      <button
        type="button"
        className={LIST_BUTTON}
        disabled={disabled}
        onClick={onAction}
      >
        {content}
      </button>
    </li>
  )
}