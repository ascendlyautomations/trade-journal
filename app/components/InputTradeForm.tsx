"use client"

import { useState, useRef, useEffect, useCallback, useMemo, useId } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { fetchProfileOwnerPrivateFields } from "@/lib/profileOwnerPrivateFields"
import type { TableUpdate } from "@/lib/supabaseTypes"
import { uploadContentImageToStorage } from "@/lib/contentImagePipeline"
import { CONTENT_IMAGE_V2_PRESET } from "@/lib/contentImageV2"
import { consumeAppRateLimit } from "@/lib/consumeAppRateLimit"
import { devLog } from "@/lib/devLog"
import {
  assertCanCreateTradingAccount,
  FREE_PLAN_ACCOUNT_LIMIT,
} from "@/lib/tradingAccounts"
import { syncPropFirmAccountPurchaseExpense } from "@/lib/propFirmExpenses"
import {
  assertAccountAllowsTradeWrites,
  countTradeEntryEnabledAccounts,
  filterAccountsForDropdown,
  filterAccountsForTradeEntry,
} from "@/lib/freePlanAccountSlots"
import { accountRowIsViewOnly } from "@/lib/tradeAccountVisibility"
import { markProfileCsvImportUsed } from "@/lib/csvImportGate"
import { ensureManualUserAccountRegistered } from "@/lib/ensureManualUserAccount"
import {
  ensureAccountsLoaded,
  getCachedAccounts,
} from "@/lib/appDataCache"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { isProActive, isProActiveForTradeSlots } from "@/lib/subscription"
import { knownTraxProActiveForPreflight } from "@/lib/billingEntitlement"
import { insertCsvTradesWithAccount } from "@/lib/insertCsvTradesWithAccount"
import {
  feedbackPresets,
  feedbackToast,
  persistentError,
} from "@/lib/feedbackPresets"
import { assertRequiredAccountValue } from "@/lib/createAccountForm"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { supabaseMutationFeedback } from "@/lib/supabaseMutationFeedback"
import { useProGate } from "@/lib/useProGate"
import {
  DEFAULT_TRADING_SESSION,
  getSessionFromDate,
  TRADING_SESSION_LABELS,
  tradingSessionDisplayName,
} from "@/lib/getSession"
import {
  buildDateTime,
  dateTimeFieldsFromTrade,
  getESTDate,
  getTradeFormDuration,
  isExitBeforeEntry,
  toTimeInputValue,
} from "@/lib/inputTradeDateTime"
import { tradeFormHasFutureDate, csvTradesHaveFutureDate, isDateAfterToday } from "@/lib/tradeDateValidation"
import { notifyGettingStartedChecklistMaybeCompleted } from "@/lib/gettingStartedProgressSync"
import PostTradeReflectionSheet from "@/app/components/trade/PostTradeReflectionSheet"
import { rpcTradeOwnerRead } from "@/lib/tradeOwnerRead"
import { profilePath } from "@/lib/profileRoutes"
import { hasStoredTradePoints } from "@/lib/resolveTradePoints"
import {
  maxRrReachedForTradeSave,
  parseOptionalRr,
} from "@/lib/tradeRr"
import {
  canComputeRealizedRrFromPricesAndPlan,
  realizedRrForManualTradeSave,
  validateManualTradeRiskFields,
} from "@/lib/tradePointsAndRealizedRr"
import { parseOptionalPlannedDollarRisk } from "@/lib/plannedTradeRisk"
import {
  resolveCopyGroupAccounts,
} from "@/lib/copyTradingGroups"
import { insertCopyTradedTrades, isCopyTradedTrade } from "@/lib/tradeCopyTrading"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import CreateAccountModal, {
  type Props as CreateAccountModalProps,
} from "@/components/CreateAccountModal"
import TradeAccountRequiredDialog from "@/app/components/trade/TradeAccountRequiredDialog"
import { OVERLAY_ANCHORED_MENU_CLASS } from "@/lib/webAppearance/overlayPresentation"
import { UI_DROPDOWN_ITEM } from "@/lib/uiPrimitiveStyles"
import TradeAccountPicker from "@/app/components/TradeAccountPicker"
import {
  filterAccountsForPickerScope,
  isAuthoritativeBacktestAccount,
} from "@/lib/tradeAccountPickerGroups"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import CustomSelect from "@/app/components/CustomSelect"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import NativeTimeInput from "@/app/components/ui/NativeTimeInput"
import CsvImportUnsupportedBanner from "@/app/components/CsvImportUnsupportedBanner"
import CsvImportDiagnosticsPanel from "@/app/components/CsvImportDiagnosticsPanel"
import type { CsvImportDiagnostics } from "@/lib/csvImportDiagnostics"
import { buildCommunitySharePreviewPost } from "@/lib/buildCommunitySharePreviewPost"
import CommunitySharePreviewModal from "@/app/components/CommunitySharePreviewModal"
import TradePublicShareToggle from "@/app/components/TradePublicShareToggle"
import TradeReelAttachment from "@/app/components/TradeReelAttachment"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import ImageCropModal from "@/app/components/ImageCropModal"
import { useTradeImageCropUpload } from "@/lib/useTradeImageCropUpload"
import {
  fetchImageUrlAsFile,
  type TradeScreenshotDisplayMode,
} from "@/lib/tradeScreenshotDisplayMode"
import {
  DEFAULT_TRADE_SCREENSHOT_DISPLAY_MODE,
  resolveTradeScreenshotDisplayMode,
} from "@/lib/tradeScreenshotDisplay"
import TradeFormCurrencyInput from "@/app/components/trade/TradeFormCurrencyInput"
import {
  getTradeFormCurrencyInputDisplayValue,
  handleTradeNumericInput,
} from "@/lib/formatMoney"
import { Settings, ImageIcon } from "lucide-react"
import {
  TRADE_FIELD_CHECKBOX_INPUT_CLASS,
  TRADE_FIELD_CHECKBOX_LABEL_CLASS,
  TRADE_FIELD_CONTROL_CLASS,
  TRADE_FIELD_CONTROL_LG_CLASS,
  TRADE_FIELD_CURRENCY_CONTROL_CLASS,
  TRADE_FIELD_HELPER_CLASS,
  TRADE_FIELD_LABEL_CLASS,
  TRADE_FIELD_PUBLIC_NOTES_CLASS,
  TRADE_FIELD_SECTION_TITLE_CLASS,
  TRADE_FIELD_TEXTAREA_CLASS,
  TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS,
  TRADE_ENTRY_REQUIRED_MARK_CLASS,
  TRADE_ENTRY_V2_ACCOUNT_TRIGGER_CLASS,
  TRADE_ENTRY_V2_PORTAL_MENU_CLASS,
  TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS,
} from "@/lib/tradeFormUi"
import {
  TRADE_FORM_CHIP_BASE,
  TRADE_FORM_CHIP_DANGER,
  TRADE_FORM_CHIP_SELECTED,
  TRADE_FORM_SETTINGS_PANEL_CLASS,
  TRADE_FORM_SETTINGS_ROW_CLASS,
} from "@/lib/tradeFormChipStyles"
import {
  deleteReel,
  fetchTradeReel,
  publishTradeReel,
  replaceTradeReelVideo,
  syncTradeLinkedReelVisibility,
  type ReelRow,
} from "@/lib/reels"
import type { UploadProgressReporter } from "@/lib/uploadProgress/types"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import { ConfirmModal, FeedbackModal, Modal, useAppFeedback, useDeleteReelConfirmation } from "@/app/components/ui"
import ScrollableModalShell from "@/app/components/ui/ScrollableModalShell"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import {
  formatAccountNameWithSizeDisplay,
  formatTradingAccountSelectorLabel,
  safeAccountNumberLabel,
} from "@/lib/tradeAccountDisplay"
import {
  deriveTradeModeFromAccount,
  normalizeTradeMode,
  type TradeMode,
} from "@/lib/tradeMode"
import {
  invalidateTradesCache,
  prependTradeInCache,
  upsertAccountInCache,
  upsertTradeInCache,
} from "@/lib/appDataCache"
import { patchLinkedTradeVisibilityInSessions } from "@/lib/feedSessionCache"
import { notifyTradeVisibilityChanged } from "@/lib/tradeDeleteSync"
import {
  resolveTradePsychologyValue,
  TRADE_EMOTION_OPTIONS,
  TRADE_EMOTION_PRESETS,
  TRADE_MARKET_CONDITION_OPTIONS,
  TRADE_MARKET_CONDITION_PRESETS,
  TRADE_PSYCHOLOGY_CUSTOM_TOKEN,
  tradePsychologyPickerState,
} from "@/lib/tradeReviewCatalog"
import "./trade/tradeEntryV2Canvas.css"

type CreateAccountSavePayload = Parameters<CreateAccountModalProps["onSave"]>[0]

const TRADE_TIMEFRAME_PRESETS = [
  "15s",
  "30s",
  "1m",
  "5m",
  "15m",
  "30m",
  "1hr",
  "4hr",
] as const

const TRADE_TIMEFRAME_OPTIONS = [...TRADE_TIMEFRAME_PRESETS, "Custom"] as const

function isTradeTimeframePreset(value: string): boolean {
  return (TRADE_TIMEFRAME_PRESETS as readonly string[]).includes(value)
}

function modeLabelFromDb(raw: string | null | undefined): string {
  const s = String(raw ?? "").toLowerCase().trim()
  if (s === "eval") return "Eval"
  if (s === "funded") return "Funded"
  if (s === "live") return "Live"
  if (s === "sim") return "Sim"
  if (s === "backtest") return "Backtest"
  return "Live"
}

export type InputTradeFormProps = {
  existingTrade?: any | null
  onSave?: () => void
  onClose?: () => void
  forceMarkReviewedOnSave?: boolean
  onUploadCsvClick?: () => void
  onQuickInputClick?: () => void
  onReviewCsvClick?: () => void
  reviewCount?: number
  csvLoading?: boolean
  /** Parsed CSV rows on parent (e.g. home); when non-empty, show Import next to Upload CSV */
  parsedTrades?: any[]
  /** Called after successful CSV import so parent can clear `parsedTrades` */
  onParsedTradesClear?: () => void
  /** Parent detected zero parseable rows from an uploaded CSV */
  csvUnrecognized?: boolean
  csvBrokerHint?: string | null
  csvDiagnostics?: CsvImportDiagnostics | null
  /** Original CSV file for diagnostics submit CTA */
  csvSupportFile?: File | null
  /** Data row count for diagnostics submit notes */
  csvDataRowCount?: number
  /** Source label for admin CSV import completed email */
  csvImportSource?: string
  /** Pre-select account on new trade (e.g. Backtest Lab default account). */
  initialAccountId?: string | null
  /** When true with `onClose`, render the full form inside a modal shell. */
  openAsModal?: boolean
  modalTitle?: string
  /** Datalist suggestions (e.g. Backtest Lab strategy presets). */
  strategySuggestions?: string[]
  /** Map typed strategy to canonical label before save (does not rewrite other trades). */
  normalizeStrategyValue?: (raw: string) => string
  /** New trades enter the review queue with `reviewed: false`. */
  createAsUnreviewed?: boolean
  /** Restrict account picker to Backtest accounts only (Backtest Lab). */
  accountPickerScope?: import("@/lib/tradeAccountPickerGroups").TradeAccountPickerScope
}

export default function InputTradeForm({
  existingTrade,
  onSave,
  onClose,
  forceMarkReviewedOnSave = false,
  onUploadCsvClick,
  onQuickInputClick,
  onReviewCsvClick,
  reviewCount = 0,
  csvLoading = false,
  parsedTrades = [],
  csvUnrecognized = false,
  csvBrokerHint = null,
  csvDiagnostics = null,
  csvSupportFile = null,
  csvDataRowCount = 0,
  csvImportSource = "input_trade_page",
  onParsedTradesClear,
  initialAccountId = null,
  openAsModal = false,
  modalTitle,
  strategySuggestions,
  normalizeStrategyValue,
  createAsUnreviewed = false,
  accountPickerScope = "default",
}: InputTradeFormProps) {
  const strategyDatalistId = useId()
  const router = useRouter()
  const { isNativeIos } = usePlatformPresentation()
  const { user, profile: contextProfile } = useUserProfile()
  const userId = user?.id ?? null
  const { fromError, presentLimit, enforceFreeLimits, verifiedTraxPro, access } =
    useProGate(contextProfile)
  const clientHasProAccess = verifiedTraxPro

  function showMutationLimitOrError(error: unknown, title: string) {
    if (fromError(error)) return
    showBlockingFeedback(supabaseMutationFeedback(error, title))
  }
  const isEditMode = Boolean(existingTrade?.id)
  const showAsModal = Boolean(onClose) && (isEditMode || openAsModal)

  const [accounts, setAccounts] = useState<any[]>([])
  const [selectedAccount, setSelectedAccount] = useState<any | null>(null)
  const [selectedCopyGroupId, setSelectedCopyGroupId] = useState<string | null>(
    null
  )
  const [tradeMode, setTradeMode] = useState<TradeMode>("live")
  const [copySourceAccountId, setCopySourceAccountId] = useState<string>("")
  const [copyDestinationAccountIds, setCopyDestinationAccountIds] = useState<
    string[]
  >([])

  // Trade Mode is never user-selected: new trades derive it from the selected
  // account (Sim → sim, Backtest → backtest, Live/Eval/Funded → live).
  // Edit mode keeps the stored mode (including copy_traded metadata); copy
  // groups stamp copy_traded in their own insert path.
  useEffect(() => {
    if (isEditMode) return
    setTradeMode(deriveTradeModeFromAccount(selectedAccount))
  }, [isEditMode, selectedAccount])
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAccountWarning, setShowAccountWarning] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  const creatingAccountRef = useRef(false)
  const [csvImporting, setCsvImporting] = useState(false)
  const csvImportingRef = useRef(false)
  const [togglingAccountId, setTogglingAccountId] = useState<string | null>(null)
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null)
  const [confidence, setConfidence] = useState("")
  const [psychologyNotes, setPsychologyNotes] = useState("")
  const [tradeType, setTradeType] = useState("")
  const [showSettings, setShowSettings] = useState(false)
  const [showAllAccounts, setShowAllAccounts] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [editingAccount, setEditingAccount] = useState<any | null>(null)
  const { toast, showBlockingFeedback, feedbackModalProps } = useAppFeedback()
  const uploadReportRef = useRef<UploadProgressReporter | null>(null)
  const { runUpload } = useUploadProgress()

  function releaseSubmit() {
    submittingRef.current = false
    setSubmitting(false)
  }

  const [emotion, setEmotion] = useState("")
  const [customEmotion, setCustomEmotion] = useState("")
  const [followedPlan, setFollowedPlan] = useState(false)
  const [mistakeType, setMistakeType] = useState("")
  const [market, setMarket] = useState("")
  const [customMarket, setCustomMarket] = useState("")
  const [newsEvent, setNewsEvent] = useState(false)
  const [timeframe, setTimeframe] = useState("")
  const [customTimeframe, setCustomTimeframe] = useState("")

  function handleNumberInput(value: string) {
    if (/^-?\d*\.?\d*$/.test(value)) return value
    return null
  }

  function formatWithCommas(value: string) {
    if (!value) return ""

    const num = Number(value.replace(/,/g, ""))
    if (isNaN(num)) return ""

    return num.toLocaleString("en-US")
  }

  const [entryDate, setEntryDate] = useState(getESTDate())
  const [exitDate, setExitDate] = useState(getESTDate())
  const [ticker, setTicker] = useState("")
  const [direction, setDirection] = useState("Long")
  const [pnl, setPnl] = useState("")
  const [rr, setRR] = useState("")
  const [fullTp, setFullTp] = useState(false)
  const [earlyExit, setEarlyExit] = useState(false)
  const [exitRr, setExitRr] = useState("")
  const [maxRrReached, setMaxRrReached] = useState("")
  const [points, setPoints] = useState("")
  const [session, setSession] = useState<string>(DEFAULT_TRADING_SESSION)
  const [sessionManuallySet, setSessionManuallySet] = useState(false)
  const [decimalError, setDecimalError] = useState("")
  const [confluences, setConfluences] = useState("")
  const [publicDescription, setPublicDescription] = useState("")
  const [postToFeed, setPostToFeed] = useState(false)
  const [isPublic, setIsPublic] = useState(false)
  const [image, setImage] = useState<File | null>(null)
  const [removeScreenshot, setRemoveScreenshot] = useState(false)
  const [screenshotDisplayMode, setScreenshotDisplayMode] =
    useState<TradeScreenshotDisplayMode>(DEFAULT_TRADE_SCREENSHOT_DISPLAY_MODE)
  const [screenshotModeBusy, setScreenshotModeBusy] = useState(false)
  const screenshotSourceRef = useRef<File | null>(null)
  const imageCrop = useTradeImageCropUpload({
    onCropped: (cropped) => {
      setRemoveScreenshot(false)
      setImage(cropped)
    },
    onValidationError: (message) =>
      showBlockingFeedback(persistentError("Invalid Image", message)),
  })
  const [pendingReelFile, setPendingReelFile] = useState<File | null>(null)
  const pendingReelFileRef = useRef<File | null>(null)
  const [attachedReel, setAttachedReel] = useState<ReelRow | null>(null)
  const [reelDeleteBusy, setReelDeleteBusy] = useState(false)

  const [strategy, setStrategy] = useState("")

  const resolveStrategyForSave = useCallback((): string | null => {
    const raw = String(strategy).trim()
    if (!raw) return null
    if (normalizeStrategyValue) return normalizeStrategyValue(raw) || null
    return raw
  }, [strategy, normalizeStrategyValue])

  const [entryPrice, setEntryPrice] = useState("")
  const [exitPrice, setExitPrice] = useState("")
  const [contracts, setContracts] = useState("")
  const [plannedDollarRisk, setPlannedDollarRisk] = useState("")
  const [entryTime, setEntryTime] = useState("")
  const [exitTime, setExitTime] = useState("")
  const fileInputRef = imageCrop.fileInputRef

  const [planProfile, setPlanProfile] = useState<{
    is_pro?: boolean | null
    subscription_status?: string | null
    locked_account_type?: string | null
    locked_account_size?: string | null
    locked_account_name?: string | null
    locked_account_number?: string | null
    username?: string | null
    avatar_url?: string | null
  } | null>(null)
  const [accountFieldsLocked, setAccountFieldsLocked] = useState(false)
  const [csvImportBlocked, setCsvImportBlocked] = useState(false)
  const [csvDaysUntilNextImport, setCsvDaysUntilNextImport] = useState<
    number | null
  >(null)
  const [communityPreviewOpen, setCommunityPreviewOpen] = useState(false)
  const [screenshotPreviewUrl, setScreenshotPreviewUrl] = useState<string | null>(
    null
  )

  const applyPlanAndAccountLock = useCallback(async (uid: string | null) => {
    if (!uid) {
      setPlanProfile(null)
      setAccountFieldsLocked(false)
      setCsvImportBlocked(false)
      setCsvDaysUntilNextImport(null)
      return
    }

    if (clientHasProAccess) {
      const fromSession =
        contextProfile?.id === uid
          ? {
              is_pro: contextProfile.is_pro,
              subscription_status: contextProfile.subscription_status,
              username: contextProfile.username,
              avatar_url: contextProfile.avatar_url,
              trial_end: contextProfile.trial_end,
            }
          : null
      if (fromSession) setPlanProfile(fromSession)
      setAccountFieldsLocked(false)
      setCsvImportBlocked(false)
      setCsvDaysUntilNextImport(null)
      return
    }

    const fromContext =
      contextProfile?.id === uid
        ? {
            is_pro: contextProfile.is_pro,
            subscription_status: contextProfile.subscription_status,
            username: contextProfile.username,
            avatar_url: contextProfile.avatar_url,
            trial_end: contextProfile.trial_end,
          }
        : null

    // Pro users: Session profile is enough — skip profiles + accounts REST.
    if (fromContext && isProActive(fromContext)) {
      setPlanProfile(fromContext)
      setAccountFieldsLocked(false)
      setCsvImportBlocked(false)
      setCsvDaysUntilNextImport(null)
      return
    }

    // Free / incomplete session: one profiles GET for lock + CSV cooldown fields.
    const { data: lockedRow } = await supabase
      .from("profiles")
      .select(
        "is_pro, subscription_status, trial_end, username, avatar_url, last_csv_import_at"
      )
      .eq("id", uid)
      .maybeSingle()
    const privateFields = await fetchProfileOwnerPrivateFields(supabase)

    const prof = {
      ...fromContext,
      ...(lockedRow ?? {}),
      ...(privateFields ?? {}),
    }
    setPlanProfile(Object.keys(prof).length ? prof : null)

    if (isProActive(prof)) {
      setAccountFieldsLocked(false)
      setCsvImportBlocked(false)
      setCsvDaysUntilNextImport(null)
      return
    }

    // Dashboard owns accounts — reuse cache instead of a parallel accounts GET.
    const existingAccounts =
      getCachedAccounts(uid) ??
      (await ensureAccountsLoaded(supabase, uid).catch(() => null))
    if (!existingAccounts) {
      setAccountFieldsLocked(false)
    } else {
      setAccountFieldsLocked(
        countTradeEntryEnabledAccounts(existingAccounts) >=
          FREE_PLAN_ACCOUNT_LIMIT
      )
    }

    setCsvImportBlocked(false)
    setCsvDaysUntilNextImport(null)
  }, [clientHasProAccess, contextProfile])

  const fetchAccountsForUser = useCallback(async (userId: string) => {
    try {
      const cached = getCachedAccounts(userId)
      const data =
        cached ?? (await ensureAccountsLoaded(supabase, userId).catch(() => []))
      const formatted = (data || []).map((acc) => ({
        name: acc.name,
        size: acc.account_size,
        id: acc.id,
        account_number: acc.account_number ?? null,
        mode: acc.mode,
        category: acc.category,
        is_active: acc.is_active !== false,
        can_add_trades: acc.can_add_trades !== false,
        show_in_account_dropdowns: acc.show_in_account_dropdowns !== false,
        note: acc.note ?? "",
      }))
      setAccounts(formatted)
    } catch (err) {
      console.error(err)
    }
  }, [])

  const refreshPlanAndAccountLock = useCallback(async () => {
    await applyPlanAndAccountLock(userId)
  }, [applyPlanAndAccountLock, userId])

  useEffect(() => {
    void applyPlanAndAccountLock(userId)
    if (userId) {
      void fetchAccountsForUser(userId)
    }
  }, [userId, applyPlanAndAccountLock, fetchAccountsForUser])

  useEffect(() => {
    if (isEditMode || !initialAccountId || selectedAccount?.id) return
    const id = String(initialAccountId).trim()
    if (!id) return
    const matched = accounts.find((account) => String(account.id) === id)
    if (matched) setSelectedAccount(matched)
  }, [isEditMode, initialAccountId, accounts, selectedAccount?.id])

  useEffect(() => {
    if (!userId) return
    void applyPlanAndAccountLock(userId)
  }, [existingTrade?.id, userId, applyPlanAndAccountLock])

  useEffect(() => {
    if (!image) {
      setScreenshotPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(image)
    setScreenshotPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  useEffect(() => {
    if (!isPublic) setCommunityPreviewOpen(false)
  }, [isPublic])

  const updateNote = useCallback(async (accountId: string, note: string) => {
    const { error } = await supabase
      .from("accounts")
      .update({ note: note || null })
      .eq("id", accountId)

    if (error) {
      console.error(error)
      showMutationLimitOrError(error, "Save Failed")
      return false
    }
    return true
  }, [])

  useEffect(() => {
    if (!showSettings || !userId) return
    void fetchAccountsForUser(userId)
  }, [showSettings, userId, fetchAccountsForUser])

  useEffect(() => {
    if (showSettings) return
    setShowAllAccounts(false)
    setOpenMenuId(null)
    setEditingAccount(null)
  }, [showSettings])

  useEffect(() => {
    if (!openMenuId) return
    function handlePointerDown(e: MouseEvent) {
      const t = e.target as HTMLElement
      if (t.closest("[data-account-settings-menu]")) return
      setOpenMenuId(null)
    }
    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [openMenuId])

  const activeAccounts = useMemo(
    () => filterAccountsForTradeEntry(accounts),
    [accounts]
  )

  const tradeSlotsPro = isProActiveForTradeSlots(contextProfile)

  const viewOnlyEditBlocked = useMemo(() => {
    if (!isEditMode || tradeSlotsPro || !existingTrade?.account_id) {
      return false
    }
    const id = String(existingTrade.account_id)
    const row = accounts.find((a) => String(a.id) === id)
    if (row) return accountRowIsViewOnly(row)
    return existingTrade.can_add_trades === false
  }, [isEditMode, tradeSlotsPro, existingTrade, accounts])

  const entryEligibleAccounts = useMemo(
    () => filterAccountsForPickerScope(activeAccounts, accountPickerScope),
    [activeAccounts, accountPickerScope]
  )

  const sortedAccountsForSettings = useMemo(
    () =>
      [...accounts].sort((a, b) => {
        const aActive = a.is_active !== false
        const bActive = b.is_active !== false
        if (aActive === bActive) return 0
        return aActive ? -1 : 1
      }),
    [accounts]
  )

  useEffect(() => {
    if (!selectedAccount?.id) return
    // Accounts still loading — don't clear the hydrated edit selection.
    if (accounts.length === 0) return

    const selectedId = String(selectedAccount.id)
    const stillSelectable = entryEligibleAccounts.some(
      (a) => String(a.id) === selectedId
    )
    if (stillSelectable) return

    // Keep the trade's own account selectable while editing (incl. read-only / inactive).
    const inAllAccounts = accounts.some((a) => String(a.id) === selectedId)
    const isCurrentEditAccount =
      isEditMode &&
      existingTrade?.account_id != null &&
      String(existingTrade.account_id) === selectedId

    if (
      accountPickerScope === "backtest_only" &&
      selectedAccount &&
      !isAuthoritativeBacktestAccount(selectedAccount)
    ) {
      setSelectedAccount(null)
      return
    }

    if (!inAllAccounts && !isCurrentEditAccount) {
      setSelectedAccount(null)
    }
  }, [
    selectedAccount,
    entryEligibleAccounts,
    accounts,
    isEditMode,
    existingTrade?.account_id,
    accountPickerScope,
  ])

  useEffect(() => {
    if (accountPickerScope !== "backtest_only") return
    setSelectedCopyGroupId(null)
  }, [accountPickerScope])

  const pickerAccounts = useMemo(() => {
    const list = [...filterAccountsForDropdown(entryEligibleAccounts)]
    if (!selectedAccount?.id) return list
    const selectedId = String(selectedAccount.id)
    if (list.some((a) => String(a.id) === selectedId)) return list
    const fromAll = accounts.find((a) => String(a.id) === selectedId)
    const candidate = fromAll ?? selectedAccount
    if (
      accountPickerScope === "backtest_only" &&
      !isAuthoritativeBacktestAccount(candidate)
    ) {
      return list
    }
    list.push(candidate)
    return list
  }, [entryEligibleAccounts, accounts, selectedAccount, accountPickerScope])

  const effectiveModeLower = String(
    selectedAccount?.mode ??
      (existingTrade?.mode ?? existingTrade?.account_type ?? "")
  ).toLowerCase()

  const accountInputsDisabled =
    accountFieldsLocked &&
    effectiveModeLower !== "backtest" &&
    !clientHasProAccess
  const isPro = clientHasProAccess
  const { copyGroups } = useCopyTradingGroups(
    userId,
    isPro && !isEditMode && accountPickerScope !== "backtest_only"
  )
  const isLocked = !isPro && Boolean(planProfile?.locked_account_type)
  const lockedMode = modeLabelFromDb(planProfile?.locked_account_type)

  useEffect(() => {
    if (isEditMode) {
      setSelectedCopyGroupId(null)
      return
    }
    setSelectedCopyGroupId((prev) =>
      prev && copyGroups.some((group) => group.id === prev) ? prev : null
    )
  }, [copyGroups, isEditMode])

  const displayedMode = isLocked
    ? lockedMode
    : modeLabelFromDb(
        String(
          selectedAccount?.mode ??
            (existingTrade?.mode ?? existingTrade?.account_type ?? "")
        )
      )
  const accountControlsDisabled = accountInputsDisabled || isLocked

  useEffect(() => {
    if (!existingTrade?.id) return

    const t = existingTrade
    const dtFields = dateTimeFieldsFromTrade(t)
    setEntryDate(dtFields.entryDate)
    setExitDate(dtFields.exitDate)
    setTicker(t.ticker ?? "")
    setDirection(t.direction || "Long")
    setPnl(
      t.pnl != null && t.pnl !== "" ? String(t.pnl).replace(/,/g, "") : ""
    )
    setRR(t.rr != null && t.rr !== "" ? String(t.rr) : "")
    setFullTp(Boolean((t as { full_tp?: boolean | null }).full_tp))
    setEarlyExit(Boolean((t as { early_exit?: boolean | null }).early_exit))
    const exitRrStored = (t as { exit_rr?: unknown }).exit_rr
    setExitRr(
      exitRrStored != null && exitRrStored !== ""
        ? String(exitRrStored).replace(/,/g, "")
        : ""
    )
    const maxRr = (t as { max_rr_reached?: unknown }).max_rr_reached
    setMaxRrReached(
      maxRr != null && maxRr !== "" ? String(maxRr).replace(/,/g, "") : ""
    )
    setPoints(t.points != null && t.points !== "" ? String(t.points) : "")
    const risk = (t as { dollar_risk?: unknown }).dollar_risk
    setPlannedDollarRisk(
      risk != null && risk !== "" ? String(risk).replace(/,/g, "") : ""
    )
    setSession(t.session || DEFAULT_TRADING_SESSION)
    // Preserve the saved session; do not let auto-detect overwrite while editing.
    setSessionManuallySet(true)
    setConfluences(t.top_confluences ?? t.notes ?? "")
    setPublicDescription(t.public_description ?? "")
    setPostToFeed(false)
    setIsPublic(Boolean(t.is_public))
    setImage(null)
    setRemoveScreenshot(false)
    setScreenshotDisplayMode(
      resolveTradeScreenshotDisplayMode(t.image_display_mode)
    )
    screenshotSourceRef.current = null
    setStrategy(t.strategy ?? "")
    const acctCat = (t as { account_category?: string | null }).account_category
    const tradeAcctNum = (t as { account_number?: string | null }).account_number
    setSelectedAccount({
      name: String(t.account_name ?? "").trim(),
      size:
        t.account_size != null && t.account_size !== ""
          ? String(t.account_size)
          : "",
      id: t.account_id != null && t.account_id !== "" ? String(t.account_id) : "",
      account_number:
        tradeAcctNum != null && String(tradeAcctNum).trim() !== ""
          ? String(tradeAcctNum).trim()
          : null,
      mode: String(t.mode ?? t.account_type ?? "live"),
      category:
        acctCat != null && String(acctCat).trim() !== ""
          ? String(acctCat).trim()
          : undefined,
    })
    const loadedTradeMode =
      normalizeTradeMode((t as { trade_mode?: unknown }).trade_mode) ??
      (isCopyTradedTrade(t) ? "copy_traded" : null) ??
      normalizeTradeMode(t.mode) ??
      "live"
    setTradeMode(loadedTradeMode)
    const sourceId = String(
      (t as { source_account_id?: unknown }).source_account_id ??
        t.account_id ??
        ""
    ).trim()
    setCopySourceAccountId(sourceId)
    const copiedRaw = (t as { copied_account_ids?: unknown }).copied_account_ids
    setCopyDestinationAccountIds(
      Array.isArray(copiedRaw)
        ? copiedRaw.map((id) => String(id ?? "").trim()).filter(Boolean)
        : []
    )
    setTradeType(t.trade_type ?? "")
    setConfidence(
      t.confidence != null && t.confidence !== "" ? String(t.confidence) : ""
    )
    const savedEmotion = String(t.emotion ?? "").trim()
    const emotionState = tradePsychologyPickerState(
      savedEmotion || null,
      TRADE_EMOTION_PRESETS
    )
    setEmotion(emotionState.selection)
    setCustomEmotion(emotionState.custom)
    setFollowedPlan(Boolean(t.followed_plan))
    setMistakeType(t.mistake_type ?? "")
    const savedMarket = String(t.market_condition ?? "").trim()
    const marketState = tradePsychologyPickerState(
      savedMarket || null,
      TRADE_MARKET_CONDITION_PRESETS
    )
    setMarket(marketState.selection)
    setCustomMarket(marketState.custom)
    setNewsEvent(Boolean(t.news_event))
    const savedTimeframe = String(t.timeframe ?? "").trim()
    if (!savedTimeframe) {
      setTimeframe("")
      setCustomTimeframe("")
    } else if (isTradeTimeframePreset(savedTimeframe)) {
      setTimeframe(savedTimeframe)
      setCustomTimeframe("")
    } else {
      setTimeframe("Custom")
      setCustomTimeframe(savedTimeframe === "Custom" ? "" : savedTimeframe)
    }
    setPsychologyNotes(t.psychology_notes ?? "")
    setEntryPrice(
      t.entry_price != null && t.entry_price !== ""
        ? String(t.entry_price)
        : ""
    )
    setExitPrice(
      t.exit_price != null && t.exit_price !== "" ? String(t.exit_price) : ""
    )
    setContracts(
      t.contracts != null && t.contracts !== "" ? String(t.contracts) : ""
    )
    setEntryTime(dtFields.entryTime)
    setExitTime(dtFields.exitTime)
    setPendingReelFile(null)
    // Re-hydrate only when switching to a different trade. Parent list refreshes
    // often create a new `existingTrade` object for the same id and must not wipe edits.
  }, [existingTrade?.id])

  useEffect(() => {
    if (!existingTrade?.id) {
      setAttachedReel(null)
      return
    }

    let cancelled = false
    void fetchTradeReel(supabase, String(existingTrade.id)).then((reel) => {
      if (!cancelled) setAttachedReel(reel)
    })

    return () => {
      cancelled = true
    }
  }, [existingTrade?.id])

  useEffect(() => {
    pendingReelFileRef.current = pendingReelFile
  }, [pendingReelFile])

  function resetCreateForm() {
    setTicker("")
    setDirection("Long")
    setPnl("")
    setRR("")
    setFullTp(false)
    setEarlyExit(false)
    setExitRr("")
    setMaxRrReached("")
    setPoints("")
    setSession(DEFAULT_TRADING_SESSION)
    setSessionManuallySet(false)
    setConfluences("")
    setPublicDescription("")
    setImage(null)
    setRemoveScreenshot(false)
    setScreenshotDisplayMode(DEFAULT_TRADE_SCREENSHOT_DISPLAY_MODE)
    screenshotSourceRef.current = null
    setPendingReelFile(null)
    setAttachedReel(null)
    setEntryPrice("")
    setExitPrice("")
    setContracts("")
    setEntryTime("")
    setExitTime("")
    setSelectedAccount(null)
    setSelectedCopyGroupId(null)
    setTradeMode("live")
    setCopySourceAccountId("")
    setCopyDestinationAccountIds([])
    setConfidence("")
    setEmotion("")
    setCustomEmotion("")
    setFollowedPlan(false)
    setMistakeType("")
    setMarket("")
    setCustomMarket("")
    setNewsEvent(false)
    setTimeframe("")
    setCustomTimeframe("")
    setPsychologyNotes("")
    setTradeType("")
    const today = getESTDate()
    setEntryDate(today)
    setExitDate(today)
    setPostToFeed(false)
    setStrategy("")
  }

  const [pendingReflectionTradeId, setPendingReflectionTradeId] = useState<
    string | null
  >(null)
  const pendingReflectionIsPublicRef = useRef(false)

  const completeCreateFlowAfterReflection = useCallback(() => {
    void refreshPlanAndAccountLock()
    setCommunityPreviewOpen(false)
    resetCreateForm()
    onSave?.()
    if (pendingReflectionIsPublicRef.current) {
      toast.success(feedbackToast.postPublished())
    } else {
      toast.success(feedbackToast.tradeSaved())
    }
    notifyGettingStartedChecklistMaybeCompleted()
  }, [onSave, refreshPlanAndAccountLock, toast])

  const dismissPostTradeReflection = useCallback(() => {
    setPendingReflectionTradeId(null)
    completeCreateFlowAfterReflection()
  }, [completeCreateFlowAfterReflection])

  function promptPostTradeReflectionAfterCreate(
    tradeId: string,
    isPublicPost: boolean
  ) {
    pendingReflectionIsPublicRef.current = isPublicPost
    setPendingReflectionTradeId(tradeId)
    releaseSubmit()
  }

  const performDeleteAttachedReel = useCallback(
    async (post: ReelRow) => {
      if (!userId) return

      setReelDeleteBusy(true)
      const result = await deleteReel(supabase, {
        reelId: post.id,
        userId,
      })
      setReelDeleteBusy(false)

      if ("error" in result) {
        showBlockingFeedback(
          persistentError("Delete Failed", handleSupabaseError(result.error))
        )
        return
      }

      setAttachedReel(null)
      setPendingReelFile(null)
    },
    [showBlockingFeedback, userId]
  )

  const {
    requestDelete: requestDeleteAttachedReel,
    confirmModalProps: deleteAttachedReelConfirmProps,
  } = useDeleteReelConfirmation(performDeleteAttachedReel)

  const syncTradeReplayAfterSave = useCallback(
    async (
      userId: string,
      tradeId: string,
      reelFile?: File | null,
      onProgress?: UploadProgressReporter
    ): Promise<string | null> => {
      const file = reelFile ?? pendingReelFileRef.current
      if (!file) {
        devLog("[InputTradeForm] no replay file at save time")
        return null
      }

      devLog("[InputTradeForm] replay upload starting", {
        tradeId,
        userId,
        fileName: file.name,
        replacing: Boolean(attachedReel),
      })

      if (attachedReel) {
        onProgress?.({ percent: 70, stage: "Uploading replay…" })
        const result = await replaceTradeReelVideo(supabase, {
          reelId: attachedReel.id,
          userId,
          file,
        })
        if ("error" in result) {
          console.error("[InputTradeForm] replay replace failed", result.error)
          return result.error
        }
        setAttachedReel(result.reel)
        setPendingReelFile(null)
        devLog("[InputTradeForm] replay replace succeeded", {
          reelId: result.reel.id,
          tradeId: result.reel.trade_id,
        })
        return null
      }

      onProgress?.({ percent: 68, stage: "Uploading replay…" })
      const result = await publishTradeReel(supabase, {
        tradeId,
        userId,
        file,
        onProgress,
      })
      if ("error" in result) {
        console.error("[InputTradeForm] replay upload failed", result.error)
        return result.error
      }
      setAttachedReel(result.reel)
      setPendingReelFile(null)
      devLog("[InputTradeForm] replay upload succeeded", {
        reelId: result.reel.id,
        tradeId: result.reel.trade_id,
      })
      return null
    },
    [attachedReel]
  )

  async function handleSubmit() {
    if (submittingRef.current || submitting) return

    if (viewOnlyEditBlocked) {
      showBlockingFeedback(
        persistentError(
          "View Only",
          "Trades on view-only accounts cannot be edited on the Free plan. Upgrade to TraxPro or choose this account as active."
        )
      )
      return
    }

    if (accountPickerScope === "backtest_only" && selectedCopyGroupId) {
      showBlockingFeedback(
        persistentError(
          "Backtest Account Required",
          "Choose a Backtest account for Backtest Lab trades."
        )
      )
      return
    }

    if (!selectedCopyGroupId && !selectedAccount) {
      setShowAccountWarning(true)
      return
    }

    if (
      entryTime &&
      exitTime &&
      isExitBeforeEntry(entryDate, entryTime, exitDate, exitTime)
    ) {
      showBlockingFeedback(
        persistentError(
          "Invalid Trade Times",
          "Exit date and time must be after entry date and time."
        )
      )
      return
    }

    if (tradeFormHasFutureDate({ entryDate, exitDate })) {
      showBlockingFeedback(feedbackPresets.invalidTradeDate())
      return
    }

    void import("@/lib/nativeHaptics").then(({ hapticMedium }) => {
      hapticMedium(isEditMode ? "edit-trade" : "save-trade")
    })

    const reelFileAtSubmit = pendingReelFileRef.current ?? pendingReelFile
    const uploadTitle = isPublic
      ? image || reelFileAtSubmit
        ? "Uploading Trade"
        : "Posting Trade"
      : image || reelFileAtSubmit
        ? "Uploading Trade"
        : "Saving Trade"

    try {
      await runUpload({
        title: uploadTitle,
        onDismissCompose: () => {
          setCommunityPreviewOpen(false)
          onClose?.()
        },
        execute: async (report) => {
          uploadReportRef.current = report
          submittingRef.current = true
          setSubmitting(true)

    if (!userId) {
      showBlockingFeedback(
        persistentError("Sign In Required", "Please log in to save your trade.")
      )
      throw new Error("Please log in to save your trade.")
    }

    const profileRow = planProfile ?? contextProfile
    const userIsPro = clientHasProAccess

    let screenshotUrl: string | null = null

    if (image) {
      const uploaded = await uploadContentImageToStorage(supabase, userId, image, {
        onProgress: report,
        uploadProgressRange: { start: 20, end: 62 },
        prepared: true,
      })
      if (uploaded.error) {
        const safeMessage = handleSupabaseError(
          uploaded.error,
          "We couldn't upload your trade image."
        )
        showBlockingFeedback(
          persistentError(
            safeMessage.toLowerCase().includes("image")
              ? "Invalid Image"
              : "Upload Failed",
            safeMessage
          )
        )
        throw new Error(safeMessage)
      }
      screenshotUrl = uploaded.path
    } else {
      report({ percent: 35, stage: "Saving trade…" })
    }

    const parsedPnl = parseFloat(String(pnl).replace(/,/g, "")) || 0
    const parsedPlannedDollarRisk = parseOptionalPlannedDollarRisk(plannedDollarRisk)
    if (parsedPlannedDollarRisk === "invalid") {
      const message = "Enter a dollar amount above 0 for planned risk, or leave it blank."
      showBlockingFeedback(persistentError("Save Failed", message))
      throw new Error(message)
    }
    const entryValForRisk =
      entryPrice.trim() === "" ? null : Number(entryPrice)
    const exitValForRisk = exitPrice.trim() === "" ? null : Number(exitPrice)
  const riskValidation = validateManualTradeRiskFields({
      pnl: parsedPnl,
      pointsRaw: points,
      targetedRrRaw: rr,
      maxRrReachedRaw: maxRrReached,
      fullTp,
      earlyExit,
      exitRrRaw: exitRr,
      entryPriceRaw: entryValForRisk,
      exitPriceRaw: exitValForRisk,
      direction,
    })
    if (!riskValidation.ok) {
      const message =
        riskValidation.outcomeMode ??
        riskValidation.pointsTarget ??
        riskValidation.targetedRr ??
        riskValidation.maxRrReached ??
        riskValidation.exitRr ??
        riskValidation.realizedRr ??
        "Complete required risk fields."
      showBlockingFeedback(persistentError("Required Fields", message))
      throw new Error(message)
    }

    const parsedRR = parseOptionalRr(rr)
    const parsedMaxRrReached = parseOptionalRr(maxRrReached)
    const parsedExitRr = parseOptionalRr(exitRr)
    const maxRrForInsert =
      parsedPnl > 0 ? parsedMaxRrReached : parsedMaxRrReached
    const realizedRrForSave = realizedRrForManualTradeSave({
      points,
      rr: parsedRR,
      pnl: parsedPnl,
      full_tp: fullTp,
      early_exit: earlyExit,
      exit_rr: parsedExitRr,
      direction,
      entry_price: entryValForRisk,
      exit_price: exitValForRisk,
    })
    const canComputeExitRr = canComputeRealizedRrFromPricesAndPlan({
      points,
      rr: parsedRR,
      direction,
      entry_price: entryValForRisk,
      exit_price: exitValForRisk,
    })
    const exitRrForSave =
      earlyExit && !canComputeExitRr ? parsedExitRr : null
    const maxRrForUpdate = maxRrReachedForTradeSave(
      parsedPnl,
      parsedMaxRrReached,
      { earlyExit }
    )
    const parsedPoints = parseFloat(points) || 0
    const parsedContracts = Number.parseInt(contracts, 10)
    const contractsNum = Number.isFinite(parsedContracts) ? parsedContracts : 0

    const entryTimeForSave = buildDateTime(entryDate, entryTime)
    const autoDetectedSession = entryTimeForSave
      ? getSessionFromDate(entryTimeForSave)
      : null
    const cleanedSession = (session && String(session).trim()) || ""
    const sessionToSave = sessionManuallySet
      ? cleanedSession || DEFAULT_TRADING_SESSION
      : autoDetectedSession || cleanedSession || DEFAULT_TRADING_SESSION
    const tradeTypeToSave =
      tradeType != null && String(tradeType).trim() !== ""
        ? String(tradeType).trim()
        : null

    const psychologyVal =
      psychologyNotes != null && String(psychologyNotes).trim() !== ""
        ? String(psychologyNotes).trim()
        : null

    const timeframeToSave =
      timeframe === "Custom"
        ? customTimeframe.trim() || null
        : timeframe.trim() || null

    const emotionToSave = resolveTradePsychologyValue(emotion, customEmotion)
    const marketToSave = resolveTradePsychologyValue(market, customMarket)

    const selectedCopyGroup = selectedCopyGroupId
      ? (copyGroups.find((group) => group.id === selectedCopyGroupId) ?? null)
      : null

    // Explicit Copy Traded mode: source + destination accounts (no group required).
    if (tradeMode === "copy_traded" && !isEditMode && !selectedCopyGroup) {
      const sourceId = copySourceAccountId.trim()
      const destIds = copyDestinationAccountIds
        .map((id) => String(id).trim())
        .filter((id) => id && id !== sourceId)

      if (!sourceId) {
        showBlockingFeedback(
          persistentError(
            "Source Account Required",
            "Select the account where this trade originated."
          )
        )
        throw new Error("Copy traded source required")
      }
      if (destIds.length === 0) {
        showBlockingFeedback(
          persistentError(
            "Copied Accounts Required",
            "Select at least one destination account for Copy Traded."
          )
        )
        throw new Error("Copy traded destinations required")
      }

      const byId = new Map(
        accounts.map((account) => [String(account.id), account] as const)
      )
      const sourceAccount = byId.get(sourceId)
      if (!sourceAccount) {
        showBlockingFeedback(
          persistentError("Source Account Required", "Source account not found.")
        )
        throw new Error("Copy traded source missing")
      }
      const destAccounts = destIds
        .map((id) => byId.get(id))
        .filter((account): account is (typeof accounts)[number] => Boolean(account))

      if (destAccounts.length === 0) {
        showBlockingFeedback(
          persistentError(
            "Copied Accounts Required",
            "Select at least one valid destination account."
          )
        )
        throw new Error("Copy traded destinations missing")
      }

      const now = new Date()
      const tradeTemplate = {
        ticker,
        direction,
        pnl: pnl ? Number(pnl) : null,
        rr: parsedRR,
        points: hasStoredTradePoints(points) ? Number(points) : null,
        contracts: contracts ? Number(contracts) : null,
        dollar_risk: parsedPlannedDollarRisk,
        session: sessionToSave,
        notes: confluences || null,
        public_description: publicDescription,
        image_url: screenshotUrl,
        image_display_mode: screenshotDisplayMode,
        strategy: resolveStrategyForSave(),
        user_id: userId,
        created_at: now.toISOString(),
        date: now.toISOString(),
        trade_date: entryDate,
        entry_price: entryPrice ? Number(entryPrice) : null,
        exit_price: exitPrice ? Number(exitPrice) : null,
        entry_time: buildDateTime(entryDate, entryTime),
        exit_time: buildDateTime(exitDate, exitTime),
        psychology_notes: psychologyVal,
        trade_type: tradeTypeToSave,
        confidence: confidence ? Number(confidence) : null,
        emotion: emotionToSave,
        followed_plan: followedPlan,
        mistake_type: mistakeType || null,
        market_condition: marketToSave,
        news_event: newsEvent,
        timeframe: timeframeToSave,
        is_public: isPublic,
        max_rr_reached: maxRrForInsert,
        realized_rr: realizedRrForSave,
        full_tp: fullTp,
        early_exit: earlyExit,
        exit_rr: exitRrForSave,
      }

      const copyResult = await insertCopyTradedTrades({
        client: supabase,
        userId,
        isPro: userIsPro,
        accounts: [sourceAccount, ...destAccounts],
        tradeTemplate,
        isPublic,
        postCaption: confluences,
        sourceAccountId: sourceId,
        copiedAccountIds: destIds,
      })

      if (!copyResult.ok) {
        showBlockingFeedback(
          persistentError(
            "Save Failed",
            handleSupabaseError(copyResult.message)
          )
        )
        throw new Error(copyResult.message)
      }

      for (const trade of copyResult.trades) {
        const replayError = await syncTradeReplayAfterSave(
          userId,
          String(trade.id),
          reelFileAtSubmit,
          report
        )
        if (replayError) {
          showBlockingFeedback(
            persistentError(
              "Clip Upload Failed",
              `Trades saved, but replay could not be uploaded for every account: ${replayError}`
            )
          )
        }
      }

      const copyPrimaryId = copyResult.trades[0]?.id
      if (copyPrimaryId) {
        promptPostTradeReflectionAfterCreate(String(copyPrimaryId), isPublic)
        return
      }

      void refreshPlanAndAccountLock()
      setCommunityPreviewOpen(false)
      resetCreateForm()
      onSave?.()
      toast.success(
        isPublic
          ? feedbackToast.postPublished()
          : feedbackToast.tradeSaved()
      )
      notifyGettingStartedChecklistMaybeCompleted()
      releaseSubmit()
      return
    }

    if (selectedCopyGroup && !isEditMode) {
      const groupAccounts = resolveCopyGroupAccounts(selectedCopyGroup, accounts)
      if (groupAccounts.length === 0) {
        showBlockingFeedback(
          persistentError(
            "Copy Group Empty",
            "This copy trading group has no linked accounts."
          )
        )
        throw new Error("Copy group empty")
      }

      const sourceAccount = groupAccounts[0]
      const copiedIds = groupAccounts
        .slice(1)
        .map((account) => String(account.id))
        .filter(Boolean)

      const now = new Date()
      const tradeTemplate = {
        ticker,
        direction,
        pnl: pnl ? Number(pnl) : null,
        rr: parsedRR,
        points: hasStoredTradePoints(points) ? Number(points) : null,
        contracts: contracts ? Number(contracts) : null,
        dollar_risk: parsedPlannedDollarRisk,
        session: sessionToSave,
        notes: confluences || null,
        public_description: publicDescription,
        image_url: screenshotUrl,
        image_display_mode: screenshotDisplayMode,
        strategy: resolveStrategyForSave(),
        user_id: userId,
        created_at: now.toISOString(),
        date: now.toISOString(),
        trade_date: entryDate,
        entry_price: entryPrice ? Number(entryPrice) : null,
        exit_price: exitPrice ? Number(exitPrice) : null,
        entry_time: buildDateTime(entryDate, entryTime),
        exit_time: buildDateTime(exitDate, exitTime),
        psychology_notes: psychologyVal,
        trade_type: tradeTypeToSave,
        confidence: confidence ? Number(confidence) : null,
        emotion: emotionToSave,
        followed_plan: followedPlan,
        mistake_type: mistakeType || null,
        market_condition: marketToSave,
        news_event: newsEvent,
        timeframe: timeframeToSave,
        is_public: isPublic,
        max_rr_reached: maxRrForInsert,
        realized_rr: realizedRrForSave,
        full_tp: fullTp,
        early_exit: earlyExit,
        exit_rr: exitRrForSave,
      }

      const copyResult = await insertCopyTradedTrades({
        client: supabase,
        userId,
        isPro: userIsPro,
        groupId: selectedCopyGroup.id,
        accounts: groupAccounts,
        tradeTemplate,
        isPublic,
        postCaption: confluences,
        sourceAccountId: sourceAccount?.id ?? null,
        copiedAccountIds: copiedIds,
      })

      if (!copyResult.ok) {
        showBlockingFeedback(
          persistentError(
            "Save Failed",
            handleSupabaseError(copyResult.message)
          )
        )
        throw new Error(copyResult.message)
      }

      for (const trade of copyResult.trades) {
        const replayError = await syncTradeReplayAfterSave(
          userId,
          String(trade.id),
          reelFileAtSubmit,
          report
        )
        if (replayError) {
          showBlockingFeedback(
            persistentError(
              "Clip Upload Failed",
              `Trades saved, but replay could not be uploaded for every account: ${replayError}`
            )
          )
        }
      }

      const groupPrimaryId = copyResult.trades[0]?.id
      if (groupPrimaryId) {
        promptPostTradeReflectionAfterCreate(String(groupPrimaryId), isPublic)
        return
      }

      void refreshPlanAndAccountLock()
      setCommunityPreviewOpen(false)
      resetCreateForm()
      onSave?.()
      toast.success(
        isPublic
          ? feedbackToast.postPublished()
          : feedbackToast.tradeSaved()
      )
      notifyGettingStartedChecklistMaybeCompleted()
      releaseSubmit()
      return
    }

    const acct = selectedAccount
    if (!acct) {
      showBlockingFeedback(
        persistentError("Select an Account", "Choose a trading account before saving.")
      )
      throw new Error("No account selected")
    }

    if (
      accountPickerScope === "backtest_only" &&
      !isAuthoritativeBacktestAccount(acct)
    ) {
      showBlockingFeedback(
        persistentError(
          "Backtest Account Required",
          "Select a Backtest account to save this trade in Backtest Lab."
        )
      )
      throw new Error("Non-backtest account blocked")
    }

    const modeLower = String(acct.mode ?? "live").trim().toLowerCase()

    const rowAcct = {
      type: modeLower,
      name: String(acct.name ?? "").trim() || null,
      size: String(acct.size ?? "").trim() || null,
      id: acct.id != null ? String(acct.id).trim() || null : null,
      account_number:
        String(acct.account_number ?? "").trim() || null,
      mode: String(acct.mode ?? "live"),
      category: acct.category ?? null,
    }

    const skipAccountRegistry =
      rowAcct.type === "backtest" || rowAcct.type === "imported"

    const ensured = await ensureManualUserAccountRegistered(supabase, {
      userId: userId,
      accountName: rowAcct.name ?? "",
      tradeAccountType: rowAcct.type,
      isPro: userIsPro,
      skipRegistry: skipAccountRegistry,
    })

    if (!ensured.ok) {
      if (ensured.reason === "limit") {
        showBlockingFeedback(feedbackPresets.accountLimit())
        throw new Error("Account limit reached.")
      }
      showBlockingFeedback(
        persistentError(
          "Save Failed",
          "Could not complete save. Please try again."
        )
      )
      throw new Error("Could not complete save. Please try again.")
    }

    if (isEditMode && existingTrade?.id) {
      const profileRow = planProfile ?? contextProfile
      const writeGate = await assertAccountAllowsTradeWrites(
        supabase,
        userId,
        rowAcct.id,
        profileRow,
        isProActiveForTradeSlots(profileRow) ? true : false
      )
      if (!writeGate.ok) {
        showMutationLimitOrError(
          { message: writeGate.message },
          "Save Failed"
        )
        throw new Error(writeGate.message)
      }

      let redirectToProfileAfterFirstPublic = false
      if (isPublic && existingTrade.is_public !== true) {
        const { count: publicTradeCount } = await supabase
          .from("trades")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("is_public", true)
        redirectToProfileAfterFirstPublic = (publicTradeCount ?? 0) === 0
      }

      const prevImg = existingTrade.image_url ?? null
      const imageUrlOut = removeScreenshot
        ? null
        : (screenshotUrl ?? prevImg)

      const entryVal = entryPrice.trim() === "" ? null : Number(entryPrice)
      const exitVal = exitPrice.trim() === "" ? null : Number(exitPrice)

      const updateRow = {
        ticker: ticker || null,
        direction,
        pnl: Number.isFinite(parsedPnl) ? parsedPnl : 0,
        rr: parsedRR,
        ...(maxRrForUpdate !== undefined
          ? { max_rr_reached: maxRrForUpdate }
          : {}),
        realized_rr: realizedRrForSave,
        full_tp: fullTp,
        early_exit: earlyExit,
        exit_rr: exitRrForSave,
        points: Number.isFinite(parsedPoints) ? parsedPoints : 0,
        contracts: contractsNum,
        dollar_risk: parsedPlannedDollarRisk,
        session: sessionToSave,
        top_confluences: confluences || null,
        public_description: publicDescription ?? "",
        image_url: imageUrlOut,
        image_display_mode: screenshotDisplayMode,
        account_name: rowAcct.name,
        account_type: rowAcct.type,
        mode: rowAcct.mode,
        account_category: rowAcct.category,
        trade_mode: tradeMode,
        source_account_id:
          tradeMode === "copy_traded" ? copySourceAccountId || rowAcct.id : null,
        copied_account_ids:
          tradeMode === "copy_traded"
            ? copyDestinationAccountIds.filter(
                (id) => id && id !== (copySourceAccountId || rowAcct.id)
              )
            : [],
        strategy: resolveStrategyForSave(),
        account_size: rowAcct.size,
        account_id: rowAcct.id,
        created_at: existingTrade.created_at,
        entry_price:
          entryVal !== null && Number.isFinite(entryVal) ? entryVal : null,
        exit_price:
          exitVal !== null && Number.isFinite(exitVal) ? exitVal : null,
        entry_time: entryTime
          ? buildDateTime(entryDate, entryTime)
          : existingTrade.entry_time ?? null,
        exit_time: exitTime
          ? buildDateTime(exitDate, exitTime)
          : existingTrade.exit_time ?? null,
        trade_date: entryDate,
        psychology_notes: psychologyVal,
        trade_type: tradeTypeToSave,
        confidence: confidence ? Number(confidence) : null,
        emotion: emotionToSave,
        followed_plan: followedPlan,
        mistake_type: mistakeType || null,
        market_condition: marketToSave,
        news_event: newsEvent,
        timeframe: timeframeToSave,
        is_public: isPublic,
        notes: confluences || null,
        ...(forceMarkReviewedOnSave ||
        (existingTrade.is_initial_import === true &&
          existingTrade.reviewed === false)
          ? { reviewed: true }
          : {}),
      } satisfies TableUpdate<"trades">
      const csvReviewPending =
        existingTrade.is_initial_import === true &&
        existingTrade.reviewed === false

      const { error } = await supabase
        .from("trades")
        .update(updateRow)
        .eq("id", existingTrade.id)

      if (error) {
        console.error("UPDATE ERROR:", error)
        showMutationLimitOrError(error, "Save Failed")
        throw new Error(handleSupabaseError(error))
      }

      upsertTradeInCache(userId, {
        ...existingTrade,
        ...updateRow,
        id: existingTrade.id,
      })

      if (isPublic) {
        const { error: postErr } = await supabase.from("posts").upsert(
          {
            trade_id: existingTrade.id,
            user_id: userId,
            image_url: imageUrlOut,
            pnl: parsedPnl,
            rr: parsedRR,
            caption: confluences ?? "",
          },
          { onConflict: "trade_id" }
        )
        if (postErr) {
          console.error("posts upsert:", postErr)
          showMutationLimitOrError(postErr, "Post Failed")
          throw new Error(handleSupabaseError(postErr))
        }
      } else {
        const { error: delErr } = await supabase
          .from("posts")
          .delete()
          .eq("trade_id", existingTrade.id)
        if (delErr) console.error("posts delete:", delErr)
      }

      if (existingTrade.is_public !== isPublic) {
        await syncTradeLinkedReelVisibility(
          supabase,
          String(existingTrade.id),
          isPublic
        )
        patchLinkedTradeVisibilityInSessions(
          userId,
          String(existingTrade.id),
          isPublic
        )
        notifyTradeVisibilityChanged({
          tradeId: String(existingTrade.id),
          userId,
          isPublic,
        })
      }

      const replayError = await syncTradeReplayAfterSave(
        userId,
        String(existingTrade.id),
        reelFileAtSubmit,
        report
      )
      if (replayError) {
        showBlockingFeedback(
          persistentError(
            "Clip Upload Failed",
            `Trade saved, but replay could not be updated: ${replayError}`
          )
        )
      }

      void refreshPlanAndAccountLock()
      setCommunityPreviewOpen(false)
      onSave?.()
      onClose?.()
      toast.success(feedbackToast.tradeSaved())
      notifyGettingStartedChecklistMaybeCompleted()
      if (redirectToProfileAfterFirstPublic) {
        const { data: navProfile } = await supabase
          .from("profiles")
          .select("username")
          .eq("id", userId)
          .maybeSingle()
        router.push(
          `${profilePath({
            id: userId,
            username: navProfile?.username,
          })}?trade=${encodeURIComponent(String(existingTrade.id))}`
        )
      }
      releaseSubmit()
      return
    }

    const now = new Date()

    devLog("FINAL SAVED DATE:", now.toISOString())

    const parsedTrade = {
      pnl: pnl ? Number(pnl) : null,
      entry_price: entryPrice ? Number(entryPrice) : null,
      exit_price: exitPrice ? Number(exitPrice) : null,
      contracts: contracts ? Number(contracts) : null,
      points: hasStoredTradePoints(points) ? Number(points) : null,
      rr: parseOptionalRr(rr),
    }

    const selectedDate = entryDate
    devLog("Saving trade_date:", selectedDate)

    const tradeData = {
      ticker,
      direction,
      pnl: parsedTrade.pnl,
      rr: parsedTrade.rr,
      points: parsedTrade.points,
      contracts: parsedTrade.contracts,
      dollar_risk: parsedPlannedDollarRisk,
      session: sessionToSave,
      notes: confluences || null,
      public_description: publicDescription,
      image_url: screenshotUrl,
      image_display_mode: screenshotDisplayMode,
      account_name: rowAcct.name,
      account_size: rowAcct.size,
      account_id: rowAcct.id,
      mode: rowAcct.mode,
      account_category: rowAcct.category ?? null,
      account_type: rowAcct.type,
      trade_mode: tradeMode,
      source_account_id:
        tradeMode === "copy_traded" ? copySourceAccountId || rowAcct.id : null,
      copied_account_ids:
        tradeMode === "copy_traded"
          ? copyDestinationAccountIds.filter(
              (id) => id && id !== (copySourceAccountId || rowAcct.id)
            )
          : [],
      strategy: resolveStrategyForSave(),
      user_id: userId,
      created_at: now.toISOString(),
      date: now.toISOString(),
      trade_date: selectedDate,
      entry_price: parsedTrade.entry_price,
      exit_price: parsedTrade.exit_price,
      entry_time: buildDateTime(entryDate, entryTime),
      exit_time: buildDateTime(exitDate, exitTime),
      psychology_notes: psychologyVal,
      trade_type: tradeTypeToSave,
      confidence: confidence ? Number(confidence) : null,
      emotion: emotionToSave,
      followed_plan: followedPlan,
      mistake_type: mistakeType || null,
      market_condition: marketToSave,
      news_event: newsEvent,
      timeframe: timeframeToSave,
      is_public: isPublic,
      max_rr_reached: maxRrForInsert,
      realized_rr: realizedRrForSave,
      full_tp: fullTp,
      early_exit: earlyExit,
      exit_rr: exitRrForSave,
      ...(createAsUnreviewed ? { reviewed: false } : {}),
    }

    const profileRowForInsert = planProfile ?? contextProfile
    const insertGate = await assertAccountAllowsTradeWrites(
      supabase,
      userId,
      rowAcct.id,
      profileRowForInsert,
      isProActiveForTradeSlots(profileRowForInsert) ? true : false
    )
    if (!insertGate.ok) {
      showMutationLimitOrError({ message: insertGate.message }, "Save Failed")
      throw new Error(insertGate.message)
    }

    const { data: newTradeData, error } = await supabase
      .from("trades")
      .insert([tradeData])
      .select("id")
      .single()

    if (error) {
      console.error("Trade insert error:", error)
      showMutationLimitOrError(error, "Save Failed")
      throw new Error(handleSupabaseError(error))
    }

    if (newTradeData?.id) {
      const fullRow =
        (await rpcTradeOwnerRead(supabase, String(newTradeData.id))) ?? {
          ...tradeData,
          id: newTradeData.id,
        }
      prependTradeInCache(userId, fullRow)
      devLog("[InputTradeForm] trade created", {
        tradeId: newTradeData.id,
        isPublic,
      })
    }

    if (isPublic && newTradeData) {
      const { error: postError } = await supabase.from("posts").insert([
        {
          user_id: userId,
          trade_id: newTradeData.id,
          image_url: screenshotUrl,
          pnl: parsedPnl,
          rr: parsedRR,
          caption: confluences,
        },
      ])
      if (postError) {
        console.error("Post insert error:", postError)
        showMutationLimitOrError(postError, "Post Failed")
        throw new Error(handleSupabaseError(postError))
      }

      const replayError = await syncTradeReplayAfterSave(
        userId,
        String(newTradeData.id),
        reelFileAtSubmit,
        report
      )
      if (replayError) {
        showBlockingFeedback(
          persistentError(
            "Clip Upload Failed",
            `Trade posted, but replay could not be uploaded: ${replayError}`
          )
        )
      }

      promptPostTradeReflectionAfterCreate(String(newTradeData.id), true)
      return
    }

    if (newTradeData?.id) {
      const replayErrorPrivate = await syncTradeReplayAfterSave(
        userId,
        String(newTradeData.id),
        reelFileAtSubmit,
        report
      )
      if (replayErrorPrivate) {
        showBlockingFeedback(
          persistentError(
            "Clip Upload Failed",
            `Trade saved, but replay could not be uploaded: ${replayErrorPrivate}`
          )
        )
      }
    }

    if (newTradeData?.id) {
      promptPostTradeReflectionAfterCreate(String(newTradeData.id), false)
      return
    }

    void refreshPlanAndAccountLock()
    setCommunityPreviewOpen(false)
    resetCreateForm()
    onSave?.()
    toast.success(feedbackToast.tradeSaved())
    notifyGettingStartedChecklistMaybeCompleted()
    releaseSubmit()
        },
      })
    } catch {
      // Upload overlay handles retry/cancel.
    } finally {
      releaseSubmit()
    }
  }

  async function handlePublicToggle() {
    const nextIsPublic = !isPublic
    setIsPublic(nextIsPublic)
  }

  function selectTradeImage(file: File | undefined) {
    imageCrop.handleFileSelected(file)
  }

  function handleCropCancel() {
    imageCrop.handleCropCancel()
  }

  function handleCropSave(cropped: File) {
    if (imageCrop.cropSourceFile) {
      screenshotSourceRef.current = imageCrop.cropSourceFile
    }
    setRemoveScreenshot(false)
    setScreenshotDisplayMode(DEFAULT_TRADE_SCREENSHOT_DISPLAY_MODE)
    imageCrop.handleCropSave(cropped)
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault()
    selectTradeImage(e.dataTransfer.files[0])
  }

  function handleClickUpload() {
    fileInputRef.current?.click()
  }

  async function ensureScreenshotSourceFile(): Promise<File | null> {
    if (screenshotSourceRef.current) return screenshotSourceRef.current
    if (image) {
      screenshotSourceRef.current = image
      return image
    }
    const existingUrl =
      existingTrade?.image_url != null
        ? postImageSrc(existingTrade.image_url)
        : null
    if (!existingUrl) return null
    const file = await fetchImageUrlAsFile(existingUrl, "trade-screenshot.jpg")
    screenshotSourceRef.current = file
    return file
  }

  function applyScreenshotDisplayMode(mode: TradeScreenshotDisplayMode) {
    if (screenshotModeBusy || submitting) return
    setScreenshotDisplayMode(mode)
    setRemoveScreenshot(false)
  }

  async function handleAdjustExistingScreenshot() {
    if (screenshotModeBusy || submitting) return
    setScreenshotModeBusy(true)
    try {
      const source = await ensureScreenshotSourceFile()
      if (!source) {
        showBlockingFeedback(
          persistentError(
            "Screenshot Unavailable",
            "Could not load the current screenshot."
          )
        )
        return
      }
      imageCrop.handleFileSelected(source)
    } catch {
      showBlockingFeedback(
        persistentError(
          "Adjust Failed",
          "Could not open the screenshot editor."
        )
      )
    } finally {
      setScreenshotModeBusy(false)
    }
  }

  function handleRemoveScreenshot() {
    setImage(null)
    setRemoveScreenshot(true)
    setScreenshotDisplayMode(DEFAULT_TRADE_SCREENSHOT_DISPLAY_MODE)
    screenshotSourceRef.current = null
    imageCrop.resetFileInput()
  }

  function handleUploadCsvGuardClick() {
    if (!onUploadCsvClick) return
    if (csvImportBlocked) {
      if (!presentLimit("csv_import_cooldown")) {
        showBlockingFeedback(
          feedbackPresets.csvSubscriptionLimit(csvDaysUntilNextImport ?? undefined)
        )
      }
      return
    }
    // Mobile Safari requires file input activation in the same user gesture — no await before click().
    onUploadCsvClick()
  }

  async function handleCsvManualImport() {
    if (csvImportingRef.current || csvImporting) return
    if (!selectedAccount) {
      showBlockingFeedback(
        feedbackPresets.importFailed(
          "Please create or select an account before importing trades."
        )
      )
      return
    }

    csvImportingRef.current = true
    setCsvImporting(true)

    try {
      if (!userId) {
        showBlockingFeedback(feedbackPresets.importFailed("Please log in first."))
        return
      }

      const rateLimit = await consumeAppRateLimit("csv_import")
      if (!rateLimit.ok) {
        showBlockingFeedback(feedbackPresets.importFailed(rateLimit.message))
        return
      }

      if (csvTradesHaveFutureDate(parsedTrades)) {
        showBlockingFeedback(feedbackPresets.csvImportFutureTradeDate())
        return
      }

      const { error } = await insertCsvTradesWithAccount(supabase, parsedTrades, {
        id: selectedAccount.id,
        name: selectedAccount.name,
        size: selectedAccount.size,
        mode: selectedAccount.mode,
        category: selectedAccount.category ?? null,
      })

      if (error) {
        console.error(error)
        if (!fromError(error)) {
          showBlockingFeedback(feedbackPresets.importFailed(handleSupabaseError(error)))
        }
        return
      }

      showBlockingFeedback(feedbackPresets.importSuccess(parsedTrades.length))
      notifyGettingStartedChecklistMaybeCompleted()

      const { error: flagErr } = await markProfileCsvImportUsed(supabase, userId)
      if (flagErr) {
        console.error("markProfileCsvImportUsed:", flagErr)
      }

      onParsedTradesClear?.()
      setSelectedAccount(null)
      invalidateTradesCache(userId)
    } catch (err) {
      console.error(err)
      showMutationLimitOrError(err, "Import Failed")
    } finally {
      csvImportingRef.current = false
      setCsvImporting(false)
    }
  }

  async function toggleAccount(account: { id: string; is_active?: boolean }) {
    if (togglingAccountId) return
    setTogglingAccountId(account.id)
    const currentlyActive = account.is_active !== false
    const nextActive = !currentlyActive

    const { error } = await supabase
      .from("accounts")
      .update({ is_active: nextActive })
      .eq("id", account.id)

    if (error) {
      console.error(error)
      showMutationLimitOrError(error, "Save Failed")
      setTogglingAccountId(null)
      return
    }

    setAccounts((prev) =>
      prev.map((a) =>
        String(a.id) === String(account.id)
          ? { ...a, is_active: nextActive }
          : a
      )
    )

    if (selectedAccount && String(selectedAccount.id) === String(account.id)) {
      if (!nextActive) {
        setSelectedAccount(null)
      } else {
        setSelectedAccount({ ...selectedAccount, is_active: true })
      }
    }
    setTogglingAccountId(null)
  }

  async function handleCreateAccountSave(newAccount: CreateAccountSavePayload) {
    if (creatingAccountRef.current || creatingAccount) return

    creatingAccountRef.current = true
    setCreatingAccount(true)

    try {
    if (!userId) return

    const profile = planProfile ?? contextProfile

    const gate = await assertCanCreateTradingAccount(
      supabase,
      userId,
      profile,
      knownTraxProActiveForPreflight(access)
    )
    if (!gate.ok) {
      showBlockingFeedback(feedbackPresets.accountLimit())
      return
    }

    const sizeGate = assertRequiredAccountValue(newAccount.size)
    if (!sizeGate.ok) {
      showBlockingFeedback(persistentError("Account Value Required", sizeGate.message))
      return
    }

    const { data, error } = await supabase
      .from("accounts")
      .insert([
        {
          user_id: userId,
          name: newAccount.name,
          account_size: sizeGate.value,
          account_number: newAccount.id,
          category: newAccount.category,
          mode: newAccount.mode,
          is_active: true,
          can_add_trades: true,

          consistency: newAccount.rules?.consistency ?? null,
          max_drawdown: newAccount.rules?.maxDrawdown ?? null,
          daily_drawdown: newAccount.rules?.dailyDrawdown ?? null,
          profit_target: newAccount.rules?.profitTarget ?? null,
          winning_days: newAccount.rules?.winningDays ?? null,
          winning_day_threshold: newAccount.rules?.winningDayThreshold ?? null,
        },
      ])
      .select()
      .single()

    if (error) {
      console.error(error)
      showMutationLimitOrError(error, "Save Failed")
      return
    }

    if (!data) return

    const purchaseExpense = await syncPropFirmAccountPurchaseExpense(
      supabase,
      userId,
      String(data.id),
      {
        name: newAccount.name,
        category: newAccount.category,
        mode: newAccount.mode,
        purchaseCost: newAccount.purchaseCost,
        datePaid: newAccount.purchaseDate,
      }
    )
    if (!purchaseExpense.ok) {
      showBlockingFeedback(
        persistentError(
          "Purchase Cost Not Saved",
          "Account saved, but the purchase cost was not recorded. Edit the account and save again."
        )
      )
    }

    upsertAccountInCache(userId, data)

    setAccounts((prev) => [
      ...prev,
      {
        name: data.name,
        size: data.account_size,
        id: data.id,
        account_number: data.account_number ?? null,
        mode: data.mode,
        category: data.category,
        is_active: data.is_active !== false,
        can_add_trades: data.can_add_trades !== false,
        note: data.note ?? "",
      },
    ])

    setSelectedAccount({
      name: data.name,
      size: data.account_size,
      id: data.id,
      account_number: data.account_number ?? null,
      mode: data.mode,
      category: data.category,
      is_active: data.is_active !== false,
      can_add_trades: data.can_add_trades !== false,
      note: data.note ?? "",
    })

    setShowCreateModal(false)
    void refreshPlanAndAccountLock()
    } finally {
      creatingAccountRef.current = false
      setCreatingAccount(false)
    }
  }

  const entryDateTime = entryTime ? buildDateTime(entryDate, entryTime) : null
  const exitDateTime = exitTime ? buildDateTime(exitDate, exitTime) : null
  const duration = getTradeFormDuration(entryDateTime, exitDateTime)
  const invalidTimeRange =
    entryTime &&
    exitTime &&
    isExitBeforeEntry(entryDate, entryTime, exitDate, exitTime)

  const invalidFutureDate = tradeFormHasFutureDate({ entryDate, exitDate })

  function handleEntryDateChange(nextEntryDate: string) {
    if (isDateAfterToday(nextEntryDate)) {
      showBlockingFeedback(feedbackPresets.invalidTradeDate())
    }
    setEntryDate((prevEntry) => {
      setExitDate((prevExit) => (prevExit === prevEntry ? nextEntryDate : prevExit))
      return nextEntryDate
    })
  }

  function handleExitDateChange(nextExitDate: string) {
    if (isDateAfterToday(nextExitDate)) {
      showBlockingFeedback(feedbackPresets.invalidTradeDate())
    }
    setExitDate(nextExitDate)
  }

  useEffect(() => {
    if (sessionManuallySet || !entryDateTime) return
    const detected = getSessionFromDate(entryDateTime)
    if (
      detected &&
      (session === "" ||
        session === "NY" ||
        session === DEFAULT_TRADING_SESSION)
    ) {
      setSession(detected)
    }
  }, [entryDateTime, session, sessionManuallySet])

  const fieldLabelClass = TRADE_FIELD_LABEL_CLASS

  const communityPreviewImageUrl = useMemo(() => {
    if (removeScreenshot) return null
    if (screenshotPreviewUrl) return screenshotPreviewUrl
    if (existingTrade?.image_url) {
      return postImageSrc(existingTrade.image_url)
    }
    return null
  }, [removeScreenshot, screenshotPreviewUrl, existingTrade?.image_url])

  const editScreenshotPreviewSrc = useMemo(() => {
    if (!isEditMode || removeScreenshot) return null
    if (screenshotPreviewUrl) return screenshotPreviewUrl
    if (existingTrade?.image_url) {
      return postImageSrc(existingTrade.image_url)
    }
    return null
  }, [
    isEditMode,
    removeScreenshot,
    screenshotPreviewUrl,
    existingTrade?.image_url,
  ])

  const editScreenshotHasImage = Boolean(editScreenshotPreviewSrc)

  const communityPreviewPost = useMemo(() => {
    if (!userId) return null
    const previewEntryTime = entryTime
      ? buildDateTime(entryDate, entryTime)
      : null
    const previewExitTime = exitTime
      ? buildDateTime(exitDate, exitTime)
      : null
    return buildCommunitySharePreviewPost({
      userId,
      username: String(planProfile?.username ?? "").trim() || "User",
      avatarUrl: planProfile?.avatar_url ?? null,
      pnl,
      rr,
      points,
      ticker,
      direction,
      accountMode: selectedAccount?.mode,
      accountType:
        selectedAccount?.account_type ??
        existingTrade?.account_type ??
        existingTrade?.mode,
      lockedAccountType: planProfile?.locked_account_type,
      isPro,
      publicDescription,
      imageUrl: communityPreviewImageUrl,
      entryTime: previewEntryTime,
      exitTime: previewExitTime,
      entryPrice: entryPrice.trim() === "" ? null : entryPrice,
      exitPrice: exitPrice.trim() === "" ? null : exitPrice,
      tradeDate: entryDate,
      attachedReel: pendingReelFile ? true : attachedReel,
    })
  }, [
    userId,
    planProfile?.username,
    planProfile?.avatar_url,
    planProfile?.locked_account_type,
    pnl,
    rr,
    points,
    ticker,
    direction,
    selectedAccount,
    existingTrade?.account_type,
    existingTrade?.mode,
    isPro,
    publicDescription,
    communityPreviewImageUrl,
    entryDate,
    entryTime,
    exitDate,
    exitTime,
    entryPrice,
    exitPrice,
    pendingReelFile,
    attachedReel,
  ])

  const communityPreviewUser = useMemo(
    () => (userId ? { id: userId } : null),
    [userId]
  )

  const tradeTimeframeOptions = TRADE_TIMEFRAME_OPTIONS

  /** Native iOS only — match heights in the existing two-row quick-action section. */
  const nativeQuickActionControlClass =
    "inline-flex h-10 items-center justify-center rounded-lg px-3 text-sm font-medium leading-none transition disabled:cursor-not-allowed disabled:opacity-60"
  const nativeAccountTriggerClass =
    "flex h-10 w-full min-w-0 cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#0f172a] px-2.5 text-left text-sm font-medium leading-none text-white transition-colors hover:bg-[#1e293b] focus:outline-none focus:ring-2 focus:ring-blue-500/40"

  const tradeEntryAccountTriggerClass = isNativeIos
    ? nativeAccountTriggerClass
    : TRADE_ENTRY_V2_ACCOUNT_TRIGGER_CLASS
  const tradeEntryToolbarSecondaryClass =
    "tt-v2-btn-secondary shrink-0 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-55"
  const tradeEntryToolbarSettingsClass =
    "tt-v2-btn-ghost inline-flex h-[var(--tt-control-height)] w-[var(--tt-control-height)] shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)]"
  const mobileQuickTradeClass = isNativeIos
    ? `${nativeQuickActionControlClass} shrink-0 border border-blue-500/30 bg-blue-500/10 text-blue-100 hover:bg-blue-500/20`
    : `${tradeEntryToolbarSecondaryClass} flex-1 min-w-0`
  const mobileCsvButtonClass = isNativeIos
    ? `${nativeQuickActionControlClass} shrink-0 flex-1 bg-blue-500 text-white hover:bg-blue-600 disabled:hover:bg-blue-500`
    : `${tradeEntryToolbarSecondaryClass} relative flex-1 min-w-0`
  const mobileSettingsButtonClass = isNativeIos
    ? "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1f2937]"
    : tradeEntryToolbarSettingsClass

  const saveTradeDisabled =
    submitting ||
    viewOnlyEditBlocked ||
    invalidFutureDate ||
    (!isEditMode && isPublic && !communityPreviewPost)

  const saveTradeLabel = isEditMode
    ? "Save changes"
    : isPublic
      ? "Preview Post"
      : "Save Trade"

  function handleSaveTradeClick() {
    if (isEditMode || !isPublic) {
      void handleSubmit()
      return
    }
    setCommunityPreviewOpen(true)
  }

  const essentialsSaveButtonClass =
    "tt-trade-entry-v2-save tt-trade-entry-v2-essentials-save-btn rounded-lg disabled:cursor-not-allowed"
  const bottomSaveButtonClass =
    "tt-trade-entry-v2-save tt-mobile-web-form-submit w-full rounded-lg py-3 text-base font-semibold max-lg:text-lg disabled:cursor-not-allowed"

  const formBody = (
    <div className="tt-trade-entry-v2-form-stack">
        <div className="min-w-0 w-full">
        <div className="flex flex-col gap-[var(--tt-trade-entry-v2-stack-gap,0.5rem)] lg:hidden">
          <div className="flex items-center gap-[var(--tt-trade-entry-v2-stack-gap,0.5rem)]">
            <TradeAccountPicker
              className="min-w-0 flex-1 md:flex-none"
              triggerClassName={tradeEntryAccountTriggerClass}
              portalMenuClassName={
                isNativeIos ? undefined : TRADE_ENTRY_V2_PORTAL_MENU_CLASS
              }
              accounts={pickerAccounts}
              isPro={isPro}
              copyGroups={copyGroups}
              selectedAccount={selectedAccount}
              selectedCopyGroupId={selectedCopyGroupId}
              onSelect={setSelectedAccount}
              onSelectCopyGroup={setSelectedCopyGroupId}
              onOpenCreate={() => setShowCreateModal(true)}
              disableCreate={accountFieldsLocked}
              showExternalCreateButton={false}
              accountScope={accountPickerScope}
            />
            {!isEditMode && onQuickInputClick ? (
              <button
                type="button"
                onClick={onQuickInputClick}
                className={mobileQuickTradeClass}
              >
                Quick Trade
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className={mobileSettingsButtonClass}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)]" aria-hidden />
            </button>
          </div>
          {!isEditMode ? (
            <div className="flex flex-wrap gap-[var(--tt-trade-entry-v2-stack-gap,0.5rem)]">
              <button
                type="button"
                onClick={handleUploadCsvGuardClick}
                disabled={!onUploadCsvClick || csvLoading || csvImportBlocked}
                className={
                  isNativeIos
                    ? `${nativeQuickActionControlClass} shrink-0 flex-1 bg-blue-500 text-white`
                    : `${tradeEntryToolbarSecondaryClass} flex-1 min-w-0`
                }
              >
                Upload CSV
              </button>
              <button
                type="button"
                onClick={onReviewCsvClick}
                disabled={!onReviewCsvClick}
                className={
                  isNativeIos
                    ? `${mobileCsvButtonClass} relative`
                    : `${tradeEntryToolbarSecondaryClass} relative flex-1 min-w-0`
                }
              >
                Review CSV
                {reviewCount > 0 ? (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full text-[10px] px-1.5 py-0.5">
                    {reviewCount > 99 ? "99+" : reviewCount}
                  </span>
                ) : null}
              </button>
            </div>
          ) : null}
          {!isEditMode && parsedTrades.length > 0 && !csvDiagnostics ? (
            <button
              type="button"
              onClick={() => void handleCsvManualImport()}
              disabled={!selectedAccount || csvImporting}
              className={`w-full px-4 py-2 rounded text-sm disabled:cursor-not-allowed disabled:opacity-50 ${
                selectedAccount
                  ? "bg-green-500/20 text-green-400"
                  : "bg-gray-700 text-gray-400 cursor-not-allowed"
              }`}
            >
              {csvImporting
                ? "Importing…"
                : `Import ${parsedTrades.length}`}
            </button>
          ) : null}
        </div>

        <div className="tt-trade-entry-v2-toolbar hidden md:flex">
          <div className="tt-trade-entry-v2-toolbar-group">
            <div className="tt-trade-entry-v2-toolbar-cluster">
            <TradeAccountPicker
              className="tt-trade-entry-v2-toolbar-account shrink-0"
              triggerClassName={tradeEntryAccountTriggerClass}
              portalMenuClassName={TRADE_ENTRY_V2_PORTAL_MENU_CLASS}
              accounts={pickerAccounts}
              isPro={isPro}
              copyGroups={copyGroups}
              selectedAccount={selectedAccount}
              selectedCopyGroupId={selectedCopyGroupId}
              onSelect={setSelectedAccount}
              onSelectCopyGroup={setSelectedCopyGroupId}
              onOpenCreate={() => setShowCreateModal(true)}
              disableCreate={accountFieldsLocked}
              showExternalCreateButton={false}
              accountScope={accountPickerScope}
            />

            {!isEditMode && onQuickInputClick ? (
              <button
                type="button"
                onClick={onQuickInputClick}
                className={tradeEntryToolbarSecondaryClass}
              >
                Quick Trade
              </button>
            ) : null}

            {!isEditMode ? (
              <>
                <button
                  type="button"
                  onClick={handleUploadCsvGuardClick}
                  disabled={!onUploadCsvClick || csvLoading || csvImportBlocked}
                  className={tradeEntryToolbarSecondaryClass}
                >
                  Upload CSV
                </button>

                {parsedTrades.length > 0 && !csvDiagnostics ? (
                  <button
                    type="button"
                    onClick={() => void handleCsvManualImport()}
                    disabled={!selectedAccount || csvImporting}
                    className={`px-4 py-2 rounded disabled:cursor-not-allowed disabled:opacity-50 ${
                      selectedAccount
                        ? "bg-green-500/20 text-green-400"
                        : "bg-gray-700 text-gray-400 cursor-not-allowed"
                    }`}
                  >
                    {csvImporting
                      ? "Importing…"
                      : `Import ${parsedTrades.length}`}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={onReviewCsvClick}
                  disabled={!onReviewCsvClick}
                  className={`${tradeEntryToolbarSecondaryClass} relative`}
                >
                  Review CSV
                  {reviewCount > 0 ? (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full text-[10px] px-1.5 py-0.5">
                      {reviewCount > 99 ? "99+" : reviewCount}
                    </span>
                  ) : null}
                </button>
              </>
            ) : null}
            </div>
          </div>

          <div className="tt-trade-entry-v2-toolbar-actions-end flex items-center gap-[var(--tt-trade-entry-v2-stack-gap,0.5rem)]">
            <button
              type="button"
              tabIndex={27}
              disabled={saveTradeDisabled}
              onClick={handleSaveTradeClick}
              className={essentialsSaveButtonClass}
            >
              {saveTradeLabel}
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className={tradeEntryToolbarSettingsClass}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4 shrink-0 text-[color:var(--tt-text-secondary)]" aria-hidden />
            </button>
          </div>
        </div>
        </div>

      {csvUnrecognized && parsedTrades.length === 0 ? (
        <CsvImportUnsupportedBanner brokerHint={csvBrokerHint} />
      ) : null}

      {csvDiagnostics ? (
        <CsvImportDiagnosticsPanel
          diagnostics={csvDiagnostics}
          csvFile={csvSupportFile}
          brokerName={csvBrokerHint ?? csvDiagnostics.formatLabel}
          importedRowCount={
            csvDataRowCount > 0 ? csvDataRowCount : parsedTrades.length
          }
          importableRowCount={parsedTrades.length}
          canImport={Boolean(selectedAccount)}
          importDisabledHint="Select an account above before importing."
          importing={csvImporting}
          onImportRows={handleCsvManualImport}
        />
      ) : null}

      <div data-tt-trade-entry-v2 className="tt-trade-entry-v2-form-stack min-w-0">
        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Essentials</h3>
          <div className="tt-trade-entry-v2-essentials-grid">
            <div className="min-w-0">
              <label className={fieldLabelClass}>Symbol / Ticker</label>
              <input
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                placeholder="e.g. MNQ, ES, AAPL"
                tabIndex={2}
                value={ticker}
                onChange={(e) => setTicker(e.target.value.toUpperCase())}
                className={TRADE_FIELD_CONTROL_CLASS}
              />
            </div>
            <div className="min-w-0">
              <label className={fieldLabelClass}>Direction</label>
              <CustomSelect
                tabIndex={4}
                value={direction}
                onChange={setDirection}
                triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
                options={[
                  { label: "Long", value: "Long" },
                  { label: "Short", value: "Short" },
                ]}
              />
            </div>
            <div className="tt-trade-entry-v2-pnl min-w-0">
              <label className={fieldLabelClass}>P&amp;L</label>
              <TradeFormCurrencyInput
                value={pnl}
                onChange={setPnl}
                allowNegative
                onDecimalError={setDecimalError}
                tabIndex={1}
                inputClassName={TRADE_FIELD_CURRENCY_CONTROL_CLASS}
              />
            </div>
            <div className="tt-trade-entry-v2-essentials-save">
              <button
                type="button"
                tabIndex={27}
                disabled={saveTradeDisabled}
                onClick={handleSaveTradeClick}
                className={essentialsSaveButtonClass}
              >
                {saveTradeLabel}
              </button>
            </div>
          </div>
          {decimalError ? (
            <p
              className="tt-mobile-web-field-error mt-2 text-xs text-red-400"
              role="alert"
            >
              {decimalError}
            </p>
          ) : null}
        </div>

        <div className="tt-trade-entry-v2-columns">
        <div className="tt-trade-entry-v2-column">
        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Trade details</h3>
          <div className="space-y-2">
          {tradeMode === "copy_traded" ? (
            <div className="space-y-3 rounded-lg border border-violet-500/20 bg-violet-500/5 p-3">
              <div>
                <label className={fieldLabelClass}>Source Account</label>
                <CustomSelect
                  menuClassName={TRADE_ENTRY_V2_PORTAL_MENU_CLASS}
                  triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
                  value={copySourceAccountId}
                  onChange={(value) => {
                    const next = String(value ?? "")
                    setCopySourceAccountId(next)
                    setCopyDestinationAccountIds((prev) =>
                      prev.filter((id) => id !== next)
                    )
                    const matched = accounts.find(
                      (account) => String(account.id) === next
                    )
                    if (matched) {
                      setSelectedAccount(matched)
                      setSelectedCopyGroupId(null)
                    }
                  }}
                  options={[
                    { value: "", label: "Select source account" },
                    ...pickerAccounts.map((account) => ({
                      value: String(account.id),
                      label: formatTradingAccountSelectorLabel(account),
                    })),
                  ]}
                />
              </div>
              <div>
                <p className={fieldLabelClass}>Copied Accounts</p>
                <div className="mt-1 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2">
                  {pickerAccounts.filter(
                    (account) => String(account.id) !== copySourceAccountId
                  ).length === 0 ? (
                    <p className="px-1 py-2 text-xs text-gray-400">
                      Add another account to copy this trade to.
                    </p>
                  ) : (
                    pickerAccounts
                      .filter(
                        (account) => String(account.id) !== copySourceAccountId
                      )
                      .map((account) => {
                        const id = String(account.id)
                        const checked = copyDestinationAccountIds.includes(id)
                        return (
                          <label
                            key={id}
                            className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setCopyDestinationAccountIds((prev) =>
                                  checked
                                    ? prev.filter((value) => value !== id)
                                    : [...prev, id]
                                )
                              }}
                              className="rounded border-white/20 bg-transparent"
                            />
                            <span className="min-w-0 truncate">
                              {formatTradingAccountSelectorLabel(account)}
                            </span>
                          </label>
                        )
                      })
                  )}
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <label className={fieldLabelClass}>Strategy Used</label>
            <input
              type="text"
              placeholder="e.g. Breakout, Liquidity Sweep"
              tabIndex={3}
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              list={strategySuggestions?.length ? strategyDatalistId : undefined}
              className={TRADE_FIELD_CONTROL_CLASS}
            />
            {strategySuggestions?.length ? (
              <datalist id={strategyDatalistId}>
                {strategySuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            ) : null}
          </div>

          <div>
            <label className={fieldLabelClass}>Session</label>
            <CustomSelect
              tabIndex={5}
              value={session}
              onChange={(val) => {
                setSessionManuallySet(true)
                setSession(val)
              }}
              triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
              options={[
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.nyAM),
                  value: TRADING_SESSION_LABELS.nyAM,
                },
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.nyLunch),
                  value: TRADING_SESSION_LABELS.nyLunch,
                },
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.nyPM),
                  value: TRADING_SESSION_LABELS.nyPM,
                },
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.london),
                  value: TRADING_SESSION_LABELS.london,
                },
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.asia),
                  value: TRADING_SESSION_LABELS.asia,
                },
                {
                  label: tradingSessionDisplayName(TRADING_SESSION_LABELS.after),
                  value: TRADING_SESSION_LABELS.after,
                },
              ]}
            />
          </div>

          {(() => {
            const parsedPnlPreview =
              parseFloat(String(pnl).replace(/,/g, "")) || 0
            const showMaxRr = earlyExit || parsedPnlPreview <= 0
            const entryPreview =
              entryPrice.trim() === "" ? null : Number(entryPrice)
            const exitPreview =
              exitPrice.trim() === "" ? null : Number(exitPrice)
            const needsExitRr =
              earlyExit &&
              parsedPnlPreview > 0 &&
              !canComputeRealizedRrFromPricesAndPlan({
                points,
                rr: parseOptionalRr(rr),
                direction,
                entry_price: entryPreview,
                exit_price: exitPreview,
              })

            return (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <label className={fieldLabelClass}>
                      Targeted Risk/Reward
                      <span className={TRADE_ENTRY_REQUIRED_MARK_CLASS}> *</span>
                    </label>
                    <input
                      placeholder="e.g. 2.5"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      tabIndex={6}
                      value={rr}
                      onChange={(e) =>
                        handleTradeNumericInput(e.target.value, setRR, {
                          allowDecimal: true,
                          onDecimalError: setDecimalError,
                        })
                      }
                      className={TRADE_FIELD_CONTROL_CLASS}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className={fieldLabelClass}>
                      Points Targeted
                      <span className={TRADE_ENTRY_REQUIRED_MARK_CLASS}> *</span>
                    </label>
                    <input
                      placeholder="e.g. 15.5"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      tabIndex={7}
                      value={getTradeFormCurrencyInputDisplayValue(points)}
                      onChange={(e) =>
                        handleTradeNumericInput(e.target.value, setPoints, {
                          allowDecimal: true,
                          allowNegative: false,
                          onDecimalError: setDecimalError,
                        })
                      }
                      className={TRADE_FIELD_CONTROL_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 items-start gap-x-3 gap-y-2">
                  <div className="min-w-0 space-y-1.5">
                    <label className={TRADE_FIELD_CHECKBOX_LABEL_CLASS}>
                      <input
                        type="checkbox"
                        checked={fullTp}
                        onChange={(e) => {
                          const on = e.target.checked
                          setFullTp(on)
                          if (on) setEarlyExit(false)
                        }}
                        className={TRADE_FIELD_CHECKBOX_INPUT_CLASS}
                      />
                      Full TP?
                    </label>
                    <label className={TRADE_FIELD_CHECKBOX_LABEL_CLASS}>
                      <input
                        type="checkbox"
                        checked={earlyExit}
                        onChange={(e) => {
                          const on = e.target.checked
                          setEarlyExit(on)
                          if (on) setFullTp(false)
                        }}
                        className={TRADE_FIELD_CHECKBOX_INPUT_CLASS}
                      />
                      Early Exit?
                    </label>
                    {needsExitRr ? (
                      <div className="pt-1">
                        <label className={fieldLabelClass}>
                          Exit R:R
                          <span className={TRADE_ENTRY_REQUIRED_MARK_CLASS}> *</span>
                        </label>
                        <input
                          placeholder="e.g. 1.0"
                          type="text"
                          value={exitRr}
                          onChange={(e) =>
                            handleTradeNumericInput(e.target.value, setExitRr, {
                              allowDecimal: true,
                              onDecimalError: setDecimalError,
                            })
                          }
                          className={TRADE_FIELD_CONTROL_CLASS}
                        />
                        <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                          Realized R:R at exit when prices cannot derive it.
                        </p>
                      </div>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    {showMaxRr ? (
                      <div>
                        <label className={fieldLabelClass}>
                          Max R:R Reached
                          <span className={TRADE_ENTRY_REQUIRED_MARK_CLASS}> *</span>
                        </label>
                        <input
                          placeholder="e.g. 1.5"
                          type="text"
                          value={maxRrReached}
                          onChange={(e) =>
                            handleTradeNumericInput(
                              e.target.value,
                              setMaxRrReached,
                              {
                                allowDecimal: true,
                                onDecimalError: setDecimalError,
                              }
                            )
                          }
                          className={TRADE_FIELD_CONTROL_CLASS}
                        />
                        <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">
                          Highest R:R reached during the trade.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )
          })()}

          <div>
            <label className={fieldLabelClass}>Contracts</label>
            <input
              placeholder="e.g. 4"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              tabIndex={8}
              value={formatWithCommas(contracts)}
              onChange={(e) =>
                handleTradeNumericInput(e.target.value, setContracts, {
                  onDecimalError: setDecimalError,
                })
              }
              className={TRADE_FIELD_CONTROL_CLASS}
            />
          </div>

          <div>
            <label className={fieldLabelClass}>Planned Risk ($)</label>
            <TradeFormCurrencyInput
              value={plannedDollarRisk}
              onChange={setPlannedDollarRisk}
              onDecimalError={setDecimalError}
              tabIndex={8}
              inputClassName={TRADE_FIELD_CURRENCY_CONTROL_CLASS}
              placeholder="Optional"
            />
          </div>

          <div>
            <label className={fieldLabelClass}>Top Confluences</label>
            <textarea
              placeholder="What confirmations led to this trade?"
              tabIndex={9}
              value={confluences}
              onChange={(e) => setConfluences(e.target.value)}
              className={TRADE_FIELD_TEXTAREA_CLASS}
            />
          </div>

          </div>
        </div>

        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Execution</h3>
          <div className="space-y-2">
          <div className="space-y-2">
            {/* Mobile: prices share a row; sm+ keeps the stacked layout. */}
            <div className="tt-mobile-web-form-stack tt-trade-entry-v2-field-grid grid grid-cols-2 sm:grid-cols-1">
              <div>
                <label className={fieldLabelClass}>Entry Price</label>
                <TradeFormCurrencyInput
                  value={entryPrice}
                  onChange={setEntryPrice}
                  onDecimalError={setDecimalError}
                  tabIndex={10}
                  inputClassName={TRADE_FIELD_CURRENCY_CONTROL_CLASS}
                />
              </div>
              <div>
                <label className={fieldLabelClass}>Exit Price</label>
                <TradeFormCurrencyInput
                  value={exitPrice}
                  onChange={setExitPrice}
                  onDecimalError={setDecimalError}
                  tabIndex={11}
                  inputClassName={TRADE_FIELD_CURRENCY_CONTROL_CLASS}
                />
              </div>
            </div>
            <div className="tt-mobile-web-form-stack tt-trade-entry-v2-field-grid grid grid-cols-2">
              <div>
                <label className={fieldLabelClass} htmlFor="entry-date">
                  Entry Date
                </label>
                <NativeDateInput
                  id="entry-date"
                  tabIndex={12}
                  value={entryDate}
                  onChange={(e) => handleEntryDateChange(e.target.value)}
                  className="tt-date-field--compact mt-0"
                />
              </div>
              <div>
                <label className={fieldLabelClass} htmlFor="entry-time">
                  Entry Time
                </label>
                <NativeTimeInput
                  id="entry-time"
                  tabIndex={13}
                  value={entryTime}
                  onChange={(e) => setEntryTime(e.target.value)}
                  className="mt-0"
                />
              </div>
            </div>
            <div className="tt-mobile-web-form-stack tt-trade-entry-v2-field-grid grid grid-cols-2">
              <div>
                <label className={fieldLabelClass} htmlFor="exit-date">
                  Exit Date
                </label>
                <NativeDateInput
                  id="exit-date"
                  tabIndex={14}
                  value={exitDate}
                  onChange={(e) => handleExitDateChange(e.target.value)}
                  className="tt-date-field--compact mt-0"
                />
              </div>
              <div>
                <label className={fieldLabelClass} htmlFor="exit-time">
                  Exit Time
                </label>
                <NativeTimeInput
                  id="exit-time"
                  tabIndex={15}
                  value={exitTime}
                  onChange={(e) => setExitTime(e.target.value)}
                  className="mt-0"
                />
              </div>
            </div>
            {duration && (
              <p className={TRADE_FIELD_HELPER_CLASS}>
                Duration: {duration}
              </p>
            )}
            {invalidTimeRange && (
              <p className="tt-mobile-web-field-error text-xs text-red-400" role="alert">
                Exit date and time must be after entry date and time
              </p>
            )}
          </div>

          </div>
        </div>
        </div>

        <div className="tt-trade-entry-v2-column">
        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Media</h3>
          <div className="space-y-3">
            <div>
              <label className={fieldLabelClass}>Screenshot</label>
              {isEditMode ? (
                <div className="mt-2 space-y-2">
                  {editScreenshotHasImage ? (
                    <div
                      className="relative max-h-48 overflow-hidden rounded-lg border border-[color:var(--tt-border)]"
                      onDrop={handleDrop}
                      onDragOver={(e) => e.preventDefault()}
                    >
                      <ContentMediaPreview
                        src={editScreenshotPreviewSrc!}
                        preset="trade-thumb"
                        alt="Trade screenshot preview"
                        displayMode={screenshotDisplayMode}
                      />
                      {screenshotModeBusy ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-white">
                          Updating…
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div
                      tabIndex={25}
                      onClick={handleClickUpload}
                      onDrop={handleDrop}
                      onDragOver={(e) => e.preventDefault()}
                      className={TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS}
                    >
                      <span className="flex flex-col items-center gap-1.5 text-center">
                        <ImageIcon className="h-5 w-5 shrink-0 opacity-80" aria-hidden />
                        <span>Upload Screenshot</span>
                      </span>
                    </div>
                  )}

                  {editScreenshotHasImage ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={screenshotModeBusy || submitting}
                        onClick={() => applyScreenshotDisplayMode("fit")}
                        className={`${screenshotDisplayMode === "fit" ? TRADE_FORM_CHIP_SELECTED : TRADE_FORM_CHIP_BASE}`}
                      >
                        Fit
                      </button>
                      <button
                        type="button"
                        disabled={screenshotModeBusy || submitting}
                        onClick={() => applyScreenshotDisplayMode("fill")}
                        className={`${screenshotDisplayMode === "fill" ? TRADE_FORM_CHIP_SELECTED : TRADE_FORM_CHIP_BASE}`}
                      >
                        Fill
                      </button>
                      <button
                        type="button"
                        disabled={screenshotModeBusy || submitting}
                        onClick={() => void handleAdjustExistingScreenshot()}
                        className={TRADE_FORM_CHIP_BASE}
                      >
                        Adjust
                      </button>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {editScreenshotHasImage ? (
                      <>
                        <button
                          type="button"
                          tabIndex={25}
                          disabled={screenshotModeBusy || submitting}
                          onClick={handleClickUpload}
                          className={TRADE_FORM_CHIP_BASE}
                        >
                          Replace image
                        </button>
                        <button
                          type="button"
                          disabled={screenshotModeBusy || submitting}
                          onClick={handleRemoveScreenshot}
                          className={TRADE_FORM_CHIP_DANGER}
                        >
                          Remove
                        </button>
                      </>
                    ) : null}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept="image/*"
                    onChange={(e) => {
                      selectTradeImage(e.target.files?.[0])
                    }}
                  />
                </div>
              ) : (
                <div
                  tabIndex={25}
                  onClick={handleClickUpload}
                  onDrop={handleDrop}
                  onDragOver={(e) => e.preventDefault()}
                  className={TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS}
                >
                  {image ? (
                    <span className="flex flex-col items-center gap-1.5 text-center">
                      <ImageIcon className="h-5 w-5 shrink-0 opacity-80" aria-hidden />
                      <span className="truncate max-w-full">{image.name}</span>
                    </span>
                  ) : (
                    <span className="flex flex-col items-center gap-1.5 text-center">
                      <ImageIcon className="h-5 w-5 shrink-0 opacity-80" aria-hidden />
                      <span>Upload Screenshot</span>
                    </span>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept="image/*"
                    onChange={(e) => {
                      selectTradeImage(e.target.files?.[0])
                    }}
                  />
                </div>
              )}
            </div>

            <TradeReelAttachment
              variant="full"
              disabled={submitting}
              pendingFile={pendingReelFile}
              onPendingFileChange={setPendingReelFile}
              attachedReel={isEditMode ? attachedReel : null}
              onDeleteAttached={
                isEditMode && attachedReel
                  ? () => requestDeleteAttachedReel(attachedReel)
                  : undefined
              }
              deleteBusy={reelDeleteBusy}
            />
          </div>
        </div>

        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Psychology</h3>
          <div className="space-y-2">
          <div className="tt-trade-entry-v2-field-grid grid grid-cols-2">
          <div>
            <label className={fieldLabelClass}>Trade Conviction</label>
            <CustomSelect
              tabIndex={18}
              value={confidence}
              onChange={setConfidence}
              placeholder="Conviction Level"
              triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
              options={[
                { label: "1 - Bad", value: "1" },
                { label: "2", value: "2" },
                { label: "3", value: "3" },
                { label: "4", value: "4" },
                { label: "5 - Good", value: "5" },
              ]}
            />
          </div>
          <div>
            <label className={fieldLabelClass}>Timeframe</label>
            <CustomSelect
              tabIndex={21}
              value={timeframe}
              onChange={setTimeframe}
              placeholder="Select timeframe"
              triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
              options={tradeTimeframeOptions.map((option) => ({
                label: option,
                value: option,
              }))}
            />
            {timeframe === "Custom" ? (
              <div className="mt-2">
                <label className={fieldLabelClass}>Custom Timeframe</label>
                <input
                  type="text"
                  tabIndex={22}
                  value={customTimeframe}
                  onChange={(e) => setCustomTimeframe(e.target.value)}
                  placeholder="e.g. 45 Second, 2 Minute, 12 Minute, 3 Hour"
                  className={TRADE_FIELD_CONTROL_LG_CLASS}
                />
              </div>
            ) : null}
          </div>
          </div>
          <div>
            <label className={fieldLabelClass}>Emotion</label>
            <CustomSelect
              tabIndex={19}
              value={emotion}
              onChange={setEmotion}
              placeholder="Select emotion"
              triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
              options={TRADE_EMOTION_OPTIONS.map((option) => ({
                label: option,
                value: option,
              }))}
            />
            {emotion === TRADE_PSYCHOLOGY_CUSTOM_TOKEN ? (
              <div className="mt-2">
                <label className={fieldLabelClass}>Custom Emotion</label>
                <input
                  type="text"
                  tabIndex={19}
                  value={customEmotion}
                  onChange={(e) => setCustomEmotion(e.target.value)}
                  placeholder="Describe how you felt before the trade"
                  className={TRADE_FIELD_CONTROL_LG_CLASS}
                />
              </div>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <label className={TRADE_FIELD_CHECKBOX_LABEL_CLASS}>
              <input
                type="checkbox"
                tabIndex={22}
                checked={followedPlan}
                onChange={(e) => setFollowedPlan(e.target.checked)}
                className={TRADE_FIELD_CHECKBOX_INPUT_CLASS}
              />
              Followed Bias?
            </label>
            <label className={TRADE_FIELD_CHECKBOX_LABEL_CLASS}>
              <input
                type="checkbox"
                tabIndex={23}
                checked={newsEvent}
                onChange={(e) => setNewsEvent(e.target.checked)}
                className={TRADE_FIELD_CHECKBOX_INPUT_CLASS}
              />
              News Event?
            </label>
          </div>
          <div>
            <label className={fieldLabelClass}>Market</label>
            <CustomSelect
              tabIndex={20}
              value={market}
              onChange={setMarket}
              placeholder="Select market condition"
              triggerClassName={TRADE_ENTRY_V2_SELECT_TRIGGER_CLASS}
              options={TRADE_MARKET_CONDITION_OPTIONS.map((option) => ({
                label: option,
                value: option,
              }))}
            />
            {market === TRADE_PSYCHOLOGY_CUSTOM_TOKEN ? (
              <div className="mt-2">
                <label className={fieldLabelClass}>Custom Market Condition</label>
                <input
                  type="text"
                  tabIndex={20}
                  value={customMarket}
                  onChange={(e) => setCustomMarket(e.target.value)}
                  placeholder="Describe the market environment"
                  className={TRADE_FIELD_CONTROL_LG_CLASS}
                />
              </div>
            ) : null}
          </div>
          <div className="space-y-1">
          <div>
            <label className={fieldLabelClass}>Psychology Notes</label>
            <textarea
              placeholder="Describe your thought process before, during, and after the trade."
              tabIndex={24}
              value={psychologyNotes}
              onChange={(e) => setPsychologyNotes(e.target.value)}
              className={`${TRADE_FIELD_TEXTAREA_CLASS} xl:h-28`}
            />
          </div>
          </div>
          </div>
        </div>

        <div className="tt-trade-entry-v2-section">
          <h3 className={TRADE_FIELD_SECTION_TITLE_CLASS}>Sharing</h3>
          <div className="space-y-2">
            <div>
              <label className={fieldLabelClass}>Public Description</label>
              <textarea
                tabIndex={16}
                value={publicDescription}
                onChange={(e) => setPublicDescription(e.target.value)}
                placeholder="Insert public thoughts..."
                className={TRADE_FIELD_PUBLIC_NOTES_CLASS}
              />
            </div>
            <TradePublicShareToggle
              isPublic={isPublic}
              onToggle={() => void handlePublicToggle()}
            />
          </div>
        </div>

          <button
            type="button"
            tabIndex={26}
            disabled={saveTradeDisabled}
            onClick={handleSaveTradeClick}
            className={bottomSaveButtonClass}
          >
            {saveTradeLabel}
          </button>
        </div>
        </div>
      </div>
    </div>
  )

  const visibleAccountsInSettings = showAllAccounts
    ? sortedAccountsForSettings
    : sortedAccountsForSettings.slice(0, 3)

  function toggleMenu(id: string) {
    setOpenMenuId((prev) => (prev === id ? null : id))
  }

  function openNoteEditor(account: any) {
    setOpenMenuId(null)
    setEditingAccount({ ...account, note: account.note ?? "" })
  }

  async function saveNote(account: { id: string; note?: string }) {
    if (savingNoteId) return
    const noteVal = account.note ?? ""
    setSavingNoteId(String(account.id))
    const ok = await updateNote(String(account.id), noteVal)
    setSavingNoteId(null)
    if (!ok) return
    setAccounts((prev) =>
      prev.map((a) =>
        String(a.id) === String(account.id) ? { ...a, note: noteVal } : a
      )
    )
    if (selectedAccount && String(selectedAccount.id) === String(account.id)) {
      setSelectedAccount({ ...selectedAccount, note: noteVal })
    }
    setEditingAccount(null)
  }

  const settingsModal = (
    <Modal
      open={showSettings}
      onClose={() => setShowSettings(false)}
      title="Account Settings"
      size="sm"
      panelClassName="w-[min(440px,92vw)]"
      footer={
        <button
          type="button"
          onClick={() => setShowSettings(false)}
          className="tt-v2-btn-primary w-full py-2 font-semibold"
        >
          Done
        </button>
      }
    >
      <div className={TRADE_FORM_SETTINGS_PANEL_CLASS}>
          <p className="text-sm font-medium text-[color:var(--tt-text)]">Accounts</p>
          <p className="text-xs text-[color:var(--tt-text-muted)]">
            Inactive accounts stay linked to trades but are hidden from the
            account picker.
          </p>
          {accounts.length === 0 ? (
            <p className="text-sm text-[color:var(--tt-text-muted)]">No accounts yet.</p>
          ) : (
            <>
              {visibleAccountsInSettings.map((account) => {
                const title = formatAccountNameWithSizeDisplay(
                  account.name,
                  account.size
                )
                const accountIdLabel =
                  safeAccountNumberLabel(account.account_number) ?? "--"
                return (
                  <div
                    key={String(account.id)}
                    className={TRADE_FORM_SETTINGS_ROW_CLASS}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-[color:var(--tt-text)]">
                          {title || "—"}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-[color:var(--tt-text-muted)]">
                          · ID: {accountIdLabel}
                        </span>
                        {account.note?.trim() ? (
                          <p className="mt-1 truncate text-xs text-[color:var(--tt-text-muted)]">
                            {account.note.trim()}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          disabled={togglingAccountId === String(account.id)}
                          onClick={() => void toggleAccount(account)}
                          className={`rounded px-3 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
                            account.is_active !== false
                              ? "bg-[color:var(--tt-positive-soft)] text-[color:var(--tt-positive)]"
                              : "bg-[color:var(--tt-negative-soft)] text-[color:var(--tt-negative)]"
                          }`}
                        >
                          {account.is_active !== false ? "Active" : "Inactive"}
                        </button>
                        <div
                          className="relative"
                          data-account-settings-menu
                        >
                          <button
                            type="button"
                            aria-label="Account options"
                            onClick={() => toggleMenu(String(account.id))}
                            className="rounded px-1.5 py-0.5 text-lg leading-none text-[color:var(--tt-text-muted)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)]"
                          >
                            ⋯
                          </button>
                          {openMenuId === String(account.id) ? (
                            <div className={OVERLAY_ANCHORED_MENU_CLASS}>
                              <button
                                type="button"
                                onClick={() => openNoteEditor(account)}
                                className={`${UI_DROPDOWN_ITEM} w-full rounded-[var(--tt-radius-sm)]`}
                              >
                                Add / Edit Note
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    {editingAccount &&
                    String(editingAccount.id) === String(account.id) ? (
                      <div className="mt-3 space-y-2 rounded border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-3">
                        <input
                          value={editingAccount.note ?? ""}
                          onChange={(e) =>
                            setEditingAccount({
                              ...editingAccount,
                              note: e.target.value,
                            })
                          }
                          placeholder="Note (e.g. blown, passed...)"
                          className="w-full rounded border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-2 py-1.5 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-placeholder)]"
                        />
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={
                              savingNoteId === String(editingAccount.id)
                            }
                            onClick={() => void saveNote(editingAccount)}
                            className="text-sm font-medium text-blue-400 hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {savingNoteId === String(editingAccount.id)
                              ? "Saving…"
                              : "Save"}
                          </button>
                          <button
                            type="button"
                            disabled={
                              savingNoteId === String(editingAccount.id)
                            }
                            onClick={() => setEditingAccount(null)}
                            className="text-sm text-gray-400 hover:text-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
              {sortedAccountsForSettings.length > 3 ? (
                <button
                  type="button"
                  onClick={() => setShowAllAccounts(!showAllAccounts)}
                  className="mt-2 text-sm text-blue-400 hover:text-blue-300"
                >
                  {showAllAccounts ? "Show Less" : "Show All Accounts"}
                </button>
              ) : null}
            </>
          )}
        </div>
    </Modal>
  )

  const feedbackModal = <FeedbackModal {...feedbackModalProps} />
  const deleteAttachedReelModal = (
    <ConfirmModal {...deleteAttachedReelConfirmProps} />
  )
  const postTradeReflectionSheet =
    pendingReflectionTradeId && !isEditMode ? (
      <PostTradeReflectionSheet
        open
        tradeId={pendingReflectionTradeId}
        onSkip={dismissPostTradeReflection}
        onComplete={dismissPostTradeReflection}
      />
    ) : null

  const communitySharePreviewModal = (
    <CommunitySharePreviewModal
      open={communityPreviewOpen}
      onClose={() => setCommunityPreviewOpen(false)}
      onPostTrade={() => void handleSubmit()}
      submitting={submitting}
      postTradeDisabled={invalidFutureDate}
      title={isPublic ? "Preview Post" : "Preview Trade"}
      subtitle={
        isPublic
          ? "This is how your trade will appear in the feed."
          : "Review your trade before saving."
      }
      postTradeLabel={
        isEditMode ? "Save changes" : isPublic ? "Post Trade" : "Save Trade"
      }
      submittingLabel={isPublic ? "Post Trade" : "Save Trade"}
      post={communityPreviewPost}
      user={communityPreviewUser}
    />
  )

  if (showAsModal) {
    return (
      <>
        <ScrollableModalShell
          open
          onClose={() => onClose?.()}
          ariaLabel={modalTitle ?? (isEditMode ? "Edit Trade" : "Log Trade")}
          showCloseButton={false}
          overlayClassName="z-[10050] bg-black/70 py-3 backdrop-blur-sm md:py-4"
          backdropClassName="bg-transparent"
          panelClassName="tt-scroll-modal-panel tt-trade-entry-v2-modal !h-[min(92dvh,calc(100dvh-1.5rem))] !max-h-[min(92dvh,calc(100dvh-1.5rem))] !w-[min(95vw,90rem)] !max-w-[95vw] rounded-xl max-lg:!h-[min(94dvh,calc(100dvh-env(safe-area-inset-top)-0.5rem))] max-lg:!max-h-[min(94dvh,calc(100dvh-env(safe-area-inset-top)-0.5rem))] max-lg:!w-full max-lg:!max-w-full max-lg:rounded-b-none max-lg:rounded-t-[20px]"
          headerClassName="border-[color:var(--tt-border)] px-4 py-3 md:px-6 lg:px-7 max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:bg-[color:var(--tt-surface-raised)]"
          bodyClassName="px-4 pt-3 pb-4 md:px-6 md:pt-4 md:pb-5 lg:px-7 max-lg:pb-[max(1.25rem,env(safe-area-inset-bottom))] max-lg:overscroll-contain"
          header={
            <div className="flex items-center justify-between gap-4">
              <h2
                id="input-trade-modal-title"
                className="text-xl font-semibold text-blue-300"
              >
                {modalTitle ?? (isEditMode ? "Edit Trade" : "Log Trade")}
              </h2>
              <ModalCloseButton onClick={() => onClose?.()} />
            </div>
          }
        >
          {formBody}
        </ScrollableModalShell>
        {settingsModal}
        {feedbackModal}
        {deleteAttachedReelModal}
        {communitySharePreviewModal}
        {postTradeReflectionSheet}
        <ImageCropModal
          open={imageCrop.cropSourceFile != null}
          file={imageCrop.cropSourceFile}
          preset={CONTENT_IMAGE_V2_PRESET}
          onCancel={handleCropCancel}
          onSave={handleCropSave}
        />
        <CreateAccountModal
          open={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onSave={handleCreateAccountSave}
        />

        <TradeAccountRequiredDialog
          open={showAccountWarning}
          onClose={() => setShowAccountWarning(false)}
        />
      </>
    )
  }

  return (
    <>
      {formBody}
      {settingsModal}
      {feedbackModal}
      {deleteAttachedReelModal}
      {communitySharePreviewModal}
      {postTradeReflectionSheet}
      <ImageCropModal
        open={imageCrop.cropSourceFile != null}
        file={imageCrop.cropSourceFile}
        preset={CONTENT_IMAGE_V2_PRESET}
        onCancel={handleCropCancel}
        onSave={handleCropSave}
      />

      <CreateAccountModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSave={handleCreateAccountSave}
      />

      <TradeAccountRequiredDialog
        open={showAccountWarning}
        onClose={() => setShowAccountWarning(false)}
      />
    </>
  )
}
