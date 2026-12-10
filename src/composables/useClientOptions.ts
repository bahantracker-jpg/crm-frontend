import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Paginated } from '@/types/api'
import type { FilterOption } from '@/components/FilterBar.vue'

type ClientLite = { id: number; name: string }

const cache = ref<FilterOption[] | null>(null)

/** Client dropdown options for filter bars (cached per session). */
export function useClientOptions() {
  const options = ref<FilterOption[]>(cache.value ?? [])
  if (!cache.value) {
    unwrapData<ClientLite[] | Paginated<ClientLite>>(api.get('/clients', { params: { per_page: 500 } }))
      .then((data) => {
        const list = Array.isArray(data) ? data : (data.data ?? [])
        cache.value = list.map((c) => ({ value: String(c.id), label: c.name }))
        options.value = cache.value
      })
      .catch(() => {})
  }
  return options
}
