export interface DashboardKpis {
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
