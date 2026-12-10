#!/usr/bin/env python3
"""One-shot scaffold for MyTrack CRM frontend source files."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "src"

FILES: dict[str, str] = {}

def add(path: str, content: str) -> None:
    FILES[path] = content


# --- types ---
add("types/api.ts", '''export interface ApiEnvelope<T = unknown> {
  success: boolean
  message: string
  data: T
}

export interface Paginated<T> {
  data: T[]
  meta?: {
    current_page?: number
    last_page?: number
    per_page?: number
    total?: number
  }
  links?: Record<string, string | null>
}
''')

add("types/auth.ts", '''export interface AuthRole {
  id: number
  name: string
  display_name?: string | null
}

export interface AuthUser {
  id: number
  name: string
  email: string
  is_active: boolean
  is_super_admin: boolean
  roles: AuthRole[]
  permissions: string[]
}

export interface LoginPayload {
  token: string
  user: AuthUser
}
''')

add("types/client.ts", '''export type ClientLifeStage =
  | 'lead'
  | 'opportunity'
  | 'followup_call'
  | 'demo_installation'
  | 'subscriber'
  | 'customer'
  | 'discontinued'
  | 'tmp_suspended'
  | 'lifetime_free'
  | 'registered'

export type ClientCategory =
  | 'individual'
  | 'corporate'
  | 'distributor'
  | 'installation_point'
  | 'referral_seller'
  | 'affiliate'
  | 'technician'

export interface Client {
  id: number
  name: string
  email?: string | null
  work_phone?: string | null
  alt_phone?: string | null
  home_address?: string | null
  life_stage: ClientLifeStage
  life_stage_label?: string
  category: ClientCategory
  category_label?: string
  kam_employee_id?: number | null
  created_at?: string
  balance?: number
}

export interface Vehicle {
  id: number
  client_id: number
  registration_no?: string | null
  imei?: string | null
  model?: string | null
  status?: string | null
}

export interface ClientBalance {
  balance: number
  total_payments: number
  total_invoiced: number
  amount_due: number
}
''')

add("types/product.ts", '''export interface Product {
  id: number
  name: string
  sku?: string | null
  unit_price: number
  vat_rate: number
  description?: string | null
  is_active: boolean
}
''')

add("types/invoice.ts", '''export interface InvoiceLineInput {
  id?: number
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  months: number
  row_discount: number
  vat_rate: number
}

export interface InvoiceLineComputed extends InvoiceLineInput {
  row_net: number
  vat_amount: number
  line_total: number
}

export type InvoiceStatus = 'draft' | 'sent' | 'partial' | 'paid' | 'void'
export type FeeType = 'none' | 'percentage' | 'fixed'

export interface Invoice {
  id: number
  client_id: number
  client?: { id: number; name: string }
  invoice_number?: string | null
  status: InvoiceStatus
  issue_date: string
  due_date?: string | null
  header_discount: number
  fee_type: FeeType
  fee_amount: number
  subtotal: number
  after_discount: number
  fee_total: number
  invoice_total: number
  amount_due: number
  lines?: InvoiceLineComputed[]
}
''')

add("types/payment.ts", '''export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'void'

export interface Payment {
  id: number
  client_id: number
  client?: { id: number; name: string }
  amount: number
  amount_final?: number | null
  status: PaymentStatus
  payment_date: string
  reference?: string | null
  method?: string | null
}
''')

add("types/ticket.ts", '''export interface Ticket {
  id: number
  client_id: number
  client?: { id: number; name: string }
  subject: string
  status: string
  priority: string
  created_at: string
}

export interface TicketComment {
  id: number
  ticket_id: number
  user_id: number
  body: string
  user?: { name: string }
  created_at: string
}
''')

add("types/dashboard.ts", '''export interface DashboardKpis {
  clients_total: number
  active_customers: number
  pipeline_value: number
  overdue_invoices: number
  open_tickets: number
  revenue_mtd: number
}

export interface PipelineColumn {
  life_stage: string
  label: string
  count: number
  clients?: { id: number; name: string }[]
}

export interface OverdueInvoice {
  id: number
  invoice_number?: string | null
  client_name: string
  amount_due: number
  due_date?: string | null
}

export interface DashboardSummary {
  kpis: DashboardKpis
  pipeline: PipelineColumn[]
  overdue: OverdueInvoice[]
}
''')

add("types/quotation.ts", '''export interface Quotation {
  id: number
  client_id: number
  client?: { id: number; name: string }
  quotation_number?: string | null
  status: string
  valid_until?: string | null
  total: number
}
''')

add("types/employee.ts", '''export interface Employee {
  id: number
  name: string
  email?: string | null
  phone?: string | null
  department?: string | null
  is_active: boolean
}
''')

add("types/index.ts", '''export * from './api'
export * from './auth'
export * from './client'
export * from './product'
export * from './invoice'
export * from './payment'
export * from './ticket'
export * from './dashboard'
export * from './quotation'
export * from './employee'
''')

# --- api ---
add("api/client.ts", '''import axios, { type AxiosResponse } from 'axios'
import type { ApiEnvelope } from '@/types/api'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth_token')
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

export async function unwrapData<T>(promise: Promise<AxiosResponse<ApiEnvelope<T>>>): Promise<T> {
  const { data } = await promise
  return data.data
}

export default api
''')

# --- composables ---
add("composables/useMoney.ts", '''const formatter = new Intl.NumberFormat('en-BD', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatMoney(value: number | string | null | undefined): string {
  const n = typeof value === 'string' ? parseFloat(value) : (value ?? 0)
  if (Number.isNaN(n)) return '৳0.00'
  return `৳${formatter.format(n)}`
}

export function useMoney() {
  return { formatMoney, roundMoney }
}
''')

add("composables/useInvoiceCalculator.ts", '''import { computed, type Ref } from 'vue'
import type { FeeType, InvoiceLineInput, InvoiceLineComputed } from '@/types/invoice'
import { roundMoney } from '@/composables/useMoney'

export interface InvoiceCalcHeader {
  header_discount: number
  fee_type: FeeType
  fee_amount: number
}

export function calculateLine(line: InvoiceLineInput): InvoiceLineComputed {
  const qty = Number(line.quantity) || 0
  const unitPrice = Number(line.unit_price) || 0
  const months = Math.max(Number(line.months) || 1, 1)
  const rowDiscount = Number(line.row_discount) || 0
  const vatRate = Number(line.vat_rate) || 0

  const rowNet = roundMoney(qty * unitPrice * months - rowDiscount)
  const vatAmount = roundMoney((rowNet * vatRate) / 100)
  const lineTotal = roundMoney(rowNet + vatAmount)

  return {
    ...line,
    row_net: rowNet,
    vat_amount: vatAmount,
    line_total: lineTotal,
  }
}

export function calculateInvoiceTotals(
  lines: InvoiceLineComputed[],
  header: InvoiceCalcHeader,
) {
  const subtotal = roundMoney(lines.reduce((sum, l) => sum + l.line_total, 0))
  const afterDiscount = roundMoney(subtotal - (Number(header.header_discount) || 0))
  let feeTotal = 0
  if (header.fee_type === 'percentage') {
    feeTotal = roundMoney((afterDiscount * (Number(header.fee_amount) || 0)) / 100)
  } else if (header.fee_type === 'fixed') {
    feeTotal = roundMoney(Number(header.fee_amount) || 0)
  }
  const invoiceTotal = roundMoney(afterDiscount + feeTotal)
  return { subtotal, afterDiscount, feeTotal, invoiceTotal }
}

export function useInvoiceCalculator(
  lines: Ref<InvoiceLineInput[]>,
  header: Ref<InvoiceCalcHeader>,
) {
  const computedLines = computed(() => lines.value.map(calculateLine))
  const totals = computed(() => calculateInvoiceTotals(computedLines.value, header.value))
  return { computedLines, totals, calculateLine }
}
''')

add("composables/usePermissions.ts", '''import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'

export function usePermissions() {
  const auth = useAuthStore()
  const isSuperAdmin = computed(() => auth.user?.is_super_admin ?? false)

  function hasPermission(slug: string): boolean {
    if (isSuperAdmin.value) return true
    return auth.user?.permissions?.includes(slug) ?? false
  }

  function canAccessModule(base: string): boolean {
    return hasPermission(`${base}.access`)
  }

  function canCreate(base: string): boolean {
    return hasPermission(`${base}.create`)
  }

  function canEdit(base: string): boolean {
    return hasPermission(`${base}.edit`)
  }

  function canDestroy(base: string): boolean {
    return hasPermission(`${base}.destroy`)
  }

  return { isSuperAdmin, hasPermission, canAccessModule, canCreate, canEdit, canDestroy }
}
''')

add("composables/useLifeStages.ts", '''import type { ClientLifeStage } from '@/types/client'

export const LIFE_STAGE_LABELS: Record<ClientLifeStage, string> = {
  lead: 'Lead',
  opportunity: 'Opportunity',
  followup_call: 'Follow-up Call',
  demo_installation: 'Demo / Installation',
  subscriber: 'Subscriber',
  customer: 'Customer',
  discontinued: 'Discontinued',
  tmp_suspended: 'Temp. Suspended',
  lifetime_free: 'Lifetime Free',
  registered: 'Registered',
}

export const PIPELINE_STAGES: ClientLifeStage[] = [
  'lead',
  'opportunity',
  'followup_call',
  'demo_installation',
  'subscriber',
  'customer',
]

export function lifeStageLabel(stage: string): string {
  return LIFE_STAGE_LABELS[stage as ClientLifeStage] ?? stage.replace(/_/g, ' ')
}
''')

print("Base types/composables defined", len(FILES))

for rel, content in FILES.items():
    path = ROOT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")

print(f"Wrote {len(FILES)} files under {ROOT}")
