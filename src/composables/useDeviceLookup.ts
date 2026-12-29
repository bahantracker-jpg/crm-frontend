import type { Ref } from 'vue'
import api from '@/api/client'
import type { DeviceLookup, TagDevice } from '@/types/invoiceBuilder'

type Body = { data: TagDevice[] | { data?: TagDevice[] } }
const rows = (b: Body): TagDevice[] => (Array.isArray(b.data) ? b.data : (b.data.data ?? []))

/**
 * Searches devices for the invoice builder. A device is *sellable* while the company still owns it
 * (in stock, or assigned to this client but not sold yet) — that is what the old picker missed.
 */
export function useDeviceLookup(clientId: Ref<number>) {
  let seq = 0

  async function lookup(term: string): Promise<DeviceLookup> {
    const id = clientId.value
    if (!id) return { sell: [], service: [] }
    const mine = ++seq
    const search = term.trim() ? { search: term.trim() } : {}
    const base = { per_page: 20, ...search }
    const [stock, assigned, all] = await Promise.all([
      api.get<Body>('/devices', { params: { ...base, status: 'in_stock', ownership: 'company' } }),
      api.get<Body>('/devices', { params: { ...base, client_id: id, ownership: 'company' } }),
      api.get<Body>('/devices', { params: { ...base, client_id: id } }),
    ])
    if (mine !== seq) return { sell: [], service: [] }

    const sellable = new Map<number, TagDevice>()
    for (const d of [...rows(stock.data), ...rows(assigned.data)]) {
      if (!d.sold_invoice_id && d.ownership !== 'client') sellable.set(d.id, d)
    }
    return { sell: [...sellable.values()], service: rows(all.data) }
  }

  return { lookup }
}
