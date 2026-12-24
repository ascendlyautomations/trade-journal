export type ToastType = "success" | "error" | "info" | "warning"

export type ToastItem = {
  id: string
  title?: string
  message: string
  type: ToastType
  duration: number
}

export type ToastInput = {
  message: string
  title?: string
  type?: ToastType
  duration?: number
}