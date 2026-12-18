import { ref } from 'vue'
export type ToastType = 'success' | 'error' | 'info'
export interface ToastItem { id: number; message: string; type: ToastType }
export const toasts = ref<ToastItem[]>([])
let nextId = 1
export function notify(message: string, type: ToastType = 'success') {
  const id = nextId++
  toasts.value.push({ id, message, type })
  window.setTimeout(() => { toasts.value = toasts.value.filter((item) => item.id !== id) }, 3600)
}
export function dismissToast(id: number) {
  toasts.value = toasts.value.filter((item) => item.id !== id)
}
