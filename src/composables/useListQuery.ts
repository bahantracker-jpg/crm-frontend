import { reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/api/client'
import type { Paginated } from '@/types/api'

export type FilterValues = Record<string, string>

export interface PageMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

/**
 * Server-side list state: filters + page, mirrored into the URL query so a
 * filtered view survives refresh and can be shared. Text filters debounce.
 */
export function useListQuery<T>(path: string, defaults: FilterValues, opts: { perPage?: number } = {}) {
  const route = useRoute()
  const router = useRouter()

  const filters = reactive<FilterValues>({ ...defaults })
  for (const key of Object.keys(defaults)) {
    const v = route.query[key]
    if (typeof v === 'string') filters[key] = v
  }
  const page = ref(Number(route.query.page) || 1)
  const rows = ref<T[]>([]) as { value: T[] }
  const meta = ref<PageMeta>({ current_page: 1, last_page: 1, per_page: opts.perPage ?? 20, total: 0 })
  const loading = ref(false)
  let seq = 0

  function activeParams(): Record<string, string | number> {
    const p: Record<string, string | number> = { page: page.value, per_page: opts.perPage ?? 20 }
    for (const [k, v] of Object.entries(filters)) if (v !== '' && v != null) p[k] = v
    return p
  }

  async function load() {
    const mine = ++seq
    loading.value = true
    try {
      const params = activeParams()
      const res = await api.get<{ data: T[] | Paginated<T>; meta?: Partial<PageMeta> }>(path, { params })
      if (mine !== seq) return // a newer request superseded this one
      const data = res.data.data
      const envMeta = res.data.meta
      if (Array.isArray(data)) {
        rows.value = data
        meta.value = {
          current_page: envMeta?.current_page ?? 1,
          last_page: envMeta?.last_page ?? 1,
          per_page: envMeta?.per_page ?? opts.perPage ?? 20,
          total: envMeta?.total ?? data.length,
        }
      } else {
        // Raw paginator bodies put paging info either in a nested meta or in the envelope meta.
        rows.value = data.data ?? []
        const m = data.meta ?? envMeta
        meta.value = {
          current_page: m?.current_page ?? 1,
          last_page: m?.last_page ?? 1,
          per_page: m?.per_page ?? opts.perPage ?? 20,
          total: m?.total ?? rows.value.length,
        }
      }
      const query: Record<string, string> = {}
      for (const [k, v] of Object.entries(params)) if (k !== 'per_page' && !(k === 'page' && v === 1)) query[k] = String(v)
      router.replace({ query })
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => ({ ...filters }),
    () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        page.value = 1
        load()
      }, 300)
    },
  )

  function setPage(p: number) {
    page.value = p
    load()
  }

  function reset() {
    Object.assign(filters, defaults)
  }

  function hasActiveFilters() {
    return Object.entries(filters).some(([k, v]) => v !== (defaults[k] ?? ''))
  }

  /** Query string of current filters, for export links that should match the view. */
  function filterParams() {
    const p = activeParams()
    delete p.page
    delete p.per_page
    return p
  }

  return { filters, page, rows, meta, loading, load, setPage, reset, hasActiveFilters, filterParams }
}
