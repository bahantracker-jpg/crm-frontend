export type PaymentStatus = 'pending' | 'approved' | 'rejected' | 'void'

export interface Payment {
  id: number
  client_id: number
  client?: { id: number; name: string }
  amount: number
  amount_final?: number | null
  effective_amount?: number
  status: PaymentStatus
  auto_applied?: boolean
  approved_at?: string | null
  reference?: string | null
  payment_method?: string | null
  transaction_id?: string | null
  notes?: string | null
}
