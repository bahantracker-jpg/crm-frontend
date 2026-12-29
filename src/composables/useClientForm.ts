import type { BillingMode, Client, ClientCategory, ClientLifeStage } from '@/types/client'

/** Shared by the create and edit dialogs so both always offer the same fields. */
export function clientForm(c?: Client | null) {
  return {
    name: c?.name ?? '',
    email: c?.email ?? '',
    work_phone: c?.work_phone ?? '',
    alt_phone: c?.alt_phone ?? '',
    address: c?.address ?? '',
    life_stage: (c?.life_stage ?? 'lead') as ClientLifeStage,
    category: (c?.category ?? 'personal') as ClientCategory,
    billing_mode: (c?.billing_mode ?? 'prepaid') as BillingMode,
    company_name: c?.company_name ?? '',
    bin: c?.bin ?? '',
    contact_person_name: c?.contact_person_name ?? '',
    contact_person_designation: c?.contact_person_designation ?? '',
    contact_person_phone: c?.contact_person_phone ?? '',
    contact_person_alt_phone: c?.contact_person_alt_phone ?? '',
    contact_person_email: c?.contact_person_email ?? '',
    office_address: c?.office_address ?? '',
    grace_days: c?.grace_days ?? 7,
    marketing_opt_out: !!c?.marketing_opt_out,
  }
}

export type ClientForm = ReturnType<typeof clientForm>

export function isCompanyCategory(category: ClientCategory) {
  return category === 'corporate' || category === 'distributor'
}
