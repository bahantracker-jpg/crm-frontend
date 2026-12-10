export type CampaignChannel = 'sms' | 'email'
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled'
export type BodyFormat = 'text' | 'html'
export type RecipientStatus = 'queued' | 'sent' | 'failed'

export interface CampaignFilters {
  category?: string[]
  life_stage?: string[]
  billing_mode?: string[]
  city?: string | null
  has_due?: boolean | null
  client_ids?: number[]
}

export interface Campaign {
  id: number
  name: string
  channel: CampaignChannel
  subject: string | null
  body: string
  body_format: BodyFormat
  audience: string | null
  filters: CampaignFilters
  status: CampaignStatus
  scheduled_at: string | null
  started_at: string | null
  sent_at: string | null
  recipient_count: number
  sent_count: number
  failed_count: number
  skipped_count: number
  editable: boolean
  created_by: string | null
  created_at: string | null
}

export interface AudiencePreview {
  matched: number
  reachable: number
  opted_out: number
  no_contact: number
  sample: Array<{ id: number; name: string; recipient: string }>
}

export interface CampaignDetail extends Campaign {
  queued_count: number
  preview: AudiencePreview | null
  sample_text: string
  sample_subject?: string
  sample_client?: string | null
}

export interface CampaignPayload {
  name: string
  channel: CampaignChannel
  subject: string | null
  body: string
  body_format: BodyFormat
  filters: CampaignFilters
}

export interface CampaignRecipient {
  id: number
  client: { id: number; name: string } | null
  recipient: string
  status: RecipientStatus
  error: string | null
  sent_at: string | null
}
