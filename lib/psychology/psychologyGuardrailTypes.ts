export type PsychologyGuardrailKind =
  | "consecutiveLosses"
  | "lowSleep"
  | "highStress"
  | "lowFocus"
  | "tradeCount"

export type PsychologyGuardrailNotice = {
  id: string
  title: string
  message: string
  kind: PsychologyGuardrailKind
}