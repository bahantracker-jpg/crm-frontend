import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([])
  let seq = 0

  function push(message: string, kind: ToastKind = 'info', ms = 4000) {
    const id = ++seq
    items.value.push({ id, message, kind })
    window.setTimeout(() => {
      items.value = items.value.filter((t) => t.id !== id)
    }, ms)
  }

  return { items, push }
})
