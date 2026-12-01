"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { useUserProfile } from "@/lib/useUserProfile"
import { profilePath } from "@/lib/profileRoutes"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { resolveAffiliateMenuItem } from "@/lib/affiliateMenuItem"
import { webAppSignOut } from "@/lib/webAppSignOut"
import UserReviewModal from "@/app/components/beta/UserReviewModal"
import BugReportModal from "@/app/components/BugReportModal"
import {
  NAV_ACCOUNT_DROPDOWN_PANEL,
  NAV_MENU_ROW,
  NAV_MENU_ROW_DESTRUCTIVE,
  NAV_DIVIDER,
} from "@/lib/navChromeStyles"

type Props = {
  align?: "left" | "right"
}

export default function AppAccountDropdown({ align = "right" }: Props) {
  const router = useRouter()
  const { user, profile } = useUserProfile()
  const [open, setOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [bugOpen, setBugOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const profileHref = profile
    ? profilePath(profile)
    : user?.id
      ? profilePath({ id: user.id })
      : null

  const affiliateMenuItem = resolveAffiliateMenuItem(profile?.referral_code)

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDocClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDocClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const onSignOut = useCallback(() => {
    setOpen(false)
    void webAppSignOut(router, user)
  }, [router, user])

  if (!user || !profileHref) return null

  return (
    <>
      <div ref={rootRef} className="relative">
        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full ring-1 ring-[var(--tt-border)] transition hover:ring-[var(--tt-border-strong)]"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Account menu"
          onClick={() => setOpen((v) => !v)}
        >
          <ProfileAvatarImg
            src={profile?.avatar_url}
            alt={profile?.username ?? ""}
            className="h-8 w-8"
            displaySizePx={32}
          />
        </button>
        {open ? (
          <div
            className={`${NAV_ACCOUNT_DROPDOWN_PANEL} ${align === "right" ? "right-0" : "left-0"}`}
            role="menu"
          >
            <IntentPrefetchLink
              href={profileHref}
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              View Profile
            </IntentPrefetchLink>
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                router.push("/settings#account")
              }}
            >
              Settings
            </button>
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                router.push("/settings#appearance")
              }}
            >
              Appearance
            </button>
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                router.push(affiliateMenuItem.href)
              }}
            >
              {affiliateMenuItem.label}
            </button>
            <div className={NAV_DIVIDER} role="separator" />
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                router.push("/help")
              }}
            >
              Help Center
            </button>
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                setReviewOpen(true)
              }}
            >
              Leave a Review
            </button>
            <button
              type="button"
              className={NAV_MENU_ROW}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                setBugOpen(true)
              }}
            >
              Report Bug
            </button>
            <div className={NAV_DIVIDER} role="separator" />
            <button
              type="button"
              className={NAV_MENU_ROW_DESTRUCTIVE}
              role="menuitem"
              onClick={onSignOut}
            >
              Sign Out
            </button>
          </div>
        ) : null}
      </div>
      <UserReviewModal
        open={reviewOpen}
        userId={user?.id ?? null}
        onClose={() => setReviewOpen(false)}
      />
      <BugReportModal open={bugOpen} onClose={() => setBugOpen(false)} />
    </>
  )
}