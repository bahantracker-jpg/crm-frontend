export interface QuotationItem {
  id?: number
  product_id?: number | null
  description: string
  quantity: number
  unit_price: number
  months: number
  row_discount: number
  vat_rate: number
  row_net?: number
  vat_amount?: number
  line_total?: number
}

export interface Quotation {
  id: number
  client_id: number
  client?: { id: number; name: string; company_name?: string | null; email?: string | null; work_phone?: string | null }
  quotation_number?: string | null
  status: string
  issue_date?: string | null
  valid_until?: string | null
  subtotal?: number
  header_discount?: number
  fee_type?: 'none' | 'fixed' | 'percentage'
  fee_amount?: number
  fee_total?: number
  total: number
  quotation_total?: number
  notes?: string | null
  items?: QuotationItem[]
  invoice_id?: number | null
  converted_at?: string | null
}
