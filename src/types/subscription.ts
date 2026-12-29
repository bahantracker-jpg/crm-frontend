export type SubscriptionStatus = 'active' | 'paused' | 'cancelled'
export type BillTiming = 'advance' | 'arrears'
export type BillingInterval = 1 | 2 | 3 | 6 | 12

export interface Subscription {
  id: number
  client_id: number
  client: { id: number; name: string; billing_mode: 'prepaid' | 'postpaid' | string | null } | null
  product_id: number
  product: { id: number; name: string; unit_price: number } | null
  device_id: number | null
  device: { id: number; imei: string } | null
  phone_number?: string | null
  quantity: number
  /** Override price; null = use the product's price. */
  unit_price: number | null
  effective_unit_price: number
  interval_months: BillingInterval
  auto_bill: boolean
  bill_timing: BillTiming
  next_issue_date: string | null
  last_issued_at: string | null
  ends_on: string | null
  status: SubscriptionStatus
  paused_at: string | null
  pause_reason: string | null
  /** quantity × effective price × interval, incl. product VAT. */
  projected_amount: number
  notes: string | null
}

export interface SubscriptionEvent {
  id: number
  event: string
  note: string | null
  invoice: { id: number; invoice_number: string } | null
  user: string | null
  created_at: string | null
}

export interface SubscriptionInvoice {
  id: number
  invoice_number: string
  period_start: string | null
  period_end: string | null
  invoice_total: number
  amount_due: number
  status: string
}

export interface BillingPayment {
  payment_id: number
  amount: number
  method: string | null
  reference: string | null
  date: string | null
}

export interface BillingPeriod extends SubscriptionInvoice {
  issue_date: string | null
  due_date: string | null
  paid: number
  overdue: boolean
  auto_paid_from_balance: boolean
  payments: BillingPayment[]
}

export interface NextPeriod {
  issue_on: string
  period_start: string
  period_end: string
  amount: number
}

export interface BillingTotals {
  periods: number
  billed: number
  paid: number
  outstanding: number
  overdue_periods: number
}

export interface SubscriptionDetail extends Subscription {
  events: SubscriptionEvent[]
  invoices: BillingPeriod[]
  next_period?: NextPeriod | null
  totals?: BillingTotals
}

export interface SubscriptionCreateInput {
  client_id: number
  product_id: number
  device_id: number
  phone_number?: string | null
  quantity?: number
  unit_price?: number | null
  interval_months: number
  auto_bill: boolean
  bill_timing?: BillTiming | null
  start_date?: string | null
  ends_on?: string | null
  notes?: string | null
}

export interface SubscriptionUpdateInput {
  device_id?: number
  phone_number?: string | null
  quantity?: number
  unit_price?: number | null
  interval_months?: number
  auto_bill?: boolean
  bill_timing?: BillTiming
  next_issue_date?: string
  ends_on?: string | null
  notes?: string | null
}

export interface RunDueResult {
  issued: number
  skipped: number
}

export interface IssueNowResult {
  invoice_id: number
  invoice_number: string
}

export const INTERVAL_LABELS: Record<number, string> = {
  1: 'Monthly',
  2: 'Every 2 months',
  3: 'Quarterly',
  6: 'Half-yearly',
  12: 'Yearly',
}

export function cycleLabel(s: Pick<Subscription, 'interval_months' | 'bill_timing'>): string {
  return `${INTERVAL_LABELS[s.interval_months] ?? `Every ${s.interval_months} months`} · ${s.bill_timing}`
}
