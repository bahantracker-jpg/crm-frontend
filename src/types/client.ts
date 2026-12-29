export type ClientLifeStage =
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
  | 'personal'
  | 'corporate'
  | 'distributor'
  | 'installation_point'
  | 'referral_seller'
  | 'affiliate'
  | 'technician'

export type BillingMode = 'prepaid' | 'postpaid'

export interface Client {
  id: number
  name: string
  email?: string | null
  work_phone?: string | null
  alt_phone?: string | null
  home_address?: string | null
  address?: string | null
  office_address?: string | null
  company_name?: string | null
  bin?: string | null
  contact_person_name?: string | null
  contact_person_designation?: string | null
  contact_person_phone?: string | null
  contact_person_alt_phone?: string | null
  contact_person_email?: string | null
  grace_days?: number
  life_stage: ClientLifeStage
  life_stage_label?: string
  category: ClientCategory
  category_label?: string
  billing_mode?: BillingMode
  kam_employee_id?: number | null
  created_at?: string
  balance?: number
  reward_points?: number | null
  marketing_opt_out?: boolean
}

export interface Vehicle {
  id: number
  client_id: number
  plate_number?: string | null
  registration_no?: string | null
  make?: string | null
  imei?: string | null
  model?: string | null
  year?: number | null
  status?: string | null
}

export interface ClientBalance {
  balance: number
  total_payments: number
  total_invoiced: number
  amount_due: number
}
