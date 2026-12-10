export interface InvoiceLineInput {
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
  client?: { id: number; name: string; email?: string | null; work_phone?: string | null }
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
  notes?: string | null
  auto_paid_from_balance?: boolean
  quotation_id?: number | null
  is_recurring?: boolean
  subscription_id?: number | null
  period_start?: string | null
  period_end?: string | null
  created_at?: string
  lines?: InvoiceLineComputed[]
  items?: InvoiceLineComputed[]
}
