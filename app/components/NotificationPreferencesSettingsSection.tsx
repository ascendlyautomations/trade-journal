"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import type { NotificationPreferenceKey } from "@/lib/notificationPreferences"
import {
  ensureNotificationPreferencesLoaded,
  getCachedNotificationPreferences,
  subscribeNotificationPreferencesCache,
  updateNotificationPreference,
} from "@/lib/notificationPreferencesCache"
import SettingsV2Toggle from "@/app/components/settings/SettingsV2Toggle"
import {
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_CARD,
  SETTINGS_V2_CARD_PAD_COMPACT,
  SETTINGS_V2_NOTIFICATION_CATEGORY,
  SETTINGS_V2_PROFILE_CARD,
  SETTINGS_V2_PROFILE_COLUMNS,
  SETTINGS_V2_PROFILE_COLUMNS_FLUSH,
  SETTINGS_V2_PROFILE_FORM,
  SETTINGS_V2_PROFILE_PANEL_SECTION,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_TOGGLE_STACK,
} from "@/app/components/settings/settingsV2Chrome"

type ToggleItem = {
  key: NotificationPreferenceKey
  label: string
  description?: string
}

type ToggleSection = {
  title: string
  items: ToggleItem[]
}

const PREFERENCE_SECTIONS: ToggleSection[] = [
  {
    title: "Social Notifications",
    items: [
      { key: "likes_enabled", label: "Likes" },
      { key: "comments_enabled", label: "Comments" },
      { key: "replies_enabled", label: "Replies" },
      { key: "mentions_enabled", label: "Mentions" },
      { key: "reactions_enabled", label: "Reactions" },
    ],
  },
  {
    title: "Followers",
    items: [
      { key: "followers_enabled", label: "New Followers" },
      { key: "follow_requests_enabled", label: "Follow Requests" },
      {
        key: "follow_request_accepts_enabled",
        label: "Accepted Follow Requests",
      },
    ],
  },
  {
    title: "Messages",
    items: [
      { key: "direct_messages_enabled", label: "Direct Messages" },
      { key: "story_replies_enabled", label: "Story Replies" },
      { key: "shares_enabled", label: "Shared Trades / Posts" },
    ],
  },
  {
    title: "Trade Rooms",
    items: [
      { key: "room_messages_enabled", label: "Room Messages" },
      { key: "room_mentions_enabled", label: "Room Mentions" },
      { key: "room_joins_enabled", label: "Room Joins" },
      { key: "room_live_streams_enabled", label: "Live Stream Notifications" },
    ],
  },
  {
    title: "Achievements",
    items: [
      { key: "achievement_likes_enabled", label: "Achievement Likes" },
      {
        key: "achievement_comments_enabled",
        label: "Achievement Comments",
      },
      { key: "achievement_unlocks_enabled", label: "New Achievements" },
    ],
  },
  {
    title: "System",
    items: [
      {
        key: "product_updates_enabled",
        label: "Product Updates",
      },
      {
        key: "maintenance_enabled",
        label: "Maintenance Notifications",
      },
      {
        key: "announcements_enabled",
        label: "Feature Announcements",
      },
    ],
  },
]

function SettingsToggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string
  description?: string
  checked: boolean
  disabled?: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <div
      className={`flex items-start justify-between gap-4 border-b border-white/5 py-3 last:border-b-0 ${
        disabled ? "opacity-45" : ""
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-gray-400">
            {description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed ${
          checked ? "bg-blue-500" : "bg-white/20"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  )
}

type Props = {
  userId: string | undefined
  /** Full Settings page, Activity preferences modal, or desktop sidebar panel. */
  layout?: "settings" | "modal" | "sidebar"
}

export default function NotificationPreferencesSettingsSection({
  userId,
  layout = "settings",
}: Props) {
  const initialCached = useMemo(
    () => (userId ? getCachedNotificationPreferences(userId) : null),
    [userId]
  )
  const [preferences, setPreferences] = useState(initialCached)
  const [loading, setLoading] = useState(Boolean(userId) && !initialCached)
  const [savingKey, setSavingKey] = useState<NotificationPreferenceKey | null>(
    null
  )

  const refreshFromCache = useCallback(() => {
    if (!userId) return
    const cached = getCachedNotificationPreferences(userId)
    if (cached) setPreferences(cached)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    return subscribeNotificationPreferencesCache(refreshFromCache)
  }, [userId, refreshFromCache])

  useEffect(() => {
    if (!userId) return
    let cancelled = false

    void (async () => {
      const cached = getCachedNotificationPreferences(userId)
      if (cached) {
        setPreferences(cached)
        setLoading(false)
        return
      }

      setLoading(true)
      const loaded = await ensureNotificationPreferencesLoaded(supabase, userId)
      if (!cancelled) {
        setPreferences(loaded)
        setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  async function handleToggle(
    key: NotificationPreferenceKey,
    next: boolean
  ) {
    if (!userId || !preferences || savingKey) return

    const previous = preferences
    const optimistic = { ...preferences, [key]: next }
    setPreferences(optimistic)
    setSavingKey(key)

    const saved = await updateNotificationPreference(supabase, userId, {
      [key]: next,
    })

    setSavingKey(null)
    if (saved) {
      setPreferences(saved)
    } else {
      setPreferences(previous)
    }
  }

  const masterEnabled = preferences?.notifications_enabled ?? true
  const controlsDisabled = !masterEnabled || Boolean(savingKey)

  if (!userId) return null

  const panelShellClass =
    layout === "sidebar"
      ? "rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md md:p-5"
      : SETTINGS_V2_CARD

  if (loading && !preferences) {
    const loadingClass =
      layout === "modal"
        ? `${SETTINGS_V2_BODY_MUTED} text-sm`
        : `${panelShellClass} ${SETTINGS_V2_BODY_MUTED} text-sm ${
            layout === "sidebar" ? "tt-notifications-prefs-panel" : ""
          }`
    return <div className={loadingClass}>Loading notification preferences…</div>
  }

  if (!preferences) return null

  const prefs = preferences

  const masterToggle =
    layout === "sidebar" ? (
      <SettingsToggle
        label="Enable Notifications"
        checked={masterEnabled}
        disabled={savingKey === "notifications_enabled"}
        onChange={(next) => void handleToggle("notifications_enabled", next)}
      />
    ) : (
      <SettingsV2Toggle
        label="Enable notifications"
        description="Account-level preferences for in-app and email alerts. Browser push permission is separate from native iOS push."
        checked={masterEnabled}
        disabled={savingKey === "notifications_enabled"}
        onChange={(next) => void handleToggle("notifications_enabled", next)}
      />
    )

  const categorySections = PREFERENCE_SECTIONS.map((section) => (
    <section key={section.title}>
      <h3
        className={
          layout === "sidebar"
            ? "mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-blue-300"
            : "mb-1 text-sm font-semibold uppercase tracking-wide text-blue-300"
        }
      >
        {section.title}
      </h3>
      <div className={layout === "sidebar" ? "mt-1" : "mt-2"}>
        {section.items.map((item) => (
          <SettingsToggle
            key={item.key}
            label={item.label}
            description={item.description}
            checked={Boolean(prefs[item.key])}
            disabled={controlsDisabled || savingKey === item.key}
            onChange={(next) => void handleToggle(item.key, next)}
          />
        ))}
      </div>
    </section>
  ))

  if (layout === "modal") {
    return (
      <div className="tt-activity-v2-prefs-modal-content">
        <div className="tt-activity-v2-prefs-master">
          <SettingsV2Toggle
            label="Enable notifications"
            description="Master control for in-app and email alerts below. Browser push permission is managed separately."
            checked={masterEnabled}
            disabled={savingKey === "notifications_enabled"}
            onChange={(next) => void handleToggle("notifications_enabled", next)}
          />
        </div>

        <div className="tt-activity-v2-prefs-sections">
          {PREFERENCE_SECTIONS.map((section) => (
            <section
              key={section.title}
              className={SETTINGS_V2_NOTIFICATION_CATEGORY}
            >
              <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>
                {section.title}
              </h3>
              <div className={SETTINGS_V2_TOGGLE_STACK}>
                {section.items.map((item) => (
                  <SettingsV2Toggle
                    key={item.key}
                    label={item.label}
                    description={item.description}
                    checked={Boolean(prefs[item.key])}
                    disabled={controlsDisabled || savingKey === item.key}
                    onChange={(next) => void handleToggle(item.key, next)}
                    compact
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    )
  }

  if (layout === "sidebar") {
    return (
      <aside
        aria-label="Notification preferences"
        className="tt-notifications-prefs-panel min-w-0 lg:sticky lg:top-[calc(var(--app-header-offset,4rem)+1rem)] lg:self-start"
      >
        <div className={panelShellClass}>
          <div className="mb-4 border-b border-white/10 pb-3">
            <h2 className="text-sm font-semibold text-white">
              Notification preferences
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-gray-400">
              Control which alerts you receive. Changes sync with Settings.
            </p>
            <Link
              href="/settings#notifications"
              className="mt-2 inline-block text-xs font-medium text-blue-300 transition hover:text-blue-200"
            >
              Full notification settings →
            </Link>
          </div>

          <div className="border-b border-white/10 pb-1">{masterToggle}</div>

          <div className="mt-4 max-h-[min(70vh,720px)] space-y-4 overflow-y-auto pr-0.5 scrollbar-thin">
            {categorySections}
          </div>
        </div>
      </aside>
    )
  }

  const notificationColumnSplit = Math.ceil(PREFERENCE_SECTIONS.length / 2)
  const notificationColumns = [
    PREFERENCE_SECTIONS.slice(0, notificationColumnSplit),
    PREFERENCE_SECTIONS.slice(notificationColumnSplit),
  ]

  function renderSettingsCategory(section: ToggleSection) {
    return (
      <div key={section.title} className={SETTINGS_V2_NOTIFICATION_CATEGORY}>
        <h3 className={SETTINGS_V2_PROFILE_SECTION_HEADING}>{section.title}</h3>
        <div className={SETTINGS_V2_TOGGLE_STACK}>
          {section.items.map((item) => (
            <SettingsV2Toggle
              key={item.key}
              label={item.label}
              description={item.description}
              checked={Boolean(prefs[item.key])}
              disabled={controlsDisabled || savingKey === item.key}
              onChange={(next) => void handleToggle(item.key, next)}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <article
      className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_CARD_PAD_COMPACT} ${SETTINGS_V2_PROFILE_CARD} ${SETTINGS_V2_PROFILE_FORM}`}
      data-testid="settings.notifications"
    >
      {masterToggle}

      <div className={SETTINGS_V2_PROFILE_PANEL_SECTION}>
        <div
          className={`${SETTINGS_V2_PROFILE_COLUMNS} ${SETTINGS_V2_PROFILE_COLUMNS_FLUSH}`}
        >
          {notificationColumns.map((columnSections, columnIndex) => (
            <div
              key={columnIndex === 0 ? "notifications-col-a" : "notifications-col-b"}
              className="min-w-0"
            >
              {columnSections.map((section) => renderSettingsCategory(section))}
            </div>
          ))}
        </div>
      </div>
    </article>
  )
}
