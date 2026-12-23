"use client"

import "../utilityDesktopTheme.css"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { SkeletonSettingsPage } from "../components/ui/skeletons"

import AffiliateApplyModal from "../components/AffiliateApplyModal"
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  CONTEXTUAL_TOUR_SETTINGS_TAB_EVENT,
  type ContextualTourSettingsTabId,
} from "@/lib/contextualTour/settingsTourTab"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabaseClient"
import type { TableUpdate } from "@/lib/supabaseTypes"
import { uploadAvatarFile } from "@/lib/avatarUpload"
import ImageCropModal from "@/app/components/ImageCropModal"
import {
  SettingsAccountDeleteExplainer,
  SettingsAccountDeleteFinalConfirm,
} from "@/app/components/settings/SettingsAccountDeletionDialogs"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { useProGate } from "@/lib/useProGate"
import { clientCheckoutBlockReason, billingProviderLabel } from "@/lib/billingEntitlement"
import { getTraxProSubscriptionDisplay } from "@/lib/traxProBillingPlans"
import { profileHasUsedCheckoutTrial } from "@/lib/checkoutTrial"
import { useTraxProPurchaseCopy } from "@/lib/traxProPriceCatalogClient"
import {
  TRAXPRO_DEFAULT_BILLING_INTERVAL,
  type TraxProBillingIntervalId,
} from "@/lib/traxProBillingPlans"
import { clearSignupFlow, setCheckoutBillingInterval } from "@/lib/signupFlow"
import { startTraxProCheckout as startTraxProCheckoutSession } from "@/lib/startTraxProCheckout"
import {
  canChangeProfileUsername,
  isProfilesUsernameConflict,
  MAX_PROFILE_USERNAME_CHANGES,
  normalizeProfileUsername,
  profileUsernamesEqual,
  usernameChangesRemaining,
  validateProfileUsernameNotEmpty,
} from "@/lib/profileUsername"
import { constrainProfileBio } from "@/lib/profileBio"
import { mirrorAccountSettingsUsernameChangeCount } from "@/lib/profileSplitMirrorWrites"

import type { AffiliateApplicationRow } from "@/lib/affiliateApplication"
import {
  ensureAffiliateConnectLoaded,
  patchAffiliateApplicationCache,
} from "@/lib/affiliateDataRepository"
import { syncAffiliateConnectStatus } from "@/lib/affiliateConnectSyncClient"
import { type AffiliateConnectRow } from "@/lib/affiliateStripeConnect"
import { createUserRoom } from "@/lib/createUserRoom"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { feedbackPresets, persistentError } from "@/lib/feedbackPresets"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import {
  toUserFacingErrorMessage,
  USER_FACING_ERROR_MESSAGES,
} from "@/lib/userFacingError"
import {
  getLocalTodayDateInputValue,
  isStartedTradingDateInFuture,
} from "@/lib/tradeDateValidation"
import SettingsBrokerIntegrationsWorkspace from "@/app/components/settings/SettingsBrokerIntegrationsWorkspace"
import SettingsTradingAccountsWorkspace from "@/app/components/settings/SettingsTradingAccountsWorkspace"
import NotificationPreferencesSettingsSection from "@/app/components/NotificationPreferencesSettingsSection"
import SettingsTradingRulesWorkspace from "@/app/components/settings/SettingsTradingRulesWorkspace"
import SettingsMembershipWorkspace from "@/app/components/settings/SettingsMembershipWorkspace"
import SettingsAffiliateWorkspace from "@/app/components/settings/SettingsAffiliateWorkspace"
import SettingsSupportWorkspace from "@/app/components/settings/SettingsSupportWorkspace"
import SettingsLegalWorkspace from "@/app/components/settings/SettingsLegalWorkspace"
import { buildAffiliateReferralLink } from "@/lib/settings/affiliateSettingsPresentation"
import TradingRulesUnsavedChangesDialog from "@/app/components/settings/TradingRulesUnsavedChangesDialog"
import type { TradingRulesDraftApi } from "@/app/components/settings/tradingRulesDraft"
import CreatePasswordModal from "@/app/components/CreatePasswordModal"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { disableDemoMode, isDemoModeActive } from "@/lib/demo/demoMode"
import { isUserAdmin } from "@/lib/adminUsers"
import { createSettingsProfileSaveGuard } from "@/lib/settings/settingsProfileSaveGuard"
import {
  reconcileSettingsProfileMutation,
  reconcileSubscriptionEntitlementMutation,
} from "@/lib/settings/settingsMutationReconciliation"
import { ensureAffiliateApplicationLoaded } from "@/lib/affiliateDataRepository"
import UserReviewModal from "../components/beta/UserReviewModal"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import {
  buildSettingsFormSeed,
  fetchSettingsProfileRow,
  mergeSettingsProfileSources,
  persistSettingsProfileEverywhere,
  settingsSaveToSharedSlice,
  sharedSliceToSettingsRow,
  sliceDateInput,
} from "@/lib/settingsProfileSync"
import {
  DesktopWebViewport,
  MobileWebViewport,
} from "@/app/components/mobile/MobileWebViewport"
import MobileWebSettingsHome from "@/app/components/mobile/settings/MobileWebSettingsHome"
import { useContextualTourOptional } from "@/lib/contextualTour/ContextualTourProvider"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import SettingsPrivacySection from "@/app/components/settings/SettingsPrivacySection"
import SettingsProfileEditor from "@/app/components/settings/SettingsProfileEditor"
import SettingsAccountSecurity from "@/app/components/settings/SettingsAccountSecurity"
import SettingsAppearancePanel from "@/app/components/settings/SettingsAppearancePanel"
import {
  SETTINGS_V2_CARD,
  SETTINGS_V2_EMBED,
} from "@/app/components/settings/settingsV2Chrome"
import VaultHome from "../components/vault/VaultHome"
import StoryArchiveHome from "../components/story/StoryArchiveHome"
import { readSettingsProfileCache } from "@/lib/settingsProfileCache"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useAutoResizeTextarea } from "@/lib/useAutoResizeTextarea"
import { isGoogleAuthUser, resolveGooglePasswordUiMode } from "@/lib/authPasswordManagement"
import {
  applyHasEmailPasswordToCaches,
  readProfileHasEmailPassword,
} from "@/lib/emailPasswordProfile"
import {
  SETTINGS_COPY_TRADING_SECTION_ID,
  SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID,
  resolveSettingsFromHash,
  type SettingsHashFocus,
  type SettingsTabId,
} from "@/lib/settings/settingsHash"
import {
  SETTINGS_V2_NAV_SECTIONS,
  settingsMainPanelWidthClass,
  settingsSectionTitleForTab,
} from "@/lib/settings/settingsNavConfig"
import SettingsV2DesktopNav from "@/app/components/settings/SettingsV2DesktopNav"
import "@/app/components/settings/settingsV2Canvas.css"
import {
  MOBILE_WEB_SETTINGS_SECTION_BACK_EVENT,
  setSettingsShellTitleFromTab,
} from "@/lib/settings/settingsShellTitle"

type TabId = SettingsTabId

function applySettingsFormSeed(
  seed: ReturnType<typeof buildSettingsFormSeed>,
  setters: {
    setName: (v: string) => void
    setUsername: (v: string) => void
    setBio: (v: string) => void
    setIsPrivate: (v: boolean) => void
    setAvatarPreview: (v: string | null) => void
    setTradingStyle: (v: string) => void
    setTraderType: (v: string) => void
    setPrimaryMarket: (v: string) => void
    setTradingModel: (v: string) => void
    setStartedTrading: (v: string) => void
  }
) {
  if (!seed) return
  setters.setName(seed.name)
  setters.setUsername(seed.username)
  setters.setBio(constrainProfileBio(seed.bio))
  setters.setIsPrivate(seed.isPrivate)
  setters.setAvatarPreview(seed.avatarPreview)
  setters.setTradingStyle(seed.tradingStyle)
  setters.setTraderType(seed.traderType)
  setters.setPrimaryMarket(seed.primaryMarket)
  setters.setTradingModel(seed.tradingModel)
  setters.setStartedTrading(seed.startedTrading)
}

function isStripePortalReturn(): boolean {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).get("portal") === "return"
}

function clearStripePortalReturnParam() {
  if (typeof window === "undefined") return
  const params = new URLSearchParams(window.location.search)
  if (!params.has("portal")) return
  params.delete("portal")
  const qs = params.toString()
  const hash = window.location.hash || "#subscription"
  window.history.replaceState(
    {},
    "",
    `${window.location.pathname}${qs ? `?${qs}` : ""}${hash}`
  )
}

export default function SettingsPage() {
  const router = useRouter()
  useScrollPageTopOnMount()
  const [activeTab, setActiveTab] = useState<TabId>("account")
  const [settingsHashFocus, setSettingsHashFocus] =
    useState<SettingsHashFocus>(null)
  const [mobileSectionOpen, setMobileSectionOpen] = useState(() =>
    typeof window !== "undefined" &&
    resolveSettingsFromHash(window.location.hash).tab != null
  )
  const skipScrollOnInitialTab = useRef(true)
  const tour = useContextualTourOptional()
  const isNativeIos = useIsNativeIos()
  const [tradingRulesDraft, setTradingRulesDraft] =
    useState<TradingRulesDraftApi | null>(null)
  const [tradingRulesUnsavedOpen, setTradingRulesUnsavedOpen] = useState(false)
  const [tradingRulesExitSaving, setTradingRulesExitSaving] = useState(false)
  const pendingTradingRulesNavRef = useRef<(() => void) | null>(null)
  const activeTabRef = useRef(activeTab)
  const tradingRulesDirtyRef = useRef(false)

  activeTabRef.current = activeTab
  tradingRulesDirtyRef.current = Boolean(
    tradingRulesDraft?.hasUnsavedChanges
  )

  const applySelectSettingsPanel = useCallback((id: TabId) => {
    setActiveTab(id)
    setSettingsHashFocus(null)
    setMobileSectionOpen(true)
    if (typeof window === "undefined") return
    const nextHash = `#${id}`
    if (window.location.hash === nextHash) return
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}${nextHash}`
    )
  }, [])

  const applyCloseMobileSettingsSection = useCallback(() => {
    setMobileSectionOpen(false)
    if (typeof window === "undefined") return
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`
    )
  }, [])

  const runAfterTradingRulesGuard = useCallback((action: () => void) => {
    if (
      activeTabRef.current !== "trading-analytics" ||
      !tradingRulesDirtyRef.current
    ) {
      action()
      return
    }
    pendingTradingRulesNavRef.current = action
    setTradingRulesUnsavedOpen(true)
  }, [])

  useEffect(() => {
    function onTourTab(event: Event) {
      const tab = (event as CustomEvent<{ tab: ContextualTourSettingsTabId }>)
        .detail?.tab
      if (tab === "appearance" || tab === "broker-integrations") {
        runAfterTradingRulesGuard(() => {
          applySelectSettingsPanel(tab)
        })
      }
    }
    window.addEventListener(CONTEXTUAL_TOUR_SETTINGS_TAB_EVENT, onTourTab)
    return () =>
      window.removeEventListener(CONTEXTUAL_TOUR_SETTINGS_TAB_EVENT, onTourTab)
  }, [applySelectSettingsPanel, runAfterTradingRulesGuard])
  const [isAdmin, setIsAdmin] = useState(false)
  const [reviewModalOpen, setReviewModalOpen] = useState(false)

  const { user, profile: sharedProfile, loading: profileLoading, setProfile: setSharedProfile } =
    useUserProfile()
  const planGate = useProGate(sharedProfile)
  const purchase = useTraxProPurchaseCopy(!profileHasUsedCheckoutTrial(sharedProfile))
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const savingProfileRef = useRef(false)
  const profileSaveGuardRef = useRef(createSettingsProfileSaveGuard())
  const formSeededRef = useRef(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [showCreatePasswordModal, setShowCreatePasswordModal] = useState(false)
  const [showDeleteExplainer, setShowDeleteExplainer] = useState(false)
  const [showDeleteFinalConfirm, setShowDeleteFinalConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [exportingData, setExportingData] = useState(false)

  function cancelDeleteAccountFlow() {
    setShowDeleteExplainer(false)
    setShowDeleteFinalConfirm(false)
  }
  const [manageLoading, setManageLoading] = useState(false)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [upgradeBillingInterval, setUpgradeBillingInterval] =
    useState<TraxProBillingIntervalId>(TRAXPRO_DEFAULT_BILLING_INTERVAL)
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const { runUpload } = useUploadProgress()
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showAffiliateModal, setShowAffiliateModal] = useState(false)
  const [creatingRoom, setCreatingRoom] = useState(false)
  const [latestApp, setLatestApp] = useState<AffiliateApplicationRow | null>(null)
  const [affiliateConnectRow, setAffiliateConnectRow] = useState<AffiliateConnectRow | null>(null)

  const [name, setName] = useState("")
  const [username, setUsername] = useState("")
  const [bio, setBio] = useState("")
  const bioTextareaRef = useAutoResizeTextarea(bio, { minLines: 3, maxLines: 3 })
  const [isPrivate, setIsPrivate] = useState(false)

  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const avatarCrop = useImageCropUpload({
    preset: "avatar",
    onCropped: (cropped) => {
      setAvatarFile(cropped)
      setAvatarPreview(URL.createObjectURL(cropped))
    },
    onValidationError: (message) => showPopup({ type: "error", message }),
  })
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)

  const [tradingStyle, setTradingStyle] = useState("")
  const [traderType, setTraderType] = useState("")
  const [primaryMarket, setPrimaryMarket] = useState("")
  const [startedTrading, setStartedTrading] = useState("")
  const [tradingModel, setTradingModel] = useState("")

  const invalidStartedTradingDate = isStartedTradingDateInFuture(startedTrading)
  const localTodayDate = getLocalTodayDateInputValue()
  const isGoogleUser = isGoogleAuthUser(user)
  const profileHasEmailPassword =
    readProfileHasEmailPassword(sharedProfile) ||
    readProfileHasEmailPassword(profile)
  const googlePasswordUiMode = resolveGooglePasswordUiMode(profileHasEmailPassword)
  const isGoogleCreateFlow = isGoogleUser && googlePasswordUiMode === "create"
  const isGoogleUpdateFlow = isGoogleUser && googlePasswordUiMode === "update"

  function handleStartedTradingChange(next: string) {
    if (isStartedTradingDateInFuture(next)) {
      showPopup(feedbackPresets.invalidStartedTradingDate())
    }
    setStartedTrading(next)
  }

  const formSetters = {
    setName,
    setUsername,
    setBio,
    setIsPrivate,
    setAvatarPreview,
    setTradingStyle,
    setTraderType,
    setPrimaryMarket,
    setTradingModel,
    setStartedTrading,
  }

  function syncPrivateFromProfileRow(row: Record<string, unknown> | null | undefined) {
    if (!row || typeof row.is_private !== "boolean") return
    setIsPrivate(row.is_private)
  }

  function hydrateProfileRow(row: Record<string, unknown> | null | undefined) {
    if (!row) return
    applySettingsFormSeed(buildSettingsFormSeed(row), formSetters)
    setProfile(row)
    syncPrivateFromProfileRow(row)
  }

  useLayoutEffect(() => {
    if (!user?.id || formSeededRef.current) return
    if (isStripePortalReturn()) return
    const cached = readSettingsProfileCache(user.id)
    const merged = mergeSettingsProfileSources(cached, sharedProfile)
    const seedRow =
      merged ??
      (sharedProfile ? sharedSliceToSettingsRow(sharedProfile) : null)
    if (seedRow) {
      hydrateProfileRow(seedRow)
      formSeededRef.current = true
    }
  }, [user?.id, sharedProfile])

  useEffect(() => {
    if (profileLoading) return
    if (!user?.id) {
      router.push("/login")
      return
    }

    let cancelled = false

    void (async () => {
      const portalReturn = isStripePortalReturn()
      if (portalReturn) {
        setActiveTab("subscription")
      }

      if (!portalReturn) {
        const cached = readSettingsProfileCache(user.id)
        if (cached) {
          if (!formSeededRef.current) {
            hydrateProfileRow(cached)
            formSeededRef.current = true
          } else {
            setProfile(cached)
            syncPrivateFromProfileRow(cached)
          }
          setSharedProfile((prev) => settingsSaveToSharedSlice(cached, prev))
          return
        }
      }

      const data = await fetchSettingsProfileRow(supabase, user.id, {
        force: portalReturn,
      })
      if (cancelled || !data) return

      if (!formSeededRef.current) {
        hydrateProfileRow(data)
        formSeededRef.current = true
      } else {
        setProfile(data)
        syncPrivateFromProfileRow(data)
      }
      setSharedProfile((prev) => settingsSaveToSharedSlice(data, prev))
      if (portalReturn) {
        persistSettingsProfileEverywhere(user.id, data)
        reconcileSubscriptionEntitlementMutation(user.id)
        clearStripePortalReturnParam()
      }
    })()

    return () => {
      cancelled = true
    }
  }, [user?.id, profileLoading, router, setSharedProfile])

  useEffect(() => {
    if (activeTab !== "affiliate" || profileLoading || !user?.id) return

    void Promise.all([
      refreshAffiliateState(user.id),
      refreshAffiliateConnect(user.id),
    ]).catch((e) => {
      console.error("Affiliate state refresh failed:", e)
    })
  }, [activeTab, user?.id, profileLoading])

  useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams(window.location.search)
    if (params.get("checkout") !== "success") return
    if (!user?.id) return
    void (async () => {
      await fetchProfile(user.id, { force: true })
      reconcileSubscriptionEntitlementMutation(user.id)
    })()
  }, [user?.id])

  useEffect(() => {
    if (typeof window === "undefined") return

    function applyTabFromHash() {
      const { tab, focus } = resolveSettingsFromHash(window.location.hash)
      setActiveTab(tab ?? "account")
      setSettingsHashFocus(focus)
      setMobileSectionOpen(tab != null)
    }

    function guardOrApplyFromHash() {
      const { tab: nextTab } = resolveSettingsFromHash(window.location.hash)
      const leavingTradingRules =
        activeTabRef.current === "trading-analytics" &&
        tradingRulesDirtyRef.current &&
        nextTab !== "trading-analytics"

      if (leavingTradingRules) {
        const path = `${window.location.pathname}${window.location.search}`
        window.history.replaceState(null, "", `${path}#trading-analytics`)
        pendingTradingRulesNavRef.current = () => {
          if (nextTab == null) {
            applyCloseMobileSettingsSection()
          } else {
            applySelectSettingsPanel(nextTab)
          }
        }
        setTradingRulesUnsavedOpen(true)
        return
      }
      applyTabFromHash()
    }

    applyTabFromHash()
    const onHashChange = () => guardOrApplyFromHash()
    const onPopState = () => guardOrApplyFromHash()
    window.addEventListener("hashchange", onHashChange)
    window.addEventListener("popstate", onPopState)
    return () => {
      window.removeEventListener("hashchange", onHashChange)
      window.removeEventListener("popstate", onPopState)
    }
  }, [applyCloseMobileSettingsSection, applySelectSettingsPanel])

  useLayoutEffect(() => {
    if (isNativeIos) {
      setSettingsShellTitleFromTab(activeTab)
    } else {
      setSettingsShellTitleFromTab(mobileSectionOpen ? activeTab : null)
    }
    return () => setSettingsShellTitleFromTab(null)
  }, [activeTab, isNativeIos, mobileSectionOpen])

  useEffect(() => {
    if (skipScrollOnInitialTab.current) {
      skipScrollOnInitialTab.current = false
      return
    }
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== "trading-accounts" || settingsHashFocus !== "copy-trading") {
      return
    }
    const target = document.getElementById(SETTINGS_COPY_TRADING_SECTION_ID)
    if (!target) return
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "start" })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTab, settingsHashFocus])

  useEffect(() => {
    if (
      activeTab !== "trading-analytics" ||
      settingsHashFocus !== "trading-rules-rule-application"
    ) {
      return
    }
    const target = document.getElementById(
      SETTINGS_TRADING_RULES_RULE_APPLICATION_SECTION_ID
    )
    if (!target) return
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "start" })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTab, settingsHashFocus])

  useEffect(() => {
    if (!user?.id) {
      setIsAdmin(false)
      return
    }
    let cancelled = false
    void isUserAdmin(user.id).then((admin) => {
      if (!cancelled) setIsAdmin(admin)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id, user?.email])

  function selectSettingsPanel(id: TabId) {
    if (id === activeTab) return
    runAfterTradingRulesGuard(() => applySelectSettingsPanel(id))
  }

  function closeMobileSettingsSection() {
    runAfterTradingRulesGuard(() => applyCloseMobileSettingsSection())
  }

  useEffect(() => {
    if (isNativeIos) return
    const onSectionBack = () => {
      if (!mobileSectionOpen) return
      closeMobileSettingsSection()
    }
    window.addEventListener(MOBILE_WEB_SETTINGS_SECTION_BACK_EVENT, onSectionBack)
    return () => {
      window.removeEventListener(MOBILE_WEB_SETTINGS_SECTION_BACK_EVENT, onSectionBack)
    }
  }, [isNativeIos, mobileSectionOpen])

  function clearTradingRulesUnsavedDialog() {
    pendingTradingRulesNavRef.current = null
    setTradingRulesUnsavedOpen(false)
    setTradingRulesExitSaving(false)
  }

  async function saveTradingRulesAndContinue() {
    if (!tradingRulesDraft?.hasUnsavedChanges) {
      const next = pendingTradingRulesNavRef.current
      clearTradingRulesUnsavedDialog()
      next?.()
      return
    }
    setTradingRulesExitSaving(true)
    const ok = await tradingRulesDraft.saveAll()
    setTradingRulesExitSaving(false)
    if (!ok) return
    const next = pendingTradingRulesNavRef.current
    clearTradingRulesUnsavedDialog()
    next?.()
  }

  async function handleSignOut() {
    disableDemoMode()
    clearSignupFlow()
    try {
      const { unregisterNativeIosPush, setNativeIosBadgeCount } = await import(
        "@/lib/nativeIosPush"
      )
      await unregisterNativeIosPush({ allDevices: false })
      await setNativeIosBadgeCount(0)
    } catch {
      /* ignore — web / plugin unavailable */
    }
    try {
      await supabase.auth.signOut()
    } catch (err) {
      console.error("Sign out failed:", err)
    }
    router.replace("/")
  }

  async function fetchProfile(userId: string, options?: { force?: boolean }) {
    const data = await fetchSettingsProfileRow(supabase, userId, options)

    if (data) {
      hydrateProfileRow(data)
    }

    return data
  }

  async function refreshAffiliateState(userId: string) {
    const latest = await ensureAffiliateApplicationLoaded(supabase, userId)
    setLatestApp(latest)
  }

  async function refreshAffiliateConnect(userId: string) {
    let row = await ensureAffiliateConnectLoaded(supabase, userId)

    if (row?.stripe_connected_account_id) {
      const sync = await syncAffiliateConnectStatus(userId)
      if (sync.affiliate) {
        row = sync.affiliate
      } else if (!sync.ok && sync.error && process.env.NODE_ENV === "development") {
        console.warn("[settings] affiliate connect sync:", sync.error)
      }
    }

    setAffiliateConnectRow(row)
  }

  async function getAccessToken(): Promise<string | null> {
    const { data: sessionData } = await supabase.auth.getSession()
    return sessionData.session?.access_token ?? null
  }

  async function saveProfileTab() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (!user || savingProfileRef.current || savingProfile) return

    if (invalidStartedTradingDate) {
      showPopup(feedbackPresets.invalidStartedTradingDate())
      return
    }

    savingProfileRef.current = true
    setSavingProfile(true)
    const saveGen = profileSaveGuardRef.current.begin()

    try {

    let avatarUrl = avatarPreview
    if (avatarFile && user) {
      try {
        await runUpload({
          title: "Uploading Profile Picture",
          execute: async (report) => {
            const uploaded = await uploadAvatarFile(user.id, avatarFile, {
              onProgress: report,
            })
            if (!uploaded) {
              throw new Error("Could not upload profile picture.")
            }
            avatarUrl = uploaded
          },
        })
      } catch {
        return
      }
    }

    const cleanUsername = normalizeProfileUsername(username)
    const emptyUsernameError = validateProfileUsernameNotEmpty(cleanUsername)
    if (emptyUsernameError) {
      showPopup({ type: "error", message: emptyUsernameError })
      return
    }

    const currentUsername = normalizeProfileUsername(
      String(profile?.username ?? "")
    )
    const usernameChanged = !profileUsernamesEqual(
      currentUsername,
      cleanUsername
    )
    const changeCount = Number(profile?.username_change_count ?? 0)

    if (usernameChanged && !canChangeProfileUsername(changeCount)) {
      showPopup({
        type: "error",
        message: "Maximum username changes reached.",
      })
      return
    }

    if (usernameChanged) {
      const { data: existingUser, error: usernameLookupErr } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", cleanUsername)
        .neq("id", user.id)
        .maybeSingle()

      if (usernameLookupErr) {
        showPopup({
          type: "error",
          message: handleSupabaseError(usernameLookupErr),
        })
        return
      }

      if (existingUser) {
        showPopup({ type: "error", message: "Username already in use" })
        return
      }
    }

    const resolvedIsPrivate =
      typeof profile?.is_private === "boolean" ? profile.is_private : isPrivate

    const updatePayload = {
      name: name.trim() || null,
      is_private: resolvedIsPrivate,
      bio: constrainProfileBio(bio),
      avatar_url: avatarUrl,
      trading_style: tradingStyle,
      trader_type: traderType.trim() || null,
      primary_market: primaryMarket.trim() || null,
      trading_model: tradingModel || tradingStyle || null,
      started_trading: startedTrading.trim() || null,
      ...(usernameChanged
        ? {
            username: cleanUsername,
            username_change_count: changeCount + 1,
          }
        : cleanUsername !== String(profile?.username ?? "")
          ? { username: cleanUsername }
          : {}),
    } satisfies TableUpdate<"profiles">

    const nextProfile: Record<string, unknown> = {
      ...(profile ?? {}),
      name: name.trim() || null,
      is_private: resolvedIsPrivate,
      username: cleanUsername,
      username_change_count: usernameChanged ? changeCount + 1 : changeCount,
      bio: constrainProfileBio(bio),
      avatar_url: avatarUrl,
      trading_style: tradingStyle,
      trader_type: traderType.trim() || null,
      primary_market: primaryMarket.trim() || null,
      trading_model: tradingModel || tradingStyle || null,
      started_trading: startedTrading.trim() || null,
    }
    const previousProfile = profile
    const previousShared = sharedProfile
    const previousAvatar = String(previousProfile?.avatar_url ?? "")
    const avatarChanged =
      Boolean(avatarFile) || String(avatarUrl ?? "") !== previousAvatar
    const identitySurfaceChanged =
      (name.trim() || null) !== (previousProfile?.name ?? null) ||
      constrainProfileBio(bio) !== constrainProfileBio(String(previousProfile?.bio ?? ""))
    setUsername(cleanUsername)
    setProfile(nextProfile)
    persistSettingsProfileEverywhere(user.id, nextProfile)
    setSharedProfile((prev) => settingsSaveToSharedSlice(nextProfile, prev))

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id)

    if (error) {
      if (previousProfile) {
        setProfile(previousProfile)
        persistSettingsProfileEverywhere(user.id, previousProfile)
      }
      setSharedProfile(previousShared)
      setUsername(String(previousProfile?.username ?? username))
      if (error.code === "23505" && isProfilesUsernameConflict(error)) {
        showPopup({ type: "error", message: "Username already in use" })
      } else {
        showPopup({ type: "error", message: handleSupabaseError(error) })
      }
      return
    }

    const nextChangeCount = usernameChanged ? changeCount + 1 : changeCount

    if (usernameChanged) {
      const { error: mirrorErr } = await mirrorAccountSettingsUsernameChangeCount(
        supabase,
        user.id,
        nextChangeCount
      )
      if (mirrorErr) {
        console.error("mirror account_settings.username_change_count:", mirrorErr)
      }
    }

    if (!profileSaveGuardRef.current.isCurrent(saveGen)) return

    setAvatarFile(null)
    showPopup(feedbackPresets.profileSaveSuccess())
    reconcileSettingsProfileMutation({
      userId: user.id,
      usernameChanged,
      avatarChanged,
      identitySurfaceChanged,
      sessionProfilePatch: {
        username: cleanUsername,
        avatar_url: avatarUrl,
        bio: constrainProfileBio(bio),
        is_private: resolvedIsPrivate,
        name: name.trim() || null,
      },
    })
    } finally {
      savingProfileRef.current = false
      setSavingProfile(false)
    }
  }

  async function updatePassword() {
    if (!user) return

    const trimmedNew = newPassword.trim()
    const trimmedConfirm = confirmPassword.trim()

    if (!trimmedNew) {
      showPopup({ type: "error", message: "Please enter a new password." })
      return
    }
    if (!trimmedConfirm) {
      showPopup({ type: "error", message: "Please confirm your new password." })
      return
    }
    if (newPassword.length < 6) {
      showPopup({
        type: "error",
        message: "Password must be at least 6 characters long.",
      })
      return
    }
    if (newPassword !== confirmPassword) {
      showPopup({ type: "error", message: "Passwords do not match." })
      return
    }

    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })
    setSavingPassword(false)

    if (error) {
      showPopup({
        type: "error",
        message: handleSupabaseError(error),
      })
      return
    }

    setNewPassword("")
    setConfirmPassword("")
    showPopup({ type: "success", message: "Password updated successfully" })
  }

  async function handleDeleteAccount() {
    if (deleting) return
    if (!showDeleteFinalConfirm) return
    setDeleting(true)

    try {
      const session = await supabase.auth.getSession()

      const res = await fetch("/api/delete-account", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.data.session?.access_token}`,
        },
      })

      if (!res.ok) {
        let message = "Failed to delete account."
        try {
          const body = (await res.json()) as { error?: string }
          if (body.error?.trim()) message = body.error.trim()
        } catch {
          /* keep default */
        }
        showPopup(persistentError("Delete Failed", message))
        return
      }

      cancelDeleteAccountFlow()
      try {
        const { unregisterNativeIosPush, setNativeIosBadgeCount } = await import(
          "@/lib/nativeIosPush"
        )
        await unregisterNativeIosPush({ allDevices: true })
        await setNativeIosBadgeCount(0)
      } catch {
        /* ignore */
      }
      await supabase.auth.signOut()
      window.location.href = "/"
    } catch (err) {
      console.error(err)
      showPopup(
        persistentError("Delete Failed", "Failed to delete account.")
      )
    } finally {
      setDeleting(false)
    }
  }

  async function handleExportData() {
    if (exportingData) return
    setExportingData(true)
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      const res = await fetch("/api/export-data", {
        method: "GET",
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
      })

      if (!res.ok) throw new Error("Failed")

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)

      const a = document.createElement("a")
      a.href = url
      a.download = "tradetrax_data.csv"
      a.click()

      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error(err)
      showPopup(
        persistentError("Export Failed", "Failed to export data.")
      )
    } finally {
      setExportingData(false)
    }
  }

  async function handleCreateRoom() {
    setCreatingRoom(true)

    try {
      if (!user?.id) throw new Error("Not logged in")

      const { data: existing } = await supabase
        .from("rooms")
        .select("id, slug")
        .eq("owner_user_id", user.id)
        .maybeSingle()

      if (existing) {
        showPopup({ type: "warning", message: "You already have a Trade Room" })
        return
      }

      const username =
        String(sharedProfile?.username ?? profile?.username ?? "").trim() || "user"
      const room = await createUserRoom(user.id, username)
      const slug =
        room && typeof room === "object" && "slug" in room
          ? String((room as { slug?: string }).slug ?? "").trim()
          : ""

      if (!slug) {
        showPopup({ type: "success", message: "Trade Room created!" })
        return
      }

      router.push(
        `/community?room=${encodeURIComponent(slug)}&setup=true`
      )
    } catch (err) {
      console.error(err)
      showPopup({ type: "error", message: "Failed to create room" })
    } finally {
      setCreatingRoom(false)
    }
  }

  async function startTraxProCheckout() {
    if (!user) return
    const block = clientCheckoutBlockReason({
      signedIn: true,
      status: planGate.entitlementStatus,
      traxProActive: planGate.snapshot?.traxProActive ?? null,
    })
    if (block) {
      showPopup({ type: "error", message: block })
      return
    }

    setCheckoutLoading(true)
    setCheckoutBillingInterval(upgradeBillingInterval)
    try {
      const url = await startTraxProCheckoutSession({
        billingInterval: upgradeBillingInterval,
      })
      window.location.href = url
    } catch (e) {
      console.error(e)
      const message = toUserFacingErrorMessage(e)
      if (
        message === USER_FACING_ERROR_MESSAGES.SESSION_EXPIRED ||
        (e instanceof Error && e.message === "Not authenticated")
      ) {
        router.push("/login?next=checkout")
        return
      }
      showPopup({ type: "error", message: "Something went wrong" })
    } finally {
      setCheckoutLoading(false)
    }
  }

  async function openStripeSubscriptionPortal() {
    if (!user) return

    setManageLoading(true)
    try {
      const token = await getAccessToken()
      if (!token) {
        showPopup({ type: "error", message: "Something went wrong" })
        router.push("/login")
        return
      }

      const res = await fetch("/api/create-portal-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        console.error("Settings portal failed:", { status: res.status, data })
        if (res.status === 401) {
          showPopup({ type: "error", message: "Something went wrong" })
          router.push("/login")
          return
        }
        showPopup({ type: "error", message: "Something went wrong" })
        return
      }

      if (data.url) {
        window.location.href = data.url as string
      } else {
        showPopup({ type: "error", message: "Something went wrong" })
      }
    } catch (e) {
      console.error(e)
      showPopup({ type: "error", message: "Something went wrong" })
    } finally {
      setManageLoading(false)
    }
  }

  const referralCode =
    profile?.referral_code != null && String(profile.referral_code).trim() !== ""
      ? String(profile.referral_code)
      : ""

  const referralOrigin =
    typeof window !== "undefined" ? window.location.origin : ""
  const referralLink = buildAffiliateReferralLink(referralOrigin, referralCode)

  const referralCount = Number(profile?.referral_count ?? 0)
  const usernameChangeCount = Number(profile?.username_change_count ?? 0)
  const remainingUsernameChanges = usernameChangesRemaining(usernameChangeCount)
  const atUsernameChangeLimit =
    usernameChangeCount >= MAX_PROFILE_USERNAME_CHANGES

  const isAffiliatePending = latestApp?.status === "pending"
  const affiliateApplicationLocked = Boolean(
    isAffiliatePending && latestApp?.has_edited
  )

  const isApprovedAffiliateMember = Boolean(
    affiliateConnectRow?.id && affiliateConnectRow.is_active !== false
  )

  const showAffiliateApplyCta = Boolean(
    user &&
      !isAffiliatePending &&
      !isApprovedAffiliateMember &&
      (!latestApp || latestApp.status === "rejected")
  )

  const showAffiliatePayoutSetup = isApprovedAffiliateMember

  async function copyReferralLink() {
    if (!referralLink) return
    try {
      await navigator.clipboard.writeText(referralLink)
      showPopup({ type: "success", message: "Copied!" })
    } catch (err) {
      console.error("Copy failed", err)
      showPopup({ type: "error", message: "Something went wrong" })
    }
  }

  async function copyReferralCode() {
    if (!referralCode) return
    try {
      await navigator.clipboard.writeText(referralCode)
      showPopup({ type: "success", message: "Copied!" })
    } catch (err) {
      console.error("Copy failed", err)
      showPopup({ type: "error", message: "Something went wrong" })
    }
  }

  async function afterAffiliateModalSubmit() {
    if (!user) return
    setShowAffiliateModal(false)
    const [, latest] = await Promise.all([
      fetchProfile(user.id, { force: true }),
      ensureAffiliateApplicationLoaded(supabase, user.id, { force: true }),
    ])
    setLatestApp(latest)
    patchAffiliateApplicationCache(user.id, latest)
    await refreshAffiliateConnect(user.id)
  }

  const cachedSettingsProfile = user?.id
    ? readSettingsProfileCache(user.id)
    : null
  const hasInstantProfile = Boolean(
    user?.id && (sharedProfile || cachedSettingsProfile || profile)
  )
  const showFullSkeleton = profileLoading && !hasInstantProfile

  if (showFullSkeleton) {
    return (
      <div
        className="tt-settings-v2-page min-h-screen p-4 md:p-6"
        data-tt-settings-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
      >
        <SkeletonSettingsPage />
      </div>
    )
  }

  const mainPanelWidthClass = settingsMainPanelWidthClass(activeTab)
  const recognizedPro = planGate.access === "pro"
  const planHeadline =
    planGate.access === "unknown" ? "Checking plan…" : recognizedPro ? "Pro" : "Free"
  const billingProvider = recognizedPro ? planGate.billingProvider : "unknown"
  const billingLabel = billingProviderLabel(billingProvider)
  const proPlanDisplay = recognizedPro
    ? getTraxProSubscriptionDisplay(
        (planGate.snapshot?.billingInterval ??
          profile?.billing_interval) as string | null | undefined
      )
    : null

  return (
    <>
      <TradingRulesUnsavedChangesDialog
        open={tradingRulesUnsavedOpen}
        saving={tradingRulesExitSaving}
        onKeepEditing={clearTradingRulesUnsavedDialog}
        onDiscard={() => {
          tradingRulesDraft?.discardChanges()
          const next = pendingTradingRulesNavRef.current
          clearTradingRulesUnsavedDialog()
          next?.()
        }}
        onSaveAndExit={() => void saveTradingRulesAndContinue()}
      />

      <div
        className={`tt-settings-v2-page min-h-screen${
          isNativeIos ? " p-4 lg:p-6" : " max-lg:p-0"
        }`}
        data-tt-settings-v2
        data-tt-presentation-root=""
        data-tt-presentation-migrated=""
      >
        <div className="tt-settings-v2-workspace">
          <div className="tt-settings-v2-layout">
            <DesktopWebViewport>
              <div className="tt-settings-v2-nav-column">
                <SettingsV2DesktopNav
                  activeTab={activeTab}
                  isAdmin={isAdmin}
                  planLabel={planHeadline}
                  onSelectPanel={selectSettingsPanel}
                  onReview={() => setReviewModalOpen(true)}
                  onSignOut={() => void handleSignOut()}
                />
              </div>
            </DesktopWebViewport>

          <MobileWebViewport>
            {!mobileSectionOpen ? (
              <MobileWebSettingsHome
                sections={SETTINGS_V2_NAV_SECTIONS}
                isAdmin={isAdmin}
                isDemo={isExploreWriteBlocked()}
                onSelectPanel={(id) => selectSettingsPanel(id as TabId)}
                onReview={() => setReviewModalOpen(true)}
                onWalkthrough={tour ? () => tour.beginReplay() : undefined}
                onCreateAccount={() => requestDemoSignup()}
                onExitDemo={() => {
                  disableDemoMode()
                  router.replace("/")
                }}
                onSignOut={() => void handleSignOut()}
              />
            ) : null}
          </MobileWebViewport>

          <div
            className={`tt-settings-v2-main ${mainPanelWidthClass}${
              isNativeIos ? "" : " max-lg:px-3 max-lg:pb-6"
            }${
              !isNativeIos && !mobileSectionOpen ? " max-lg:hidden" : ""
            }`}
          >
            <div className="tt-settings-v2-section-stack">

            {activeTab === "appearance" && <SettingsAppearancePanel />}

            {activeTab === "privacy" && user?.id ? (
              <SettingsPrivacySection
                userId={user.id}
                isPrivate={isPrivate}
                onIsPrivateChange={setIsPrivate}
                onProfilePatch={(patch) => {
                  const nextProfile = { ...(profile ?? {}), ...patch }
                  setProfile(nextProfile)
                  persistSettingsProfileEverywhere(user.id, nextProfile)
                  setSharedProfile((prev) =>
                    settingsSaveToSharedSlice(nextProfile, prev)
                  )
                  if (typeof patch.is_private === "boolean") {
                    reconcileSettingsProfileMutation({
                      userId: user.id,
                      isPrivateChanged: true,
                      sessionProfilePatch: { is_private: patch.is_private },
                    })
                  }
                }}
                showError={(message) =>
                  showPopup({ type: "error", message })
                }
              />
            ) : null}

            {activeTab === "vault" && (
              <div className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_EMBED} tt-settings-v2-embed--vault`}>
                <VaultHome />
              </div>
            )}

            {activeTab === "story-archive" && (
              <div className={`${SETTINGS_V2_CARD} ${SETTINGS_V2_EMBED} tt-settings-v2-embed--story-archive`}>
                <StoryArchiveHome />
              </div>
            )}

            {activeTab === "profile" && (
              <SettingsProfileEditor
                avatarPreview={avatarPreview}
                avatarCrop={avatarCrop}
                name={name}
                onNameChange={setName}
                username={username}
                onUsernameChange={setUsername}
                bio={bio}
                bioTextareaRef={bioTextareaRef}
                onBioChange={setBio}
                tradingModel={tradingModel}
                onTradingModelChange={(value) => {
                  setTradingModel(value)
                  setTradingStyle(value)
                }}
                traderType={traderType}
                onTraderTypeChange={setTraderType}
                primaryMarket={primaryMarket}
                onPrimaryMarketChange={setPrimaryMarket}
                startedTrading={startedTrading}
                localTodayDate={localTodayDate}
                onStartedTradingChange={handleStartedTradingChange}
                remainingUsernameChanges={remainingUsernameChanges}
                atUsernameChangeLimit={atUsernameChangeLimit}
                invalidStartedTradingDate={invalidStartedTradingDate}
                savingProfile={savingProfile}
                onSave={() => void saveProfileTab()}
              />
            )}
            {activeTab === "affiliate" && (
              <SettingsAffiliateWorkspace
                userEmail={user?.email}
                referralCode={referralCode}
                referralOrigin={referralOrigin}
                referralCount={referralCount}
                referralEarnings={profile?.referral_earnings}
                latestApp={latestApp}
                affiliateConnect={affiliateConnectRow}
                showAffiliateApplyCta={showAffiliateApplyCta}
                isAffiliatePending={isAffiliatePending}
                affiliateApplicationLocked={affiliateApplicationLocked}
                showAffiliatePayoutSetup={showAffiliatePayoutSetup}
                onOpenApplyModal={() => setShowAffiliateModal(true)}
                onCopyReferralLink={() => void copyReferralLink()}
                onCopyReferralCode={() => void copyReferralCode()}
              />
            )}

            {activeTab === "account" && (
              <SettingsAccountSecurity
                email={user?.email}
                isGoogleCreateFlow={isGoogleCreateFlow}
                isGoogleUpdateFlow={isGoogleUpdateFlow}
                newPassword={newPassword}
                confirmPassword={confirmPassword}
                onNewPasswordChange={setNewPassword}
                onConfirmPasswordChange={setConfirmPassword}
                savingPassword={savingPassword}
                onCreatePasswordClick={() => setShowCreatePasswordModal(true)}
                onUpdatePassword={() => void updatePassword()}
                onSignOut={() => void handleSignOut()}
                onExportData={() => void handleExportData()}
                exportingData={exportingData}
                onDeleteAccountClick={() => {
                  cancelDeleteAccountFlow()
                  setShowDeleteExplainer(true)
                }}
              />
            )}

            {activeTab === "trading-accounts" && (
              <SettingsTradingAccountsWorkspace
                userId={user?.id}
                isPro={planGate.verifiedTraxPro}
                isProForCopyTrading={planGate.access === "pro"}
              />
            )}

            {activeTab === "broker-integrations" && (
              <SettingsBrokerIntegrationsWorkspace userId={user?.id} />
            )}

            {activeTab === "notifications" && (
              <NotificationPreferencesSettingsSection userId={user?.id} />
            )}

            {activeTab === "trading-analytics" && (
              <SettingsTradingRulesWorkspace
                userId={user?.id}
                onDraftApiChange={setTradingRulesDraft}
              />
            )}

            {activeTab === "support" && (
              <SettingsSupportWorkspace
                onOpenReview={() => setReviewModalOpen(true)}
              />
            )}

            {activeTab === "legal" && <SettingsLegalWorkspace />}

            {activeTab === "subscription" && (
              <SettingsMembershipWorkspace
                profile={profile}
                planAccess={planGate.access}
                billingProvider={billingProvider}
                billingLabel={billingLabel}
                appleSubscriptionLive={planGate.appleSubscriptionLive}
                hasStripeCustomerId={Boolean(profile?.stripe_customer_id)}
                proPlanDisplay={proPlanDisplay}
                entitlementStatus={planGate.entitlementStatus}
                onRetryEntitlement={() => void planGate.refreshEntitlement()}
                upgradeBillingInterval={upgradeBillingInterval}
                onUpgradeBillingIntervalChange={(interval) => {
                  setUpgradeBillingInterval(interval)
                  setCheckoutBillingInterval(interval)
                }}
                checkoutLoading={checkoutLoading}
                purchase={purchase}
                onStartCheckout={() => void startTraxProCheckout()}
                manageLoading={manageLoading}
                onOpenStripePortal={() => void openStripeSubscriptionPortal()}
              />
            )}
            </div>
          </div>
          </div>
        </div>
      </div>

      <UserReviewModal
        open={reviewModalOpen}
        userId={user?.id ?? null}
        onClose={() => setReviewModalOpen(false)}
      />
      <AffiliateApplyModal
        open={showAffiliateModal}
        onClose={() => setShowAffiliateModal(false)}
        onSubmit={() => void afterAffiliateModalSubmit()}
        prefillFrom={latestApp}
        title={
          affiliateApplicationLocked
            ? "View application"
            : "Affiliate application"
        }
      />
      <SettingsAccountDeleteExplainer
        open={showDeleteExplainer}
        onCancel={() => cancelDeleteAccountFlow()}
        onContinue={() => {
          setShowDeleteExplainer(false)
          setShowDeleteFinalConfirm(true)
        }}
      />
      <SettingsAccountDeleteFinalConfirm
        open={showDeleteFinalConfirm}
        deleting={deleting}
        onCancel={() => cancelDeleteAccountFlow()}
        onHoldComplete={() => void handleDeleteAccount()}
      />
      <CreatePasswordModal
        open={showCreatePasswordModal}
        userId={user?.id}
        onClose={() => setShowCreatePasswordModal(false)}
        onSuccess={() => {
          if (!user?.id) return
          const { shared: nextShared, settingsRow: nextSettingsRow } =
            applyHasEmailPasswordToCaches(user.id, sharedProfile, profile)
          if (nextShared) setSharedProfile(nextShared)
          if (nextSettingsRow) setProfile(nextSettingsRow)
          showPopup({
            type: "success",
            message:
              "Password created successfully. You can now sign in using either Google or your email and password.",
          })
        }}
      />
      <ImageCropModal
        open={avatarCrop.cropSourceFile != null}
        file={avatarCrop.cropSourceFile}
        preset="avatar"
        onCancel={avatarCrop.handleCropCancel}
        onSave={avatarCrop.handleCropSave}
      />
      <FeedbackModal {...feedbackModalProps} />
    </>
  )
}
