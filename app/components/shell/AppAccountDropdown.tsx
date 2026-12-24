"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { useUserProfile } from "@/lib/useUserProfile"
import { profilePath } from "@/lib/profileRoutes"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { resolveAffiliateMenuItem } from "@/lib/affiliateMenuItem"
import { webAppSignOut } from "@/lib/webAppSignOut"
import {
  NAV_ACCOUNT_APPEARANCE_CHECK_SLOT,
  NAV_ACCOUNT_APPEARANCE_SWATCH,
  NAV_ACCOUNT_APPEARANCE_SWATCHES,
  NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL,
  NAV_ACCOUNT_MENU_ICON,
  NAV_ACCOUNT_MENU_ICON_DANGER,
  NAV_ACCOUNT_MENU_ITEM,
  NAV_ACCOUNT_MENU_ITEM_DANGER,
  NAV_ACCOUNT_TRIGGER,
  NAV_DIVIDER,
} from "@/lib/navChromeStyles"
import {
  Bug,
  Check,
  ChevronRight,
  HandCoins,
  HelpCircle,
  Home,
  LogOut,
  Palette,
  PlayCircle,
  Settings,
  Star,
  UserCircle,
  type LucideIcon,
} from "lucide-react"
import { useContextualTourOptional } from "@/lib/contextualTour/ContextualTourProvider"
import { isNativeIos } from "@/lib/nativePlatform"
import {
  readWebAppearancePreferences,
  writeWebAppearance,
  type WebAppearance,
  WEB_APPEARANCE_CHANGE_EVENT,
} from "@/lib/webAppearance"
import { requestOpenCustomAppearanceEditor } from "@/lib/webAppearance/openCustomEditor"
import { APPEARANCE_GALLERY_OPTIONS } from "@/lib/webAppearance/builtinAppearanceOptions.ts"
import type { SavedCustomAppearancePreset } from "@/lib/webAppearance/types.ts"
import {
  applySavedCustomPreset,
  isActiveSavedPreset,
  listSavedCustomPresets,
} from "@/lib/webAppearance/savedCustomPresets.ts"
import { persistWebAppearancePreferences } from "@/lib/webAppearance/persistClientPreferences.ts"
import { cn } from "@/app/components/ui/cn"

type Props = {
  align?: "left" | "right"
}

type AppearanceMenuOption =
  | { kind: "preset"; id: WebAppearance; label: string }
  | { kind: "custom"; id: "custom"; label: string }

const APPEARANCE_OPTIONS: AppearanceMenuOption[] = APPEARANCE_GALLERY_OPTIONS.map((option) =>
  option.id === "custom"
    ? { kind: "custom", id: "custom", label: option.label }
    : { kind: "preset", id: option.id, label: option.label },
)

const SAVED_PRESET_SWATCH_KEYS = [
  "page",
  "surface",
  "accent",
  "accentSecondary",
  "positive",
  "negative",
] as const

type MenuPosition = {
  top: number
  left: number
  width: number
}

function AccountMenuIcon({ icon: Icon, danger }: { icon: LucideIcon; danger?: boolean }) {
  return (
    <Icon
      className={danger ? NAV_ACCOUNT_MENU_ICON_DANGER : NAV_ACCOUNT_MENU_ICON}
      strokeWidth={1.75}
      aria-hidden
    />
  )
}

function AppearanceMenuCheckmark({ show }: { show: boolean }) {
  return (
    <span className={NAV_ACCOUNT_APPEARANCE_CHECK_SLOT} aria-hidden>
      {show ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
    </span>
  )
}

function isCustomAppearanceMenuSelected(
  mode: WebAppearance,
  presets: SavedCustomAppearancePreset[],
  prefs: ReturnType<typeof readWebAppearancePreferences>,
): boolean {
  if (mode !== "custom") return false
  return !presets.some((preset) => isActiveSavedPreset(prefs, preset.id))
}

export default function AppAccountDropdown({ align = "right" }: Props) {
  const router = useRouter()
  const { user, profile } = useUserProfile()
  const [open, setOpen] = useState(false)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const [appearancePrefs, setAppearancePrefs] = useState(() => readWebAppearancePreferences())
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null)
  const [appearanceMenuPosition, setAppearanceMenuPosition] =
    useState<MenuPosition | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const appearanceRowRef = useRef<HTMLButtonElement>(null)

  const appearanceMode = appearancePrefs.mode
  const savedPresets = listSavedCustomPresets(appearancePrefs)

  const profileHref = profile
    ? profilePath(profile)
    : user?.id
      ? profilePath({ id: user.id })
      : null

  const affiliateMenuItem = resolveAffiliateMenuItem(profile?.referral_code)
  const tour = useContextualTourOptional()
  const hideWalkthroughOnNativeIos =
    typeof window !== "undefined" && isNativeIos()

  const closeMenu = useCallback(() => {
    setOpen(false)
    setAppearanceOpen(false)
  }, [])

  const syncAppearance = useCallback(() => {
    setAppearancePrefs(readWebAppearancePreferences())
  }, [])

  useEffect(() => {
    syncAppearance()
    window.addEventListener(WEB_APPEARANCE_CHANGE_EVENT, syncAppearance)
    window.addEventListener("storage", syncAppearance)
    return () => {
      window.removeEventListener(WEB_APPEARANCE_CHANGE_EVENT, syncAppearance)
      window.removeEventListener("storage", syncAppearance)
    }
  }, [syncAppearance])

  function updateMenuPosition() {
    const triggerEl = triggerRef.current
    if (!triggerEl) return
    const rect = triggerEl.getBoundingClientRect()
    const width = Math.max(200, 12.5 * 16)
    const gap = 6
    const left =
      align === "right"
        ? Math.max(8, rect.right - width)
        : Math.min(rect.left, window.innerWidth - width - 8)
    setMenuPosition({
      top: rect.bottom + gap,
      left,
      width,
    })
  }

  function updateAppearanceMenuPosition() {
    const row = appearanceRowRef.current
    const main = menuPosition
    if (!row || !main) return
    const rect = row.getBoundingClientRect()
    const width = 14 * 16
    const gap = 4
    const leftCandidate = main.left - width - gap
    const opensLeft = leftCandidate >= 8

    setAppearanceMenuPosition({
      top: opensLeft ? rect.top : rect.bottom + gap,
      left: opensLeft
        ? leftCandidate
        : Math.min(main.left, window.innerWidth - width - 8),
      width,
    })
  }

  useLayoutEffect(() => {
    if (!open) {
      setMenuPosition(null)
      setAppearanceMenuPosition(null)
      return
    }
    updateMenuPosition()
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
    }
  }, [open, align])

  useLayoutEffect(() => {
    if (!open || !appearanceOpen) {
      setAppearanceMenuPosition(null)
      return
    }
    updateAppearanceMenuPosition()
    window.addEventListener("resize", updateAppearanceMenuPosition)
    window.addEventListener("scroll", updateAppearanceMenuPosition, true)
    return () => {
      window.removeEventListener("resize", updateAppearanceMenuPosition)
      window.removeEventListener("scroll", updateAppearanceMenuPosition, true)
    }
  }, [open, appearanceOpen, menuPosition, savedPresets.length])

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node
      if (rootRef.current?.contains(target)) return
      const menu = document.getElementById("tt-account-dropdown-menu")
      const appearanceMenu = document.getElementById("tt-account-appearance-menu")
      if (menu?.contains(target) || appearanceMenu?.contains(target)) return
      closeMenu()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeMenu()
    }
    document.addEventListener("mousedown", onDocClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDocClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [open, closeMenu])

  const onSignOut = useCallback(() => {
    closeMenu()
    void webAppSignOut(router, user)
  }, [closeMenu, router, user])

  async function applySavedPresetFromMenu(presetId: string) {
    const result = applySavedCustomPreset(appearancePrefs, presetId)
    if (!result.ok) return
    setAppearancePrefs(result.prefs)
    await persistWebAppearancePreferences(result.prefs)
  }

  if (!user || !profileHref) return null

  const mainMenu =
    open && menuPosition ? (
      <div
        id="tt-account-dropdown-menu"
        className={NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL}
        role="menu"
        style={{
          top: menuPosition.top,
          left: menuPosition.left,
          minWidth: menuPosition.width,
        }}
      >
        <IntentPrefetchLink
          href={profileHref}
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={closeMenu}
        >
          <AccountMenuIcon icon={UserCircle} />
          View Profile
        </IntentPrefetchLink>
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/settings#account")
          }}
        >
          <AccountMenuIcon icon={Settings} />
          Settings
        </button>
        <button
          ref={appearanceRowRef}
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          aria-expanded={appearanceOpen}
          aria-haspopup="menu"
          onClick={() => setAppearanceOpen((v) => !v)}
        >
          <AccountMenuIcon icon={Palette} />
          <span className="min-w-0 flex-1">Appearance</span>
          <ChevronRight
            className={cn(
              "h-4 w-4 shrink-0 opacity-60 transition-transform",
              appearanceOpen && "translate-x-0.5 opacity-90"
            )}
            aria-hidden
          />
        </button>
        <div className={NAV_DIVIDER} role="separator" />
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push(affiliateMenuItem.href)
          }}
        >
          <AccountMenuIcon icon={HandCoins} />
          {affiliateMenuItem.label}
        </button>
        <div className={NAV_DIVIDER} role="separator" />
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/help")
          }}
        >
          <AccountMenuIcon icon={HelpCircle} />
          Help Center
        </button>
        {tour && !hideWalkthroughOnNativeIos ? (
          <button
            type="button"
            className={NAV_ACCOUNT_MENU_ITEM}
            role="menuitem"
            onClick={() => {
              closeMenu()
              tour?.beginReplay()
            }}
          >
            <AccountMenuIcon icon={PlayCircle} />
            App Walkthrough
          </button>
        ) : null}
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/report-bug")
          }}
        >
          <AccountMenuIcon icon={Bug} />
          Report Bug
        </button>
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/leave-review")
          }}
        >
          <AccountMenuIcon icon={Star} />
          Leave a Review
        </button>
        <div className={NAV_DIVIDER} role="separator" />
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/")
          }}
        >
          <AccountMenuIcon icon={Home} />
          Homepage
        </button>
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM_DANGER}
          role="menuitem"
          onClick={onSignOut}
        >
          <AccountMenuIcon icon={LogOut} danger />
          Sign Out
        </button>
      </div>
    ) : null

  const customMenuSelected = isCustomAppearanceMenuSelected(
    appearanceMode,
    savedPresets,
    appearancePrefs,
  )

  const appearanceMenu =
    open && appearanceOpen && appearanceMenuPosition ? (
      <div
        id="tt-account-appearance-menu"
        className={NAV_ACCOUNT_DROPDOWN_PANEL_PORTAL}
        role="menu"
        aria-label="Appearance"
        style={{
          top: appearanceMenuPosition.top,
          left: appearanceMenuPosition.left,
          minWidth: appearanceMenuPosition.width,
        }}
      >
        {APPEARANCE_OPTIONS.map((option) => {
          if (option.kind === "custom") {
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={customMenuSelected}
                className={cn(
                  NAV_ACCOUNT_MENU_ITEM,
                  customMenuSelected && "bg-accent-soft text-foreground",
                )}
                onClick={() => {
                  requestOpenCustomAppearanceEditor()
                  closeMenu()
                  router.push("/settings#appearance")
                }}
              >
                <AppearanceMenuCheckmark show={customMenuSelected} />
                <span className="min-w-0 flex-1">{option.label}</span>
              </button>
            )
          }
          const selected = appearanceMode === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              className={cn(
                NAV_ACCOUNT_MENU_ITEM,
                selected && "bg-accent-soft text-foreground",
              )}
              onClick={() => {
                writeWebAppearance(option.id)
                setAppearancePrefs(readWebAppearancePreferences())
              }}
            >
              <AppearanceMenuCheckmark show={selected} />
              <span className="min-w-0 flex-1">{option.label}</span>
            </button>
          )
        })}
        {savedPresets.length > 0 ? (
          <>
            <div className={NAV_DIVIDER} role="separator" />
            {savedPresets.map((preset) => {
              const selected = isActiveSavedPreset(appearancePrefs, preset.id)
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  className={cn(
                    NAV_ACCOUNT_MENU_ITEM,
                    "items-start py-2",
                    selected && "bg-accent-soft text-foreground",
                  )}
                  onClick={() => {
                    void applySavedPresetFromMenu(preset.id)
                  }}
                >
                  <AppearanceMenuCheckmark show={selected} />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm leading-tight">{preset.name}</span>
                    <span className={NAV_ACCOUNT_APPEARANCE_SWATCHES} aria-hidden>
                      {SAVED_PRESET_SWATCH_KEYS.map((key) => (
                        <span
                          key={key}
                          className={NAV_ACCOUNT_APPEARANCE_SWATCH}
                          style={{ backgroundColor: preset.tokens[key] }}
                        />
                      ))}
                    </span>
                  </span>
                </button>
              )
            })}
          </>
        ) : null}
        <div className={NAV_DIVIDER} role="separator" />
        <button
          type="button"
          className={NAV_ACCOUNT_MENU_ITEM}
          role="menuitem"
          onClick={() => {
            closeMenu()
            router.push("/settings#appearance")
          }}
        >
          <AccountMenuIcon icon={Settings} />
          Appearance settings
        </button>
      </div>
    ) : null

  return (
    <>
      <div ref={rootRef} className="relative inline-flex">
        <button
          ref={triggerRef}
          type="button"
          className={NAV_ACCOUNT_TRIGGER}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Account menu"
          onClick={() => {
            setOpen((v) => {
              if (v) setAppearanceOpen(false)
              return !v
            })
          }}
        >
          <ProfileAvatarImg
            src={profile?.avatar_url}
            alt={profile?.username ?? ""}
            className="h-9 w-9"
            displaySizePx={36}
          />
        </button>
      </div>
      {typeof document !== "undefined" && mainMenu
        ? createPortal(mainMenu, document.body)
        : null}
      {typeof document !== "undefined" && appearanceMenu
        ? createPortal(appearanceMenu, document.body)
        : null}
    </>
  )
}