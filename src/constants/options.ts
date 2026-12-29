import type { FilterOption } from '@/components/FilterBar.vue'

const titled = (v: string) => v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
const opts = (values: string[]): FilterOption[] => values.map((value) => ({ value, label: titled(value) }))

export const CLIENT_CATEGORIES = opts(['personal', 'corporate', 'distributor', 'installation_point', 'referral_seller', 'affiliate', 'technician'])
export const LIFE_STAGES = opts(['lead', 'opportunity', 'followup_call', 'demo_installation', 'subscriber', 'customer', 'discontinued', 'tmp_suspended', 'lifetime_free', 'registered'])
export const BILLING_MODES: FilterOption[] = [
  { value: 'prepaid', label: 'Prepaid' },
  { value: 'postpaid', label: 'Postpaid' },
]
export const BALANCE_STATES: FilterOption[] = [
  { value: 'due', label: 'Has due' },
  { value: 'credit', label: 'Has credit' },
  { value: 'zero', label: 'Settled' },
]
/** `sent` is the stored value for an issued invoice nobody has paid yet. */
export const INVOICE_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  sent: 'Unpaid',
  partial: 'Partially paid',
  paid: 'Paid',
  void: 'Void',
}
export const INVOICE_STATUSES: FilterOption[] = Object.entries(INVOICE_STATUS_LABELS).map(([value, label]) => ({ value, label }))
export const PAYMENT_STATES: FilterOption[] = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partial', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'overdue', label: 'Overdue' },
]
export const PAYMENT_METHODS: FilterOption[] = [
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cash', label: 'Cash' },
  { value: 'bkash', label: 'bKash' },
  { value: 'mobile', label: 'Mobile wallet' },
]
export const PAYMENT_STATUSES = opts(['pending', 'approved', 'rejected', 'void'])
export const DEVICE_STATUSES = opts(['in_stock', 'assigned', 'active', 'suspended', 'inactive', 'discontinued'])
export const DEVICE_OWNERSHIP: FilterOption[] = [
  { value: 'company', label: 'Company owned' },
  { value: 'client', label: 'Sold to client' },
]
export const SIM_OPERATORS: FilterOption[] = [
  { value: 'gp', label: 'Grameenphone' },
  { value: 'robi', label: 'Robi' },
  { value: 'banglalink', label: 'Banglalink' },
  { value: 'teletalk', label: 'Teletalk' },
  { value: 'airtel', label: 'Airtel' },
]
export const SIM_STATUSES = opts(['in_stock', 'in_use', 'suspended', 'retired'])
export const SUBSCRIPTION_STATUSES = opts(['active', 'paused', 'cancelled'])
export const BILLING_INTERVALS: FilterOption[] = [
  { value: '1', label: 'Monthly' },
  { value: '2', label: 'Every 2 months' },
  { value: '3', label: 'Quarterly' },
  { value: '6', label: 'Half-yearly' },
  { value: '12', label: 'Yearly' },
]
export const BILL_TIMINGS: FilterOption[] = [
  { value: 'advance', label: 'In advance (start of period)' },
  { value: 'arrears', label: 'In arrears (after period)' },
]
export const DELIVERY_CHANNELS: FilterOption[] = [
  { value: 'email', label: 'E-mail (PDF attached)' },
  { value: 'sms', label: 'SMS (with PDF link)' },
]
export const TICKET_STATUSES = opts(['open', 'in_progress', 'resolved', 'closed'])
export const TICKET_PRIORITIES = opts(['low', 'normal', 'high', 'urgent'])
export const YES_NO: FilterOption[] = [
  { value: '1', label: 'Yes' },
  { value: '0', label: 'No' },
]
export const CAMPAIGN_STATUSES = opts(['draft', 'scheduled', 'sending', 'sent', 'cancelled'])
export const CAMPAIGN_CHANNELS: FilterOption[] = [
  { value: 'sms', label: 'SMS' },
  { value: 'email', label: 'E-mail' },
]
