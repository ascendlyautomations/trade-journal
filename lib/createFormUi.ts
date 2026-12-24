/** Shared Web V2 chrome for `/create/*` composers (IMP-09A / Phase 3). */

export const CREATE_V2_LABEL_CLASS =
  "block text-xs font-medium text-[color:var(--tt-text-secondary)]"

export const CREATE_V2_SECTION_TITLE_CLASS =
  "text-sm font-semibold text-[color:var(--tt-text)]"

export const CREATE_V2_FORM_SECTION_CLASS = "tt-create-v2-form-section space-y-3"

export const CREATE_V2_FIELD_CLASS =
  "tt-create-v2-field mt-1.5 w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] px-3 text-sm text-[color:var(--tt-text)] outline-none transition focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)]"

export const CREATE_V2_FIELD_CONTROL_CLASS = `${CREATE_V2_FIELD_CLASS} h-[var(--tt-control-height)]`

export const CREATE_V2_FIELD_TEXTAREA_CLASS = `${CREATE_V2_FIELD_CLASS} min-h-[5rem] py-2`

export const CREATE_V2_COMPOSER_TEXTAREA_CLASS =
  "tt-create-v2-composer-textarea mb-4 w-full resize-none rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-3 text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-placeholder)] outline-none transition focus-visible:ring-2 focus-visible:ring-[color:var(--tt-ring)] max-md:min-h-[8rem]"

export const CREATE_V2_SELECT_TRIGGER_CLASS = `${CREATE_V2_FIELD_CONTROL_CLASS} flex cursor-pointer items-center justify-between text-left`

export const CREATE_V2_AMOUNT_PROMINENT_CLASS = `${CREATE_V2_FIELD_CLASS} tt-create-v2-amount-prominent h-12 text-lg font-semibold tabular-nums`

export const CREATE_V2_ERROR_BANNER_CLASS =
  "mb-4 rounded-lg border border-[color:color-mix(in_srgb,var(--tt-error)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--tt-error)_10%,transparent)] px-3 py-2 text-sm text-[color:var(--tt-error)]"

export const CREATE_V2_SUMMARY_CARD_CLASS =
  "grid gap-3 rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-4 py-3 text-sm sm:grid-cols-2"

export const CREATE_V2_MEDIA_PICKER_SUFFIX = "tt-create-v2-media-picker"

export const CREATE_V2_MEDIA_PICKER_CLASS = `tt-create-media-picker ${CREATE_V2_MEDIA_PICKER_SUFFIX} flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-[color:var(--tt-accent)]`

export const CREATE_V2_MEDIA_PICKER_TALL_CLASS = `${CREATE_V2_MEDIA_PICKER_CLASS} tt-create-media-picker--tall flex-col text-center`

/** Compact dashed upload card (create pages — not full-height dropzone). */
export const CREATE_V2_MEDIA_PICKER_CARD_CLASS = `${CREATE_V2_MEDIA_PICKER_CLASS} flex-col gap-1 py-4 text-center`

export const CREATE_V2_ATTACHMENT_BUTTON_CLASS = "tt-create-secondary-button"

export const CREATE_V2_LIST_PANEL_CLASS =
  "tt-create-v2-list divide-y divide-[color:var(--tt-border)] rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)]"

export const CREATE_V2_PORTAL_MENU_CLASS = "tt-create-v2-portaled-menu"

export const CREATE_V2_VISIBILITY_ROW_CLASS =
  "flex items-center justify-between rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-3 py-2.5"

export const CREATE_V2_IMAGE_UPLOAD_SHELL_CLASS =
  "mt-1.5 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-2.5"