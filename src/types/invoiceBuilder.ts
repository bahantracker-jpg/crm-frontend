export type LineKind = 'device' | 'service' | 'custom'

export interface TagDevice {
  id: number
  imei: string
  model?: string | null
  status?: string
  ownership?: string
  client_id?: number | null
  sold_invoice_id?: number | null
  sim_card?: { id: number; msisdn: string } | null
}

/** device = one-time hardware sale · service = monthly billing tied to an IMEI · custom = any one-time charge. */
export interface BuilderLine {
  key: number
  kind: LineKind
  product_id: number | null
  description: string
  quantity: number
  unit_price: number
  months: number
  row_discount: number
  vat_rate: number
  devices: TagDevice[]
}

export interface ProductLite {
  id: number
  name: string
  unit_price: number
  vat_rate: number
  is_recurring?: boolean
  activates_device?: boolean
  type?: string | null
}

export interface DeviceLookup {
  /** Unsold company devices: in stock, or already assigned to this client. */
  sell: TagDevice[]
  /** Every device that belongs to this client (candidates for a monthly service). */
  service: TagDevice[]
}
