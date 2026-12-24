"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { AUTH_MODAL_PANEL_BASE_CLASS } from "@/lib/authenticatedModalPanel"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { supabase } from "@/lib/supabaseClient"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { CONTENT_IMAGE_DISPLAY_PRESET } from "@/lib/contentImagePipeline"
import { CONTENT_IMAGE_V2_PRESET } from "@/lib/contentImageV2"
import TradeScreenshotImage from "@/app/components/trade/TradeScreenshotImage"
import { validateImageUpload } from "@/lib/uploadValidation"
import NativeDateInput from "@/app/components/ui/NativeDateInput"
import {
  normalizeAchievementDateInputValue,
  resolveNewAchievementDateInputValue,
} from "@/lib/achievementDate"
import {
  ACHIEVEMENT_TYPE,
  ACHIEVEMENT_TYPE_OPTIONS,
  type Achievement,
  badgeKeyFromType,
  canonicalAchievementType,
  categoryFromType,
  isPayoutAchievementType,
  normalizeAchievementMetadata,
} from "@/lib/achievements"
import ScrollableModalShell from "@/app/components/ui/ScrollableModalShell"
import Modal from "@/app/components/ui/Modal"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import { persistentError } from "@/lib/feedbackPresets"
import { syncPropFirmAccountPurchaseExpense } from "@/lib/propFirmExpenses"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import type { Json, TableInsert, TableUpdate } from "@/lib/supabaseTypes"
import {
  buildAchievementValidationPopup,
  validateAchievementForm,
} from "@/lib/validateAchievementForm"
import {
  buildAchievementAccountSnapshot,
  findTradeAccountById,
  shouldOpenPassedEvalContinuance,
  shouldRunPropFirmPayoutWorkflow,
  tradeAccountToPropFirmMilestoneAccount,
} from "@/lib/achievementAccountLink"
import { fetchPropFirmPayoutSetupContext } from "@/lib/fetchPropFirmPayoutSetupContext"
import { useAchievementPropFirmEvalContinuance } from "@/app/components/achievement/AchievementPropFirmEvalContinuanceHost"
import TradeAccountPicker, {
  type TradeAccountOption,
} from "@/app/components/TradeAccountPicker"
import CustomSelect from "@/app/components/CustomSelect"
import CreateAccountModal from "@/app/components/CreateAccountModal"
import PayoutSetupModal, {
  type PayoutSetupValues,
} from "@/app/components/PayoutSetupModal"
import { uploadToSupabaseStorageWithProgress } from "@/lib/supabaseStorageUploadWithProgress"
import { optimizedStorageObjectPath } from "@/lib/storageOptimizedMedia"
import {
  createMonotonicReporter,
  mapUploadBytesToPercent,
} from "@/lib/uploadProgress/reportProgress"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import ImageCropModal from "@/app/components/ImageCropModal"
import { useImageCropUpload } from "@/lib/useImageCropUpload"
import { useProGate } from "@/lib/useProGate"
import { knownTraxProActiveForPreflight } from "@/lib/billingEntitlement"
import { assertCanCreateTradingAccount } from "@/lib/tradingAccounts"
import { assertRequiredAccountValue } from "@/lib/createAccountForm"
import { upsertAccountInCache } from "@/lib/appDataCache"
import { supabaseMutationFeedback } from "@/lib/supabaseMutationFeedback"
import { computePayoutDrawdownFloor } from "@/lib/propfirmMetrics"
import {
  recordAccountPayout,
  type AccountPayoutCycle,
  type PendingPropFirmPayoutRecord,
  type RecordAccountPayoutResult,
} from "@/lib/propfirmPayoutCycles"
import { useRegisterCreatePagePrimary } from "@/app/components/create/registerCreatePagePrimary"
import type { CreatePagePrimaryRegistration } from "@/app/components/create/useCreatePagePrimaryAction"
import {
  CREATE_V2_ATTACHMENT_BUTTON_CLASS,
  CREATE_V2_ERROR_BANNER_CLASS,
  CREATE_V2_FIELD_CONTROL_CLASS,
  CREATE_V2_FIELD_TEXTAREA_CLASS,
  CREATE_V2_IMAGE_UPLOAD_SHELL_CLASS,
  CREATE_V2_LABEL_CLASS,
  CREATE_V2_PORTAL_MENU_CLASS,
  CREATE_V2_SELECT_TRIGGER_CLASS,
  CREATE_V2_VISIBILITY_ROW_CLASS,
} from "@/lib/createFormUi"
import { TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS } from "@/lib/tradeFormUi"
import { AUTH_MODAL_FIELD_INPUT_CLASS } from "@/lib/authenticatedModalPanel"
import {
  OVERLAY_DROPDOWN_MENU_CLASS,
  OVERLAY_FIELD_SELECT_TRIGGER_CLASS,
  OVERLAY_SECTION_LABEL_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY, UI_BUTTON_SECONDARY } from "@/lib/uiPrimitiveStyles"
import {
  OVERLAY_DATE_FIELD_CLASS,
  OVERLAY_PANEL_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"

const ACHIEVEMENT_LEGACY_LABEL = `${OVERLAY_SECTION_LABEL_CLASS} text-xs`
const ACHIEVEMENT_LEGACY_FIELD = `mt-1.5 h-11 ${AUTH_MODAL_FIELD_INPUT_CLASS}`
const ACHIEVEMENT_LEGACY_TEXTAREA = `${AUTH_MODAL_FIELD_INPUT_CLASS} mt-1.5 py-2.5`
const ACHIEVEMENT_LEGACY_SELECT_TRIGGER = `${OVERLAY_FIELD_SELECT_TRIGGER_CLASS} h-11`

export type AchievementFormState = {
  achievement_type: string
  title: string
  description: string
  payout_amount: string
  achieved_at: string
  image_url: string | null
  is_public: boolean
  is_featured: boolean
  firm?: string
  account_name?: string
  account_size?: string
  account_id?: string
  metadata?: Record<string, unknown> | null
}

export const EMPTY_ACHIEVEMENT_FORM: AchievementFormState = {
  achievement_type: ACHIEVEMENT_TYPE.LIVE_TRADING_PAYOUT,
  title: "",
  description: "",
  payout_amount: "",
  achieved_at: "",
  image_url: null,
  is_public: true,
  is_featured: false,
}

export type AchievementUploadInitialValues = Partial<AchievementFormState>

export type AchievementUploadModalProps = {
  open: boolean
  onClose: () => void
  userId: string | null
  onSaved?: () => void | Promise<void>
  initialValues?: AchievementUploadInitialValues
  lockAchievementType?: boolean
  editingAchievement?: Achievement | null
  dialogTitle?: string
  dialogSubtitle?: string
  saveLabel?: string
  /**
   * When true, skip in-modal prop firm payout setup/recording (legacy).
   * Prefer `pendingPropFirmPayout` when the parent collected payout details
   * but has not written them yet.
   */
  propFirmPayoutAlreadyRecorded?: boolean
  /**
   * Payout details collected by the parent (e.g. Prop Firm Mode) that must
   * only be recorded after the achievement is created successfully.
   */
  pendingPropFirmPayout?: PendingPropFirmPayoutRecord | null
  /** Called after a pending/in-modal payout is recorded successfully. */
  onPropFirmPayoutRecorded?: (payload: {
    cycle: AccountPayoutCycle
    accountPreferences: RecordAccountPayoutResult["accountPreferences"]
    pending: PendingPropFirmPayoutRecord
  }) => void | Promise<void>
  /**
   * Soft-close when the upload overlay takes over. Must hide the compose UI
   * without abandoning in-flight payout/achievement work.
   */
  onComposeDismissed?: () => void
  /**
   * When true, skip in-modal Passed Eval continuance so the parent
   * (e.g. Prop Firm Mode) can open its own flow with the full account.
   */
  deferPassedEvalContinuance?: boolean
  /** Full-page create/edit surface — renders form body without modal chrome. */
  layout?: "modal" | "page"
  registerPrimary?: (update: CreatePagePrimaryRegistration) => void
}

AchievementUploadModal.displayName = "AchievementUploadModal"

function mergeInitialForm(
  initialValues?: AchievementUploadInitialValues
): AchievementFormState {
  return {
    ...EMPTY_ACHIEVEMENT_FORM,
    ...initialValues,
    achievement_type:
      initialValues?.achievement_type ?? EMPTY_ACHIEVEMENT_FORM.achievement_type,
  }
}

export default function AchievementUploadModal({
  open,
  onClose,
  userId,
  onSaved,
  initialValues,
  lockAchievementType = false,
  editingAchievement = null,
  dialogTitle,
  dialogSubtitle,
  saveLabel,
  propFirmPayoutAlreadyRecorded = false,
  pendingPropFirmPayout = null,
  onPropFirmPayoutRecorded,
  onComposeDismissed,
  deferPassedEvalContinuance = false,
  layout = "modal",
  registerPrimary,
}: AchievementUploadModalProps) {
  const editingId = editingAchievement?.id ?? null
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<AchievementFormState>(EMPTY_ACHIEVEMENT_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const imageCrop = useImageCropUpload({
    preset: CONTENT_IMAGE_V2_PRESET,
    onCropped: (cropped) => {
      setRemoveImage(false)
      setFile(cropped)
    },
    onValidationError: (message) => {
      showPopup(persistentError("Invalid Image", message))
    },
  })
  const fileInputRef = imageCrop.fileInputRef
  const uploadingRef = useRef(false)
  const { runUpload } = useUploadProgress()
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const [accounts, setAccounts] = useState<TradeAccountOption[]>([])
  const [selectedAccount, setSelectedAccount] =
    useState<TradeAccountOption | null>(null)
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  const creatingAccountRef = useRef(false)
  const [planProfile, setPlanProfile] = useState<{
    is_pro?: boolean | null
    subscription_status?: string | null
  } | null>(null)
  const [payoutConfirmOpen, setPayoutConfirmOpen] = useState(false)
  const [payoutSetupOpen, setPayoutSetupOpen] = useState(false)
  const [payoutSetupKey, setPayoutSetupKey] = useState(0)
  const [recordingPayout, setRecordingPayout] = useState(false)
  const [payoutSetupContext, setPayoutSetupContext] = useState<Awaited<
    ReturnType<typeof fetchPropFirmPayoutSetupContext>
  >["context"]>(null)
  const pendingAchievementSaveRef = useRef(false)
  /** In-modal payout setup values — recorded only after achievement insert succeeds. */
  const pendingPayoutFromSetupRef = useRef<PendingPropFirmPayoutRecord | null>(
    null
  )

  const {
    openPassedEvalContinuance,
    evalContinuanceModals,
    evalContinuanceBusy,
  } = useAchievementPropFirmEvalContinuance({
    supabase,
    userId,
  })

  const { verifiedTraxPro, access } = useProGate(planProfile)
  const isPro = verifiedTraxPro

  const loadAccounts = useCallback(async (uid: string) => {
    const { data, error: fetchErr } = await supabase
      .from("accounts")
      .select("*")
      .eq("user_id", uid)

    if (fetchErr) {
      console.error("[AchievementUploadModal] accounts fetch:", fetchErr)
      setAccounts([])
      return
    }

    const rows = (data ?? [])
      .filter((acc) => acc.is_active !== false)
      .map((acc) => ({
        name: String(acc.name ?? ""),
        size: String(acc.account_size ?? ""),
        id: String(acc.id),
        account_number: acc.account_number ?? null,
        mode: acc.mode ?? "live",
        category: acc.category ?? null,
        consistency: acc.consistency ?? null,
        max_drawdown: acc.max_drawdown ?? null,
        daily_drawdown: acc.daily_drawdown ?? null,
        profit_target: acc.profit_target ?? null,
        winning_days: acc.winning_days ?? null,
        winning_day_threshold: acc.winning_day_threshold ?? null,
      }))

    setAccounts(rows)
  }, [])

  const loadPlanProfile = useCallback(async (uid: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("is_pro, subscription_status")
      .eq("id", uid)
      .maybeSingle()
    setPlanProfile(data ?? null)
  }, [])

  const syncSelectedAccountToForm = useCallback(
    (account: TradeAccountOption | null) => {
      setSelectedAccount(account)
      if (!account) {
        setForm((prev) => ({
          ...prev,
          account_id: undefined,
          account_name: undefined,
          account_size: undefined,
          firm: undefined,
        }))
        return
      }

      const snapshot = buildAchievementAccountSnapshot(account)
      setForm((prev) => ({
        ...prev,
        account_id: snapshot.account_id,
        account_name: snapshot.account_name,
        account_size: snapshot.account_size,
        firm: snapshot.firm ?? undefined,
      }))
    },
    []
  )

  const resetForm = useCallback(() => {
    let nextSelectedAccount: TradeAccountOption | null = null

    if (editingAchievement) {
      const savedDate = normalizeAchievementDateInputValue(
        editingAchievement.achieved_at
      )
      setForm({
        achievement_type: canonicalAchievementType(
          editingAchievement.achievement_type
        ),
        title: editingAchievement.title || "",
        description: editingAchievement.description || "",
        payout_amount:
          editingAchievement.value_numeric != null &&
          Number.isFinite(Number(editingAchievement.value_numeric))
            ? String(editingAchievement.value_numeric)
            : "",
        achieved_at: savedDate,
        image_url: editingAchievement.image_url || null,
        is_public: !!editingAchievement.is_public,
        is_featured: !!editingAchievement.is_featured,
        firm: editingAchievement.firm ?? undefined,
        account_name: editingAchievement.account_name ?? undefined,
        account_size: editingAchievement.account_size ?? undefined,
        account_id: editingAchievement.account_id ?? undefined,
        metadata: editingAchievement.metadata ?? null,
      })
      nextSelectedAccount = findTradeAccountById(
        accounts,
        editingAchievement.account_id
      )
    } else {
      const defaultDate = resolveNewAchievementDateInputValue(initialValues)
      const merged = mergeInitialForm({
        ...initialValues,
        achieved_at: defaultDate,
      })
      setForm(merged)
      nextSelectedAccount = findTradeAccountById(
        accounts,
        initialValues?.account_id
      )
    }

    setSelectedAccount(nextSelectedAccount)
    setFile(null)
    setPreviewUrl(null)
    setRemoveImage(false)
    setError(null)
    setPayoutConfirmOpen(false)
    setPayoutSetupOpen(false)
    pendingAchievementSaveRef.current = false
    pendingPayoutFromSetupRef.current = null
  }, [accounts, editingAchievement, initialValues])

  useLayoutEffect(() => {
    if (!open) return
    resetForm()
  }, [open, resetForm])

  useEffect(() => {
    if (!open || !userId) return
    void loadAccounts(userId)
    void loadPlanProfile(userId)
  }, [open, userId, loadAccounts, loadPlanProfile])

  useEffect(() => {
    if (!open) return
    if (editingAchievement?.account_id) {
      setSelectedAccount(
        findTradeAccountById(accounts, editingAchievement.account_id)
      )
      return
    }
    if (initialValues?.account_id) {
      setSelectedAccount(findTradeAccountById(accounts, initialValues.account_id))
    }
  }, [accounts, editingAchievement?.account_id, initialValues?.account_id, open])

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const nextPreviewUrl = URL.createObjectURL(file)
    setPreviewUrl(nextPreviewUrl)
    return () => URL.revokeObjectURL(nextPreviewUrl)
  }, [file])

  function handleClose() {
    if (
      busy ||
      uploadingRef.current ||
      imageCrop.cropSourceFile ||
      recordingPayout ||
      evalContinuanceBusy
    ) {
      return
    }
    onClose()
  }

  const cropModalOpen = imageCrop.cropSourceFile != null

  async function handleCreateAccountSave(newAccount: {
    name: string
    size: string
    id: string
    category: string
    mode: string | null
    rules: unknown
    purchaseCost?: string | null
    purchaseDate?: string | null
  }) {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("save")
      return
    }
    if (creatingAccountRef.current || creatingAccount || !userId) return

    creatingAccountRef.current = true
    setCreatingAccount(true)

    try {
      const gate = await assertCanCreateTradingAccount(
        supabase,
        userId,
        planProfile,
        knownTraxProActiveForPreflight(access)
      )
      if (!gate.ok) {
        showPopup(persistentError("Account Limit Reached", gate.message))
        return
      }

      const sizeGate = assertRequiredAccountValue(newAccount.size)
      if (!sizeGate.ok) {
        showPopup(persistentError("Account Value Required", sizeGate.message))
        return
      }

      const { data, error: insertErr } = await supabase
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
          },
        ])
        .select()
        .single()

      if (insertErr) {
        console.error(insertErr)
        showPopup(supabaseMutationFeedback(insertErr, "Save Failed"))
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
        showPopup(
          persistentError(
            "Purchase Cost Not Saved",
            "Account saved, but the purchase cost was not recorded. Edit the account and save again."
          )
        )
      }

      upsertAccountInCache(userId, data)

      const createdAccount: TradeAccountOption = {
        name: data.name,
        size: data.account_size ?? "",
        id: String(data.id),
        account_number: data.account_number ?? null,
        mode: data.mode,
        category: data.category,
      }

      setAccounts((prev) => [...prev, createdAccount])
      syncSelectedAccountToForm(createdAccount)
      setShowCreateAccountModal(false)
    } finally {
      creatingAccountRef.current = false
      setCreatingAccount(false)
    }
  }

  async function executeAchievementSave(options?: {
    payoutToRecord?: PendingPropFirmPayoutRecord | null
  }) {
    if (!userId) return

    setError(null)
    uploadingRef.current = true

    const achievementType = canonicalAchievementType(form.achievement_type)
    const payoutAmount = isPayoutAchievementType(achievementType)
      ? Number(String(form.payout_amount).replace(/,/g, ""))
      : null
    const accountSnapshot = selectedAccount
      ? buildAchievementAccountSnapshot(selectedAccount)
      : null

    const snapshotForm = { ...form }
    const snapshotFile = file
    const snapshotRemoveImage = removeImage
    const snapshotEditingId = editingId
    const snapshotSelectedAccount = selectedAccount
    const payoutToRecord =
      options?.payoutToRecord ??
      pendingPropFirmPayout ??
      pendingPayoutFromSetupRef.current

    try {
      await runUpload({
        title: snapshotFile
          ? snapshotEditingId
            ? "Updating Achievement"
            : "Uploading Achievement"
          : snapshotEditingId
            ? "Updating Achievement"
            : "Saving Achievement",
        onDismissCompose: onComposeDismissed ?? onClose,
        execute: async (report) => {
          let imageUrl = snapshotForm.image_url
          if (snapshotRemoveImage) {
            imageUrl = null
          }

          if (snapshotFile) {
            const validationError = validateImageUpload(snapshotFile)
            if (validationError) {
              throw new Error(validationError)
            }

            report({ percent: 10, stage: "Optimizing image…" })

            const uploadFile: File = snapshotFile
            const filePath = optimizedStorageObjectPath(
              `achievements/${userId}`,
              "jpg"
            )

            report({ percent: 18, stage: "Preparing upload…" })
            const stageReport = createMonotonicReporter(report, {
              min: 18,
              max: 72,
            })
            const { error: uploadErr } = await uploadToSupabaseStorageWithProgress(
              supabase,
              {
                bucket: "screenshots",
                path: filePath,
                file: uploadFile,
                upsert: true,
                onProgress: (loaded, total) => {
                  stageReport({
                    percent: mapUploadBytesToPercent(loaded, total, {
                      start: 20,
                      end: 72,
                    }),
                    stage: "Preparing upload…",
                  })
                },
              }
            )
            if (uploadErr) {
              throw new Error(uploadErr)
            }

            const { data: publicData } = supabase.storage
              .from("screenshots")
              .getPublicUrl(filePath)
            imageUrl = publicData.publicUrl
          } else {
            report({ percent: 40, stage: "Preparing achievement…" })
          }

          const payload = {
            user_id: userId,
            achievement_type: achievementType,
            title: snapshotForm.title.trim(),
            description: snapshotForm.description.trim() || null,
            badge_key: badgeKeyFromType(achievementType),
            category: categoryFromType(achievementType),
            tier: null,
            value_numeric: isPayoutAchievementType(achievementType)
              ? payoutAmount
              : null,
            value_text:
              isPayoutAchievementType(achievementType) && payoutAmount != null
                ? `+$${Math.abs(payoutAmount).toLocaleString(undefined, {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}`
                : null,
            currency: isPayoutAchievementType(achievementType) ? "USD" : null,
            account_id: accountSnapshot?.account_id ?? snapshotForm.account_id ?? null,
            account_type: accountSnapshot?.account_type ?? null,
            account_name: accountSnapshot?.account_name ?? (snapshotForm.account_name?.trim() || null),
            account_size: accountSnapshot?.account_size ?? (snapshotForm.account_size?.trim() || null),
            mode: accountSnapshot?.mode ?? null,
            firm: accountSnapshot?.firm ?? (snapshotForm.firm?.trim() || null),
            achieved_at: snapshotForm.achieved_at || new Date().toISOString(),
            image_url: imageUrl,
            is_public: snapshotForm.is_public,
            is_featured: snapshotForm.is_featured,
            metadata: normalizeAchievementMetadata(
              snapshotForm.metadata
            ) as Json,
          }

          report({ percent: 82, stage: "Creating record…" })

          const { data: savedRow, error: saveErr } = snapshotEditingId
            ? await supabase
                .from("achievements")
                .update(payload satisfies TableUpdate<"achievements">)
                .eq("id", snapshotEditingId)
                .eq("user_id", userId)
                .select("id")
                .single()
            : await supabase
                .from("achievements")
                .insert(payload satisfies TableInsert<"achievements">)
                .select("id")
                .single()
          if (saveErr) {
            console.error("[achievements] save failed", saveErr)
            throw new Error(
              handleSupabaseError(saveErr, "Could not save achievement.")
            )
          }

          const savedAchievementId =
            savedRow?.id != null ? String(savedRow.id) : null

          if (payoutToRecord && !snapshotEditingId) {
            report({ percent: 90, stage: "Recording payout…" })
            const { cycle, accountPreferences, error: payoutError } =
              await recordAccountPayout(
                supabase,
                payoutToRecord.accountId,
                payoutToRecord.input,
                payoutToRecord.nextCycleNumber,
                userId
              )

            if (payoutError || !cycle) {
              console.error(payoutError ?? "Failed to record payout")
              if (savedAchievementId) {
                const { error: rollbackErr } = await supabase
                  .from("achievements")
                  .delete()
                  .eq("id", savedAchievementId)
                  .eq("user_id", userId)
                if (rollbackErr) {
                  console.error(
                    "[achievements] payout rollback delete failed",
                    rollbackErr
                  )
                }
              }
              throw new Error(
                payoutError ||
                  "Could not record payout. Please try again."
              )
            }

            pendingPayoutFromSetupRef.current = null
            await onPropFirmPayoutRecorded?.({
              cycle,
              accountPreferences,
              pending: payoutToRecord,
            })
          }

          report({ percent: 95, stage: "Finishing…" })
          await onSaved?.()

          if (!snapshotEditingId) {
            void import("@/lib/nativeHaptics").then(({ hapticSuccess }) => {
              hapticSuccess("achievement-unlocked")
            })
          }

          if (
            !snapshotEditingId &&
            !deferPassedEvalContinuance &&
            shouldOpenPassedEvalContinuance(achievementType, snapshotSelectedAccount)
          ) {
            openPassedEvalContinuance(
              tradeAccountToPropFirmMilestoneAccount(snapshotSelectedAccount!)
            )
          }
        },
      })
    } catch {
      // Overlay handles retry/cancel.
    } finally {
      uploadingRef.current = false
      pendingAchievementSaveRef.current = false
    }
  }

  async function handlePayoutSetupSubmit(values: PayoutSetupValues) {
    if (!userId || !selectedAccount || !payoutSetupContext) return

    setRecordingPayout(true)
    try {
      const balanceBeforePayout = payoutSetupContext.balanceBeforePayout
      const drawdownFloorAfterPayout = computePayoutDrawdownFloor(
        values.drawdownBehavior,
        payoutSetupContext.startingBalance,
        payoutSetupContext.cycleTrailingMetrics,
        Number(payoutSetupContext.account.max_drawdown) || 0
      )
      const nextCycleNumber =
        payoutSetupContext.activePayoutCycle?.cycle_number != null
          ? payoutSetupContext.activePayoutCycle.cycle_number + 1
          : 1

      const pending: PendingPropFirmPayoutRecord = {
        accountId: selectedAccount.id,
        input: {
          balanceAfterPayout: values.balanceAfterPayout,
          payoutAmount: values.payoutAmount,
          drawdownBehavior: values.drawdownBehavior,
          drawdownFloorAfterPayout,
          balanceBeforePayout,
          rememberDrawdownBehavior: values.rememberDrawdownBehavior,
        },
        nextCycleNumber,
      }

      pendingPayoutFromSetupRef.current = pending
      setPayoutSetupOpen(false)
      setPayoutSetupContext(null)
      await executeAchievementSave({ payoutToRecord: pending })
    } finally {
      setRecordingPayout(false)
    }
  }

  async function beginPropFirmPayoutWorkflow() {
    if (!userId || !selectedAccount) return

    const { context, error } = await fetchPropFirmPayoutSetupContext(
      supabase,
      userId,
      selectedAccount.id
    )

    if (error || !context) {
      showPopup(
        persistentError(
          "Payout Setup Unavailable",
          error
            ? handleSupabaseError(error)
            : "Could not load account payout details."
        )
      )
      return
    }

    setPayoutSetupContext(context)
    setPayoutConfirmOpen(true)
  }

  async function saveAchievement() {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("upload")
      return
    }
    if (!userId) {
      showPopup(
        persistentError("Sign In Required", "Please log in to save your achievement.")
      )
      return
    }
    if (uploadingRef.current || recordingPayout) return

    const achievementType = canonicalAchievementType(form.achievement_type)
    const hasImage = file != null || (!!form.image_url && !removeImage)
    const validation = validateAchievementForm({
      achievement_type: achievementType,
      title: form.title,
      payout_amount: form.payout_amount,
      achieved_at: form.achieved_at,
      hasImage,
      accountId: selectedAccount?.id ?? form.account_id,
    })

    if (!validation.ok) {
      showPopup(buildAchievementValidationPopup(validation))
      return
    }

    if (
      shouldRunPropFirmPayoutWorkflow(achievementType, selectedAccount, {
        payoutAlreadyRecorded: propFirmPayoutAlreadyRecorded,
        hasPendingPayout: pendingPropFirmPayout != null,
      })
    ) {
      pendingAchievementSaveRef.current = true
      await beginPropFirmPayoutWorkflow()
      return
    }

    await executeAchievementSave()
  }

  const heading = dialogTitle ?? (editingId ? "Edit Achievement" : "Add Achievement")
  const subheading =
    dialogSubtitle ??
    "Capture your achievements with a quick summary and image."
  const submitLabel =
    saveLabel ?? (editingId ? "Update Achievement" : "Save Achievement")

  useRegisterCreatePagePrimary({
    enabled: layout === "page" && open,
    registerPrimary,
    action: saveAchievement,
    canAct: true,
    busy,
  })

  const onCreatePage = layout === "page"
  const formLabelClass = onCreatePage ? CREATE_V2_LABEL_CLASS : ACHIEVEMENT_LEGACY_LABEL
  const formFieldClass = onCreatePage ? CREATE_V2_FIELD_CONTROL_CLASS : ACHIEVEMENT_LEGACY_FIELD
  const formTextareaClass = onCreatePage ? CREATE_V2_FIELD_TEXTAREA_CLASS : ACHIEVEMENT_LEGACY_TEXTAREA
  const formSelectTriggerClass = onCreatePage
    ? CREATE_V2_SELECT_TRIGGER_CLASS
    : ACHIEVEMENT_LEGACY_SELECT_TRIGGER
  const formErrorClass = onCreatePage
    ? CREATE_V2_ERROR_BANNER_CLASS
    : "mb-4 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200"
  const formImageShellClass = onCreatePage
    ? CREATE_V2_IMAGE_UPLOAD_SHELL_CLASS
    : "mt-1.5 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] p-2.5"
  const formVisibilityClass = onCreatePage
    ? `${CREATE_V2_VISIBILITY_ROW_CLASS} sm:col-span-2`
    : "mt-1 flex items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2.5 sm:col-span-2"
  const chooseImageBtnClass = onCreatePage
    ? CREATE_V2_ATTACHMENT_BUTTON_CLASS
    : `${UI_BUTTON_SECONDARY} h-9 px-3 text-sm font-medium`
  const formGridClass = "grid gap-2 sm:grid-cols-2 sm:gap-3"
  const achievementPageShellClass =
    "grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,320px)] lg:items-start"
  const achievementFieldStackClass = "flex flex-col gap-3 min-w-0"

  const achievementImageControls = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => {
          const selected = e.target.files?.[0] ?? null
          if (!selected) return
          imageCrop.handleFileSelected(selected)
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className={
          onCreatePage
            ? TRADE_FULL_INPUT_MEDIA_UPLOAD_CLASS
            : chooseImageBtnClass
        }
      >
        {file ? "Change image" : "Choose image"}
      </button>
      {!onCreatePage ? (
        <input
          type="text"
          readOnly
          value={file?.name || ""}
          placeholder="No image selected"
          className={`mt-2 ${AUTH_MODAL_FIELD_INPUT_CLASS} h-9 text-xs`}
        />
      ) : null}
      {previewUrl ? (
        <TradeScreenshotImage
          src={previewUrl}
          preset={CONTENT_IMAGE_DISPLAY_PRESET}
          alt="Selected preview"
          className="mt-2 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)]"
          logContext="achievement-upload-preview"
        />
      ) : form.image_url && !removeImage ? (
        <div className="mt-2 space-y-2">
          <TradeScreenshotImage
            src={form.image_url}
            preset={CONTENT_IMAGE_DISPLAY_PRESET}
            alt="Current achievement image"
            className="rounded-md border border-[color:var(--tt-border)]"
            logContext="achievement-upload-existing"
          />
          <button
            type="button"
            onClick={() => setRemoveImage(true)}
            className="rounded border border-red-400/40 px-2 py-0.5 text-[11px] text-red-300 hover:bg-red-500/10"
          >
            Delete image
          </button>
        </div>
      ) : removeImage ? (
        <p className="mt-2 text-xs text-amber-300">
          Image will be removed when you save.
        </p>
      ) : null}
    </>
  )

  const achievementImageUpload = (
    <div className="min-w-0">
      <span className={formLabelClass}>Achievement image</span>
      <div className={`${formImageShellClass} mt-1.5`}>
        {achievementImageControls}
      </div>
    </div>
  )

  const formBody = (
    <>
        {error ? (
          <div className={formErrorClass}>
            {error}
          </div>
        ) : null}

        {onCreatePage ? (
          <div className={achievementPageShellClass}>
            <div className={achievementFieldStackClass}>
          <label className={formLabelClass}>
            Achievement Type
            <CustomSelect
              value={form.achievement_type}
              disabled={lockAchievementType}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, achievement_type: val }))
              }
              className="mt-1.5"
              triggerClassName={formSelectTriggerClass}
              menuClassName={
                onCreatePage
                  ? `fixed z-[10070] max-h-60 overflow-y-auto rounded-lg border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] shadow-lg ${CREATE_V2_PORTAL_MENU_CLASS}`
                  : OVERLAY_DROPDOWN_MENU_CLASS
              }
              options={ACHIEVEMENT_TYPE_OPTIONS.map((option) => ({
                label: option.label,
                value: option.value,
              }))}
            />
          </label>
          <label className={formLabelClass}>
            Title
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. First payout from Apex"
              className={formFieldClass}
            />
          </label>
          <label className={formLabelClass}>
            Trading Account
            <TradeAccountPicker
              className="mt-1.5"
              triggerId="achievement-account-trigger"
              accounts={accounts}
              isPro={isPro}
              selectedAccount={selectedAccount}
              onSelect={syncSelectedAccountToForm}
              onOpenCreate={() => setShowCreateAccountModal(true)}
              showExternalCreateButton={false}
            />
          </label>
          {isPayoutAchievementType(form.achievement_type) ? (
            <label className={formLabelClass}>
              Payout Amount (USD)
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={form.payout_amount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    payout_amount: e.target.value
                      .replace(/[^\d.]/g, "")
                      .replace(/(\..*)\./g, "$1"),
                  }))
                }
                placeholder="3500"
                className={formFieldClass}
              />
            </label>
          ) : null}
          <label className={formLabelClass}>
            Achieved Date
            <NativeDateInput
              className={
                onCreatePage
                  ? "mt-1.5 h-[var(--tt-control-height)] rounded-[var(--tt-radius-md)] border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)]"
                  : `mt-1.5 ${OVERLAY_DATE_FIELD_CLASS}`
              }
              value={form.achieved_at}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, achieved_at: e.target.value }))
              }
            />
          </label>

          <label className={formLabelClass}>
            Description
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="What happened and why it matters..."
              className={formTextareaClass}
            />
          </label>

          <div className={CREATE_V2_VISIBILITY_ROW_CLASS}>
            <p className="text-sm text-[color:var(--tt-text)]">Visibility</p>
            <label className="inline-flex items-center gap-2 text-sm text-[color:var(--tt-text)]">
              <input
                type="checkbox"
                checked={form.is_public}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, is_public: e.target.checked }))
                }
                className="h-4 w-4 rounded border-[color:var(--tt-border-strong)] accent-[color:var(--tt-accent)]"
              />
              Public
            </label>
          </div>
            </div>
            {achievementImageUpload}
          </div>
        ) : (
        <div className={formGridClass}>
          <label className={formLabelClass}>
            Achievement Type
            <CustomSelect
              value={form.achievement_type}
              disabled={lockAchievementType}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, achievement_type: val }))
              }
              className="mt-1.5"
              triggerClassName={formSelectTriggerClass}
              menuClassName={OVERLAY_DROPDOWN_MENU_CLASS}
              options={ACHIEVEMENT_TYPE_OPTIONS.map((option) => ({
                label: option.label,
                value: option.value,
              }))}
            />
          </label>
          <label className={formLabelClass}>
            Title
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. First payout from Apex"
              className={formFieldClass}
            />
          </label>
          <label className={`${formLabelClass} sm:col-span-2`}>
            Trading Account
            <TradeAccountPicker
              className="mt-1.5"
              triggerId="achievement-account-trigger"
              accounts={accounts}
              isPro={isPro}
              selectedAccount={selectedAccount}
              onSelect={syncSelectedAccountToForm}
              onOpenCreate={() => setShowCreateAccountModal(true)}
              showExternalCreateButton={false}
            />
          </label>
          {isPayoutAchievementType(form.achievement_type) ? (
            <label className={formLabelClass}>
              Payout Amount (USD)
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={form.payout_amount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    payout_amount: e.target.value
                      .replace(/[^\d.]/g, "")
                      .replace(/(\..*)\./g, "$1"),
                  }))
                }
                placeholder="3500"
                className={formFieldClass}
              />
            </label>
          ) : null}
          <label className={formLabelClass}>
            Achieved Date
            <NativeDateInput
              className={`mt-1.5 ${OVERLAY_DATE_FIELD_CLASS}`}
              value={form.achieved_at}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, achieved_at: e.target.value }))
              }
            />
          </label>
          <label className={formLabelClass}>
            Upload Image
            <div className={formImageShellClass}>{achievementImageControls}</div>
          </label>
          <label className={`${formLabelClass} sm:col-span-2`}>
            Description
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="What happened and why it matters..."
              className={formTextareaClass}
            />
          </label>
          <div className={formVisibilityClass}>
            <p className="text-sm text-slate-200">Visibility</p>
            <label className="inline-flex items-center gap-2 text-sm text-gray-100">
              <input
                type="checkbox"
                checked={form.is_public}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, is_public: e.target.checked }))
                }
                className="h-4 w-4 rounded border-[color:var(--tt-border-strong)] accent-[color:var(--tt-accent)]"
              />
              Public
            </label>
          </div>
        </div>
        )}
    </>
  )

  const auxiliaryModals = (
    <>
      <ImageCropModal
        open={cropModalOpen}
        file={imageCrop.cropSourceFile}
        preset={CONTENT_IMAGE_V2_PRESET}
        onCancel={imageCrop.handleCropCancel}
        onSave={imageCrop.handleCropSave}
      />
      <FeedbackModal {...feedbackModalProps} />
      <CreateAccountModal
        open={showCreateAccountModal}
        onClose={() => {
          if (!creatingAccount) setShowCreateAccountModal(false)
        }}
        onSave={handleCreateAccountSave}
      />
      <Modal
        open={payoutConfirmOpen}
        onClose={() => {
          if (!recordingPayout) {
            setPayoutConfirmOpen(false)
            pendingAchievementSaveRef.current = false
          }
        }}
        title="Record Payout"
        size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setPayoutConfirmOpen(false)
                pendingAchievementSaveRef.current = false
              }}
              className={`${UI_BUTTON_SECONDARY} px-4 py-2 text-sm font-medium`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setPayoutConfirmOpen(false)
                setPayoutSetupKey((key) => key + 1)
                setPayoutSetupOpen(true)
              }}
              className={`${UI_BUTTON_PRIMARY} px-4 py-2 text-sm font-medium`}
            >
              Continue
            </button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-gray-300">
          Recording a payout will begin a new payout cycle. Historical trades and
          lifetime statistics will remain unchanged. Current payout cycle progress
          will reset.
        </p>
      </Modal>
      {payoutSetupContext ? (
        <PayoutSetupModal
          key={payoutSetupKey}
          open={payoutSetupOpen}
          onClose={() => {
            if (!recordingPayout) {
              setPayoutSetupOpen(false)
              pendingAchievementSaveRef.current = false
            }
          }}
          onSubmit={handlePayoutSetupSubmit}
          busy={recordingPayout}
          accountBaseBalance={payoutSetupContext.startingBalance}
          balanceBeforePayout={payoutSetupContext.balanceBeforePayout}
          defaultDrawdownBehavior={payoutSetupContext.defaultDrawdownBehavior}
          defaultRememberDrawdownBehavior={
            payoutSetupContext.defaultRememberDrawdownBehavior
          }
          initialPayoutAmount={
            Number(String(form.payout_amount).replace(/,/g, "")) || undefined
          }
        />
      ) : null}
      {evalContinuanceModals}
    </>
  )

  if (!open && layout === "modal") return null

  if (layout === "page") {
    return (
      <>
        {formBody}
        {auxiliaryModals}
      </>
    )
  }

  return (
    <>
    <ScrollableModalShell
      open={open}
      onClose={handleClose}
      ariaLabel={heading}
      belowNavbar
      closeDisabled={busy}
      overlayClassName="z-[150] bg-black/75 backdrop-blur-md"
      backdropClassName="bg-transparent"
      panelClassName={`max-w-3xl ${AUTH_MODAL_PANEL_BASE_CLASS} shadow-2xl`}
      headerClassName="border-[color:var(--tt-border)] px-4 pb-3 pt-4 sm:px-6"
      bodyClassName="px-4 sm:px-6"
      footerClassName="border-[color:var(--tt-border)] px-4 py-4 sm:px-6"
      header={
        <>
          <h2 className={OVERLAY_PANEL_TITLE_CLASS}>{heading}</h2>
          <p className="mt-0.5 text-sm text-[color:var(--tt-text-secondary)]">{subheading}</p>
        </>
      }
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            className={`h-10 px-4 text-sm font-medium ${UI_BUTTON_SECONDARY}`}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveAchievement()}
            className={`h-10 px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${UI_BUTTON_PRIMARY}`}
          >
            {submitLabel}
          </button>
        </div>
      }
    >
      {formBody}
    </ScrollableModalShell>
      {auxiliaryModals}
    </>
  )
}
