import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Invoice } from '@/types/invoice'
import type { Paginated } from '@/types/api'

export const useInvoicesStore = defineStore('invoices', () => {
  const list = ref<Invoice[]>([])
  const current = ref<Invoice | null>(null)
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Invoice[] | Paginated<Invoice>>(api.get('/invoices', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number) {
    loading.value = true
    try {
      current.value = await unwrapData<Invoice>(api.get(`/invoices/${id}`))
    } finally {
      loading.value = false
    }
  }

  async function create(payload: unknown) {
    return unwrapData<Invoice>(api.post('/invoices', payload))
  }

  async function update(id: number, payload: unknown) {
    return unwrapData<Invoice>(api.put(`/invoices/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/invoices/${id}`))
    list.value = list.value.filter((i) => i.id !== id)
  }

  return { list, current, loading, fetchList, fetchOne, create, update, destroy }
})
