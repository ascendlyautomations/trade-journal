"use client"

import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { CREATE_ROUTE } from "@/lib/createRoutes"
import type { MobileWebHamburgerSection } from "@/lib/mobileWebHamburger"
import {
  MOBILE_WEB_HAMBURGER_CREATE_SECTION_ID,
  MOBILE_WEB_HAMBURGER_SUPPORT_SECTION_ID,
  type MobileWebNavSectionModel,
} from "@/lib/mobileWebNavConfig"
import {
  NAV_CTA_PRIMARY,
  NAV_ITEM_ACTIVE,
  NAV_ITEM_INACTIVE,
  NAV_ITEM_INACTIVE_HOVER_SURFACE,
} from "@/lib/navChromeStyles"
import {
  ChevronDown,
  ChevronUp,
  CircleHelp,
  CirclePlus,
  Home,
  LogOut,
  Settings,
  Shield,
  type LucideIcon,
} from "lucide-react"
import { desktopNavTourTargetForItem } from "@/lib/contextualTour/desktopNavTourTargets"
import type { MouseEvent as ReactMouseEvent, ReactNode } from "react"

const CREATE_ENTRIES = [
  { href: CREATE_ROUTE.addTrade, label: "Add Trade" },
  { href: CREATE_ROUTE.post, label: "Post" },
  { href: CREATE_ROUTE.clip, label: "Clip" },
  { href: CREATE_ROUTE.achievement, label: "Achievement" },
  { href: CREATE_ROUTE.withdrawal, label: "Withdrawal" },
  { href: CREATE_ROUTE.story, label: "Story" },
] as const

const ROW =
  "tt-mobile-web-press flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition"
const SECTION_PANEL =
  "overflow-hidden transition-[max-height] duration-200 ease-out"
const ICON = "h-5 w-5 shrink-0"
const DIVIDER = "my-1 border-t border-[color:var(--tt-border)]"

function rowClass(active: boolean, muted = false) {
  if (active) return `${ROW} ${NAV_ITEM_ACTIVE}`
  if (muted) return `${ROW} ${NAV_ITEM_INACTIVE}`
  return `${ROW} ${NAV_ITEM_INACTIVE_HOVER_SURFACE}`
}

function AccordionSection({
  id,
  label,
  icon: Icon,
  open,
  childActive,
  onToggle,
  children,
}: {
  id: MobileWebHamburgerSection | typeof MOBILE_WEB_HAMBURGER_SUPPORT_SECTION_ID
  label: string
  icon: LucideIcon
  open: boolean
  childActive: boolean
  onToggle: (id: string) => void
  children: ReactNode
}) {
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`tt-mobile-web-hamburger-${id}`}
        onClick={() => onToggle(id)}
        className={`${ROW} justify-between ${
          childActive && !open
            ? NAV_ITEM_ACTIVE
            : NAV_ITEM_INACTIVE_HOVER_SURFACE
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon className={ICON} aria-hidden />
          <span className="font-medium">{label}</span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
        )}
      </button>
      <div
        id={`tt-mobile-web-hamburger-${id}`}
        role="region"
        aria-label={label}
        aria-hidden={!open}
        inert={open ? undefined : true}
        className={SECTION_PANEL}
        style={{ maxHeight: open ? "64rem" : 0 }}
      >
        <div className="flex flex-col gap-0.5 pb-1 pl-3">{children}</div>
      </div>
    </div>
  )
}

function ProLockBadge() {
  return (
    <span className="shrink-0 text-[10px] font-medium tracking-wide text-[color:var(--tt-warning)]">
      PRO
    </span>
  )
}

type MobileWebHamburgerMenuProps = {
  header?: ReactNode
  navSections: MobileWebNavSectionModel[]
  openSection: string | null
  onToggleSection: (section: string) => void
  onNavigate: () => void
  isActive: (path: string) => boolean
  isGroupActive: (paths: string[]) => boolean
  isAdmin: boolean
  onSignOut: () => void
}

/**
 * Phone-web hamburger (mobile shell viewport). Sections mirror `desktopAppNavConfig`.
 */
export default function MobileWebHamburgerMenu({
  header,
  navSections,
  openSection,
  onToggleSection,
  onNavigate,
  isActive,
  isGroupActive,
  isAdmin,
  onSignOut,
}: MobileWebHamburgerMenuProps) {
  const createActive = openSection === MOBILE_WEB_HAMBURGER_CREATE_SECTION_ID
  const supportActive = openSection === MOBILE_WEB_HAMBURGER_SUPPORT_SECTION_ID
  const createChildActive = CREATE_ENTRIES.some((entry) => isActive(entry.href))
  const supportChildActive = isGroupActive([
    "/help",
    "/support",
    "/feedback",
    "/report-bug",
    "/leave-review",
    "/whats-new",
    "/privacy",
    "/terms",
    "/feature-requests",
  ])
  const settingsActive =
    isActive("/settings") || isGroupActive(["/settings"])

  return (
    <nav aria-label="App" className="flex w-full flex-col gap-0.5 pb-1">
      {header}

      <AccordionSection
        id={MOBILE_WEB_HAMBURGER_CREATE_SECTION_ID}
        label="Create"
        icon={CirclePlus}
        open={createActive}
        childActive={createChildActive}
        onToggle={onToggleSection}
      >
        {CREATE_ENTRIES.map((entry) => (
          <IntentPrefetchLink
            key={entry.href}
            href={entry.href}
            className={rowClass(isActive(entry.href))}
            onClick={onNavigate}
          >
            {entry.label}
          </IntentPrefetchLink>
        ))}
      </AccordionSection>

      {navSections.map((section) => (
        <AccordionSection
          key={section.id}
          id={section.id as MobileWebHamburgerSection}
          label={section.label}
          icon={section.icon}
          open={openSection === section.id}
          childActive={section.childActive}
          onToggle={onToggleSection}
        >
          {section.items.map((item) => (
            <IntentPrefetchLink
              key={item.id}
              href={item.href}
              {...(() => {
                const tourTarget = desktopNavTourTargetForItem(item.id)
                return tourTarget
                  ? {
                      "data-tt-tour-target": tourTarget,
                      "data-tt-tour-prefer": "compact",
                    }
                  : {}
              })()}
              className={rowClass(item.active)}
              onClick={onNavigate}
            >
              <item.icon className={ICON} aria-hidden />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.proOnly ? <ProLockBadge /> : null}
            </IntentPrefetchLink>
          ))}
        </AccordionSection>
      ))}

      <div className={DIVIDER} role="presentation" />

      <IntentPrefetchLink
        href="/"
        className={rowClass(isActive("/"))}
        onClick={onNavigate}
      >
        <Home className={ICON} aria-hidden />
        TradeTraxs Homepage
      </IntentPrefetchLink>

      <AccordionSection
        id={MOBILE_WEB_HAMBURGER_SUPPORT_SECTION_ID}
        label="Support"
        icon={CircleHelp}
        open={supportActive}
        childActive={supportChildActive}
        onToggle={onToggleSection}
      >
        <IntentPrefetchLink
          href="/help"
          className={rowClass(isActive("/help"))}
          onClick={onNavigate}
        >
          Help Center
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/leave-review"
          className={rowClass(isActive("/leave-review"))}
          onClick={onNavigate}
        >
          Leave a Review
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/report-bug"
          className={rowClass(isActive("/report-bug"))}
          onClick={onNavigate}
        >
          Report Bug
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/feature-requests"
          className={rowClass(isActive("/feature-requests"))}
          onClick={onNavigate}
        >
          Feature Requests
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/privacy"
          className={rowClass(isActive("/privacy"))}
          onClick={onNavigate}
        >
          Privacy Policy
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/terms"
          className={rowClass(isActive("/terms"))}
          onClick={onNavigate}
        >
          Terms of Service
        </IntentPrefetchLink>
      </AccordionSection>

      {isAdmin ? (
        <IntentPrefetchLink
          href="/admin"
          className={rowClass(isGroupActive(["/admin"]))}
          onClick={onNavigate}
        >
          <Shield className={ICON} aria-hidden />
          Admin
        </IntentPrefetchLink>
      ) : null}

      <div className={DIVIDER} role="presentation" />

      <IntentPrefetchLink
        href="/settings"
        className={rowClass(settingsActive)}
        data-tt-tour-target="desktopNavSettings"
        data-tt-tour-prefer="compact"
        onClick={onNavigate}
      >
        <Settings className={ICON} aria-hidden />
        Settings
      </IntentPrefetchLink>

      <button
        type="button"
        className={`${ROW} text-[color:var(--tt-negative)] hover:opacity-90`}
        onClick={onSignOut}
      >
        <LogOut className={ICON} aria-hidden />
        Sign Out
      </button>
    </nav>
  )
}

export function MobileWebHamburgerHeader({
  showReturnToApp,
  onReturnToApp,
  gettingStarted,
}: {
  showReturnToApp: boolean
  onReturnToApp: (e: ReactMouseEvent<HTMLButtonElement>) => void
  gettingStarted?: ReactNode
}) {
  return (
    <>
      {showReturnToApp ? (
        <button
          type="button"
          onClick={onReturnToApp}
          className={`mb-1 w-fit self-start whitespace-nowrap rounded-lg px-3 py-2 font-medium ${NAV_CTA_PRIMARY}`}
        >
          Return to App
        </button>
      ) : null}
      {gettingStarted}
    </>
  )
}