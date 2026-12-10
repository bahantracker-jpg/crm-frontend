import type { ClientLifeStage } from '@/types/client'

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
