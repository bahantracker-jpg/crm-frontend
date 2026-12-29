import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Payment } from '@/types/payment'
import type { Paginated } from '@/types/api'

export const usePaymentsStore = defineStore('payments', () => {
  const list = ref<Payment[]>([])
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Payment[] | Paginated<Payment>>(api.get('/payments', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function create(payload: unknown) {
    return unwrapData<Payment>(api.post('/payments', payload))
  }

  async function approve(id: number) {
    return unwrapData<Payment>(api.post(`/payments/${id}/approve`))
  }

  async function voidPayment(id: number, reason: string) {
    return unwrapData<Payment>(api.post(`/payments/${id}/void`, { reason }))
  }

  return { list, loading, fetchList, create, approve, voidPayment }
})
