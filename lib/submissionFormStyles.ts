/** Shared layout/styles for Feedback, Support, and related submission surfaces. */

import {
  AUTH_UTILITY_CARD_CLASS,
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_INPUT_CLASS,
  AUTH_UTILITY_LABEL_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_PAGE_PAD_CLASS,
  AUTH_UTILITY_PAGE_SHELL_CLASS,
  AUTH_UTILITY_TITLE_COMPACT_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

export const submissionPageShell = `${AUTH_UTILITY_PAGE_SHELL_CLASS} ${AUTH_UTILITY_PAGE_PAD_CLASS}`

export const submissionPageContainer = "mx-auto w-full max-w-2xl space-y-8"

export const submissionFormCard = AUTH_UTILITY_CARD_CLASS

export const submissionHistoryCard = AUTH_UTILITY_CARD_NESTED_CLASS

export const submissionTitle = `text-center ${AUTH_UTILITY_TITLE_COMPACT_CLASS} md:text-3xl`

export const submissionSubtitle = `mt-2 mb-6 text-center text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`

export const submissionLabel = AUTH_UTILITY_LABEL_CLASS

export const submissionInput = `${AUTH_UTILITY_INPUT_CLASS} mb-4`

export const submissionSelect = `mb-4 flex w-full min-w-0 cursor-pointer items-center justify-between rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-left text-sm text-[color:var(--tt-text)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)]`

export const submissionTextarea = `${AUTH_UTILITY_INPUT_CLASS} mb-4 resize-none`

export const submissionFilePicker = `mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]`

export const submissionFileBrowse =
  "rounded bg-[color:var(--tt-accent)] px-3 py-1 text-xs font-medium text-[color:var(--tt-on-accent)]"

export const submissionSubmitButton =
  "w-full rounded-xl bg-[color:var(--tt-accent)] py-3 font-semibold text-[color:var(--tt-on-accent)] transition hover:bg-[color:var(--tt-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"

export const submissionHistoryList =
  "mt-4 divide-y divide-[color:var(--tt-border)] rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)]"

export const submissionHistoryItem =
  "flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"

export const submissionStatusPill =
  "rounded bg-[color:var(--tt-surface-hover)] px-2 py-0.5 capitalize text-[color:var(--tt-text-secondary)]"