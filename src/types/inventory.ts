import type { Device } from './device'

export type SimOperator = 'gp' | 'robi' | 'banglalink' | 'teletalk' | 'airtel'
export type SimStatus = 'in_stock' | 'in_use' | 'suspended' | 'retired'
export type PurchaseItemType = 'device' | 'sim' | 'other'

/** Laravel pluck() returns [] when empty, an object otherwise. */
export type CountMap = Record<string, number> | []

export interface InventorySummary {
  devices: {
    total: number
    by_status: CountMap
    in_stock: number
    ready_bundles: number
    without_sim: number
    demo_pool: number
    sold: number
  }
  sims: {
    total: number
    by_status: CountMap
    available: number
    by_operator: CountMap
    monthly_cost: number
  }
}

export interface Warehouse {
  id: number
  name: string
  code?: string | null
  city?: string | null
}

export interface PurchaseLine {
  id: number
  purchase_id: number
  item_type: PurchaseItemType
  description: string | null
  model: string | null
  quantity: number
  unit_cost: string | number
  line_total: string | number
}

export interface PurchaseDevice {
  id: number
  purchase_id: number
  imei: string
  model: string | null
  status: string
  client_id: number | null
  is_demo: boolean | number
  client?: { id: number; name: string } | null
}

export interface PurchaseSim {
  id: number
  purchase_id: number
  msisdn: string
  operator: SimOperator
  status: SimStatus
  device_id: number | null
}

export interface Purchase {
  id: number
  purchase_number: string
  vendor_name: string
  reference: string | null
  purchase_date: string
  warehouse_id: number | null
  total_cost: string | number
  notes: string | null
  created_at?: string
  warehouse?: { id: number; name: string } | null
  creator?: { id: number; name: string } | null
  devices_count?: number
  sim_cards_count?: number
  lines?: PurchaseLine[]
  devices?: PurchaseDevice[]
  sim_cards?: PurchaseSim[]
}

export interface PurchaseLineInput {
  item_type: PurchaseItemType
  model: string | null
  description: string | null
  unit_cost: number
  quantity?: number
  identifiers?: string[]
}

export interface PurchaseInput {
  vendor_name: string
  reference: string | null
  purchase_date: string
  warehouse_id: number | null
  notes: string | null
  lines: PurchaseLineInput[]
}

/** Row shape from GET /sim-cards (SimCardController::present). */
export interface SimCardRow {
  id: number
  msisdn: string
  iccid: string | null
  operator: SimOperator
  plan: string | null
  status: SimStatus
  monthly_cost: number
  last_recharged_at: string | null
  device: { id: number; imei: string; client: string | null } | null
}

export interface SimRecharge {
  id: number
  sim_card_id: number
  amount: string | number
  recharged_on: string
  reference: string | null
  note: string | null
  created_at?: string
  creator?: { id: number; name: string } | null
}

export interface SimAssignment {
  id: number
  sim_card_id: number
  device_id: number
  attached_at: string | null
  detached_at: string | null
  detach_reason: string | null
  device?: { id: number; imei: string; model: string | null } | null
}

/** GET /sim-cards/:id */
export interface SimCardDetail {
  id: number
  msisdn: string
  iccid: string | null
  operator: SimOperator
  plan: string | null
  status: SimStatus
  device_id: number | null
  purchase_id: number | null
  warehouse_id: number | null
  unit_cost: string | number | null
  monthly_cost: string | number | null
  activated_at: string | null
  last_recharged_at: string | null
  notes: string | null
  created_at?: string
  device?: { id: number; imei: string; model: string | null; client?: { id: number; name: string } | null } | null
  purchase?: { id: number; purchase_number: string; vendor_name: string; purchase_date: string } | null
  recharges: SimRecharge[]
  assignments: SimAssignment[]
  total_recharged: number
}

export type DeviceOwnership = 'company' | 'client'

export interface DeviceSimCard {
  id: number
  msisdn: string
  iccid: string | null
  operator: SimOperator
  status: SimStatus
}

export interface DeviceEventRow {
  id: number
  event: string
  from_status: string | null
  to_status: string | null
  note: string | null
  sim: string | null
  user: string | null
  created_at: string | null
}

export interface DeviceSimHistoryRow {
  id: number
  msisdn: string | null
  operator: string | null
  attached_at: string | null
  detached_at: string | null
  detach_reason: string | null
}

export interface DeviceSubscriptionRow {
  id: number
  product: string | null
  status: string
  interval_months: number
  next_issue_date: string | null
}

export interface DeviceInvoiceRow {
  id: number
  invoice_number: string
  status: string
  invoice_total: number
  service_months: number
}

/** GET /devices/:id (DeviceResource with all relations loaded). */
export interface DeviceDetail extends Omit<Device, 'status' | 'client'> {
  status: string
  ownership: DeviceOwnership
  is_demo: boolean
  sold_invoice_id: number | null
  unit_cost: number | null
  purchase_id: number | null
  warehouse_id: number | null
  sim_card?: DeviceSimCard | null
  purchase?: { id: number; purchase_number: string; vendor_name: string; purchase_date: string | null } | null
  warehouse?: { id: number; name: string } | null
  sim_history?: DeviceSimHistoryRow[]
  events?: DeviceEventRow[]
  subscriptions?: DeviceSubscriptionRow[]
  invoices?: DeviceInvoiceRow[]
  client?: { id: number; name: string; phone?: string | null; company_name?: string | null } | null
  vehicle?: { id: number; plate_number?: string | null; make?: string | null; model?: string | null } | null
}
