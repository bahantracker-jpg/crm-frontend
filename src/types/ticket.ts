export interface TicketEvent {
  id: number
  event: string
  from_status?: string | null
  to_status?: string | null
  note?: string | null
  created_at: string
  user?: { name: string }
}

export interface Ticket {
  id: number
  number?: string | null
  client_id: number
  client?: { id: number; name: string; email?: string | null; work_phone?: string | null }
  subject: string
  description?: string | null
  status: string
  priority: string
  assigned_to?: number | null
  assignee?: { id: number; name: string } | null
  created_at: string
  type?: { name: string }
  comments?: TicketComment[]
  events?: TicketEvent[]
}

export interface TicketComment {
  id: number
  ticket_id?: number
  user_id?: number
  body: string
  thread?: 'customer' | 'internal'
  is_internal?: boolean
  from_customer?: boolean
  notified_customer?: boolean
  attachment?: { name: string; size: number } | null
  user?: { id?: number; name: string } | null
  created_at: string
}
