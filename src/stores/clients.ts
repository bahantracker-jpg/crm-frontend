import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Client, ClientBalance } from '@/types/client'
import type { Paginated } from '@/types/api'

export const useClientsStore = defineStore('clients', () => {
  const list = ref<Client[]>([])
  const current = ref<Client | null>(null)
  const balance = ref<ClientBalance | null>(null)
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Client[] | Paginated<Client>>(api.get('/clients', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number) {
    loading.value = true
    try {
      current.value = await unwrapData<Client>(api.get(`/clients/${id}`))
    } finally {
      loading.value = false
    }
  }

  async function fetchBalance(id: number) {
    balance.value = await unwrapData<ClientBalance>(api.get(`/clients/${id}/balance`))
  }

  async function create(payload: Partial<Client>) {
    return unwrapData<Client>(api.post('/clients', payload))
  }

  async function update(id: number, payload: Partial<Client>) {
    return unwrapData<Client>(api.put(`/clients/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/clients/${id}`))
  }

  return { list, current, balance, loading, fetchList, fetchOne, fetchBalance, create, update, destroy }
})
