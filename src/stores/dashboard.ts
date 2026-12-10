import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { DashboardSummary } from '@/types/dashboard'

export const useDashboardStore = defineStore('dashboard', () => {
  const summary = ref<DashboardSummary | null>(null)
  const loading = ref(false)

  async function fetchSummary() {
    loading.value = true
    try {
      summary.value = await unwrapData<DashboardSummary>(api.get('/dashboard'))
    } finally {
      loading.value = false
    }
  }

  return { summary, loading, fetchSummary }
})
