<template>
  <div class="page">
    <PageHeader title="Subscriptions" subtitle="Recurring billing for tracking plans and services">
      <template #actions>
        <button v-if="canEdit('sales.subscriptions')" type="button" class="btn btn-secondary" :disabled="running" @click="runConfirm = true">
          {{ running ? 'Running…' : 'Run due billing now' }}
        </button>
        <button v-if="canCreate('sales.subscriptions')" type="button" class="btn btn-primary" @click="openCreate()">New subscription</button>
      </template>
    </PageHeader>

    <div class="card-grid sub-kpis">
      <div class="card kpi-card kpi-card--green">
        <p class="kpi-label">Active</p>
        <p class="kpi-value">{{ kpi.active ?? '—' }}</p>
      </div>
      <div class="card kpi-card">
        <p class="kpi-label">Paused</p>
        <p class="kpi-value">{{ kpi.paused ?? '—' }}</p>
      </div>
      <div class="card kpi-card kpi-card--red">
        <p class="kpi-label">Due in next 7 days</p>
        <p class="kpi-value">{{ kpi.due7 ?? '—' }}</p>
      </div>
      <div class="card kpi-card kpi-card--dark">
        <p class="kpi-label">Monthly recurring revenue (est.)</p>
        <p class="kpi-value"><MoneyText v-if="kpi.mrr !== null" :value="kpi.mrr" /><span v-else>—</span></p>
        <p class="kpi-sub">Σ projected amount ÷ interval, active only{{ kpi.mrrPartial ? ' (first 2,000)' : '' }}</p>
      </div>
    </div>

    <div class="quick-tabs">
      <button v-for="t in quickTabs" :key="t.label" type="button" class="quick-tab" :class="{ 'quick-tab--on': isQuick(t) }" @click="applyQuick(t)">
        {{ t.label }}
      </button>
    </div>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value" empty-text="No subscriptions found.">
      <template #cell-client="{ row }">
        <RouterLink v-if="(row as SRow).client" class="link" :to="`/clients/${(row as SRow).client_id}`">{{ (row as SRow).client?.name }}</RouterLink>
        <span v-else>—</span>
      </template>
      <template #cell-product="{ row }">
        {{ (row as SRow).product?.name ?? '—' }}
        <span v-if="Number((row as SRow).quantity) !== 1" class="muted"> × {{ Number((row as SRow).quantity) }}</span>
      </template>
      <template #cell-device="{ row }">
        <RouterLink v-if="(row as SRow).device" class="doc-link" :to="`/devices/${(row as SRow).device_id}`">{{ (row as SRow).device?.imei }}</RouterLink>
        <span v-else class="muted">—</span>
      </template>
      <template #cell-cycle="{ row }">{{ cycleLabel(row as SRow) }}</template>
      <template #cell-next_issue_date="{ row }">
        <span v-if="(row as SRow).status === 'cancelled'" class="muted">—</span>
        <span v-else :class="{ overdue: isOverdue(row as SRow) }" :title="isOverdue(row as SRow) ? 'Overdue — will be billed on the next run' : undefined">
          {{ (row as SRow).next_issue_date ?? '—' }}
        </span>
      </template>
      <template #cell-projected_amount="{ value }"><MoneyText :value="value as number" /></template>
      <template #cell-auto_bill="{ value }">
        <StatusBadge :status="value ? 'active' : 'draft'" :label="value ? 'Auto' : 'Manual'" />
      </template>
      <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
      <template #actions="{ row }">
        <div class="row-actions">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/subscriptions/${(row as SRow).id}`">View</RouterLink>
          <template v-if="canEdit('sales.subscriptions')">
            <button v-if="(row as SRow).status === 'active'" type="button" class="btn btn-ghost btn-sm" :disabled="busyId === (row as SRow).id" @click="pause(row as SRow)">Pause</button>
            <button v-else-if="(row as SRow).status === 'paused'" type="button" class="btn btn-ghost btn-sm" :disabled="busyId === (row as SRow).id" @click="resume(row as SRow)">Resume</button>
            <button v-if="(row as SRow).status === 'active'" type="button" class="btn btn-ghost btn-sm" :disabled="busyId === (row as SRow).id" @click="billNow(row as SRow)">Bill now</button>
          </template>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <ConfirmDialog
      :open="runConfirm"
      title="Run due billing now?"
      message="Issues invoices for every active subscription whose next invoice date is today or earlier — the same job the scheduler runs daily."
      confirm-label="Run now"
      @confirm="runDue"
      @cancel="runConfirm = false"
    />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel modal-panel--wide" @submit.prevent="create">
          <h2>New subscription</h2>
          <p class="help">Bills quantity × unit price × months in the cycle, plus product VAT, every cycle.</p>

          <div class="form-field">
            <label>Client</label>
            <select v-model="form.client_id" required>
              <option value="" disabled>Select a client…</option>
              <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
            </select>
            <small v-if="clientMode" class="help">Billing mode: <strong>{{ clientMode }}</strong></small>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Product</label>
              <select v-model="form.product_id" required>
                <option value="" disabled>Select a product…</option>
                <optgroup v-if="recurringProducts.length" label="Recurring">
                  <option v-for="p in recurringProducts" :key="p.id" :value="p.id">{{ p.name }}</option>
                </optgroup>
                <optgroup :label="recurringProducts.length ? 'Other products' : 'Products'">
                  <option v-for="p in otherProducts" :key="p.id" :value="p.id">{{ p.name }}</option>
                </optgroup>
              </select>
            </div>
            <div class="form-field">
              <label>Device IMEI <span class="req">*</span></label>
              <DevicePicker v-model="form.device_id" :client-id="form.client_id" :disabled="!form.client_id" @select="onDevicePicked" />
              <small class="help">Search and select the tracker this subscription is for. It must be assigned to the client.</small>
            </div>
          </div>

          <div class="form-field">
            <label>Phone number (optional)</label>
            <input v-model="form.phone_number" type="tel" maxlength="32" placeholder="SIM / contact number, e.g. 01711000000" @input="phoneTouched = true" />
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Quantity</label>
              <input v-model.number="form.quantity" type="number" min="0.01" step="0.01" required />
            </div>
            <div class="form-field">
              <label>Unit price override (per month)</label>
              <input
                v-model="form.unit_price"
                type="number"
                min="0"
                step="0.01"
                :placeholder="selectedProduct ? `Product price ${formatMoney(Number(selectedProduct.unit_price))}` : 'Product price'"
              />
              <small class="help">Leave empty to use the product price.</small>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Billing cycle</label>
              <select v-model.number="form.interval_months" required>
                <option v-for="i in BILLING_INTERVALS" :key="i.value" :value="Number(i.value)">{{ i.label }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Bill timing</label>
              <select v-model="form.bill_timing">
                <option value="">Client default (prepaid → advance, postpaid → arrears)</option>
                <option v-for="t in BILL_TIMINGS" :key="t.value" :value="t.value">{{ t.label }}</option>
              </select>
              <small class="help">Advance bills on the first day of the period; arrears the day after it ends.</small>
            </div>
          </div>

          <div class="form-field">
            <label class="check">
              <input v-model="form.auto_bill" type="checkbox" />
              Auto-settle from the client's credit balance
            </label>
            <small class="help">Prepaid clients always auto-settle; for postpaid clients this is opt-in.</small>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Start date</label>
              <input v-model="form.start_date" type="date" />
              <small class="help">Defaults to today.</small>
            </div>
            <div class="form-field">
              <label>End date (optional)</label>
              <input v-model="form.ends_on" type="date" :min="form.start_date || undefined" />
              <small class="help">Billing stops automatically after this date.</small>
            </div>
          </div>

          <div class="form-field">
            <label>Notes</label>
            <textarea v-model="form.notes" rows="2" maxlength="1000" />
          </div>

          <div class="preview">
            <span>Projected amount per invoice</span>
            <strong><MoneyText :value="preview" /></strong>
            <small v-if="selectedProduct" class="help">
              {{ Number(form.quantity) || 0 }} × {{ formatMoney(effectivePrice) }} × {{ form.interval_months }} mo
              + {{ Number(selectedProduct.vat_rate) || 0 }}% VAT
            </small>
          </div>

          <p v-if="error" class="alert alert-error">{{ error }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Creating…' : 'Create subscription' }}</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { usePermissions } from '@/composables/usePermissions'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { formatMoney } from '@/composables/useMoney'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import MoneyText from '@/components/MoneyText.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { BILLING_INTERVALS, BILL_TIMINGS } from '@/constants/options'
import type { Product } from '@/types/product'
import type { Device } from '@/types/device'
import DevicePicker, { type PickerDevice } from '@/components/DevicePicker.vue'
import {
  cycleLabel,
  type IssueNowResult,
  type RunDueResult,
  type Subscription,
  type SubscriptionCreateInput,
} from '@/types/subscription'

type SRow = Subscription & Record<string, unknown>
type ListBody<T> = { data: T[] | { data?: T[]; meta?: { total?: number; last_page?: number } }; meta?: { total?: number; last_page?: number } }

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canCreate, canEdit } = usePermissions()
const clientOptions = useClientOptions()

// Captured before useListQuery rewrites the URL.
const wantsNew = route.query.new === '1'
const prefillClient = typeof route.query.client_id === 'string' ? Number(route.query.client_id) : null

const q = useListQuery<Subscription>('/subscriptions', {
  search: '',
  status: '',
  due_within: '',
  client_id: '',
  product_id: '',
  interval_months: '',
  bill_timing: '',
})

const today = new Date().toISOString().slice(0, 10)

function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

function listOf<T>(body: ListBody<T>): { rows: T[]; total: number; lastPage: number } {
  const d = body.data
  const rows = Array.isArray(d) ? d : (d.data ?? [])
  const meta = body.meta ?? (Array.isArray(d) ? undefined : d.meta)
  return { rows, total: meta?.total ?? rows.length, lastPage: meta?.last_page ?? 1 }
}

// ─── Products ─────────────────────────────────────────────────────────────
const products = ref<Product[]>([])
const recurringIds = ref<Set<number>>(new Set())
const recurringProducts = computed(() => products.value.filter((p) => recurringIds.value.has(p.id)))
const otherProducts = computed(() => products.value.filter((p) => !recurringIds.value.has(p.id)))

async function loadProducts() {
  const [all, rec] = await Promise.allSettled([
    api.get<ListBody<Product>>('/products', { params: { is_active: 1, per_page: 100 } }),
    api.get<ListBody<Product>>('/products', { params: { is_active: 1, is_recurring: 1, per_page: 100 } }),
  ])
  if (all.status === 'fulfilled') products.value = listOf(all.value.data).rows
  if (rec.status === 'fulfilled') recurringIds.value = new Set(listOf(rec.value.data).rows.map((p) => p.id))
}

// ─── Filters / tabs / table ───────────────────────────────────────────────
const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Client, product, IMEI, notes…' },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  { key: 'product_id', type: 'select', label: 'Product', options: products.value.map((p) => ({ value: String(p.id), label: p.name })) },
  { key: 'interval_months', type: 'select', label: 'Cycle', options: BILLING_INTERVALS },
  { key: 'bill_timing', type: 'select', label: 'Timing', options: BILL_TIMINGS },
])

interface QuickTab {
  label: string
  set: Record<string, string>
}
const quickTabs: QuickTab[] = [
  { label: 'All', set: { status: '', due_within: '' } },
  { label: 'Active', set: { status: 'active', due_within: '' } },
  { label: 'Paused', set: { status: 'paused', due_within: '' } },
  { label: 'Due in 7 days', set: { status: '', due_within: '7' } },
  { label: 'Cancelled', set: { status: 'cancelled', due_within: '' } },
]
function isQuick(t: QuickTab) {
  return Object.entries(t.set).every(([k, v]) => (q.filters[k] ?? '') === v)
}
function applyQuick(t: QuickTab) {
  Object.assign(q.filters, t.set)
}

const columns: DataTableColumn[] = [
  { key: 'client', label: 'Client' },
  { key: 'product', label: 'Product' },
  { key: 'device', label: 'Device IMEI' },
  { key: 'cycle', label: 'Cycle' },
  { key: 'next_issue_date', label: 'Next invoice' },
  { key: 'projected_amount', label: 'Projected', align: 'right' },
  { key: 'auto_bill', label: 'Settle' },
  { key: 'status', label: 'Status' },
]

const rows = computed(() => q.rows.value.map((s) => ({ ...s }) as SRow))

function isOverdue(s: Subscription) {
  return s.status === 'active' && !!s.next_issue_date && s.next_issue_date < today
}

// ─── KPIs ─────────────────────────────────────────────────────────────────
const kpi = reactive({
  active: null as number | null,
  paused: null as number | null,
  due7: null as number | null,
  mrr: null as number | null,
  mrrPartial: false,
})

async function loadKpis() {
  const count = async (params: Record<string, string | number>) =>
    listOf((await api.get<ListBody<Subscription>>('/subscriptions', { params: { ...params, per_page: 1 } })).data).total

  const [paused, due7] = await Promise.allSettled([count({ status: 'paused' }), count({ due_within: 7 })])
  kpi.paused = paused.status === 'fulfilled' ? paused.value : null
  kpi.due7 = due7.status === 'fulfilled' ? due7.value : null

  // MRR: page through active subscriptions (API caps per_page at 100).
  try {
    let page = 1
    let mrr = 0
    let lastPage = 1
    let total = 0
    const maxPages = 20
    do {
      const res = listOf((await api.get<ListBody<Subscription>>('/subscriptions', { params: { status: 'active', per_page: 100, page } })).data)
      total = res.total
      lastPage = res.lastPage
      for (const s of res.rows) mrr += Number(s.projected_amount || 0) / Math.max(1, Number(s.interval_months) || 1)
      page++
    } while (page <= lastPage && page <= maxPages)
    kpi.active = total
    kpi.mrr = Math.round(mrr * 100) / 100
    kpi.mrrPartial = lastPage > maxPages
  } catch {
    kpi.active = null
    kpi.mrr = null
  }
}

async function refresh() {
  await Promise.all([q.load(), loadKpis()])
}

// ─── Row actions ──────────────────────────────────────────────────────────
const busyId = ref<number | null>(null)

async function act(row: Subscription, fn: () => Promise<void>) {
  busyId.value = row.id
  try {
    await fn()
    await refresh()
  } finally {
    busyId.value = null
  }
}

function pause(row: Subscription) {
  const reason = prompt(`Pause ${row.client?.name ?? 'subscription'} — ${row.product?.name ?? ''}?\nBilling stops until resumed; paused months are never billed.\n\nReason (optional):`)
  if (reason === null) return
  return act(row, async () => {
    try {
      await api.post(`/subscriptions/${row.id}/pause`, { reason: reason.trim() || null })
      toast.push('Subscription paused', 'success')
    } catch (e) {
      toast.push(errMsg(e, 'Pause failed'), 'error')
    }
  })
}

function resume(row: Subscription) {
  if (!confirm('Resume billing from today? The paused period will not be billed.\n(Open the subscription to pick a later resume date.)')) return
  return act(row, async () => {
    try {
      await api.post(`/subscriptions/${row.id}/resume`, {})
      toast.push('Subscription resumed', 'success')
    } catch (e) {
      toast.push(errMsg(e, 'Resume failed'), 'error')
    }
  })
}

function billNow(row: Subscription) {
  if (!confirm(`Issue the next period's invoice for ${row.client?.name ?? 'this client'} now?`)) return
  return act(row, async () => {
    try {
      const r = await unwrapData<IssueNowResult>(api.post(`/subscriptions/${row.id}/issue-now`))
      toast.push(`Invoice ${r.invoice_number} issued`, 'success')
    } catch (e) {
      toast.push(errMsg(e, 'Billing failed'), 'error')
    }
  })
}

const runConfirm = ref(false)
const running = ref(false)
async function runDue() {
  runConfirm.value = false
  running.value = true
  try {
    const r = await unwrapData<RunDueResult>(api.post('/subscriptions/run-due'))
    toast.push(`Recurring run finished: ${r.issued} invoice${r.issued === 1 ? '' : 's'} issued, ${r.skipped} skipped`, r.issued ? 'success' : 'info', 6000)
    await refresh()
  } catch (e) {
    toast.push(errMsg(e, 'Recurring run failed'), 'error')
  } finally {
    running.value = false
  }
}

// ─── Create ───────────────────────────────────────────────────────────────
const modal = ref(false)
const saving = ref(false)
const error = ref('')
const clientMode = ref<string>('')

const blankForm = () => ({
  client_id: '' as number | '',
  product_id: '' as number | '',
  device_id: '' as number | '',
  phone_number: '',
  quantity: 1 as number,
  unit_price: '' as string | number,
  interval_months: 1,
  bill_timing: '' as '' | 'advance' | 'arrears',
  auto_bill: true,
  start_date: today,
  ends_on: '',
  notes: '',
})
const form = reactive(blankForm())

const selectedProduct = computed(() => products.value.find((p) => p.id === form.product_id) ?? null)
const effectivePrice = computed(() =>
  form.unit_price !== '' && form.unit_price !== null ? Number(form.unit_price) || 0 : Number(selectedProduct.value?.unit_price ?? 0),
)
const preview = computed(() => {
  const net = (Number(form.quantity) || 0) * effectivePrice.value * Math.max(1, Number(form.interval_months) || 1)
  const vat = Number(selectedProduct.value?.vat_rate ?? 0)
  return Math.round(net * (1 + vat / 100) * 100) / 100
})

watch(
  () => form.client_id,
  async (id) => {
    form.device_id = ''
    clientMode.value = ''
    if (!id) return
    const [cli] = await Promise.allSettled([
      unwrapData<{ billing_mode?: string | null }>(api.get(`/clients/${id}`)),
    ])
    if (form.client_id !== id) return
    if (cli.status === 'fulfilled') {
      const mode = cli.value.billing_mode ?? 'prepaid'
      clientMode.value = mode === 'postpaid' ? 'Postpaid — default timing: arrears' : 'Prepaid — default timing: advance, always auto-settles'
      form.auto_bill = mode !== 'postpaid'
    }
  },
)

const phoneTouched = ref(false)
/** Prefill the optional phone number from the device's SIM until the user types their own. */
function onDevicePicked(d: PickerDevice | null) {
  if (!phoneTouched.value) form.phone_number = d?.sim_card?.msisdn ?? ''
}

function openCreate(clientId?: number | null) {
  Object.assign(form, blankForm())
  phoneTouched.value = false
  if (clientId) form.client_id = clientId
  error.value = ''
  modal.value = true
}

async function create() {
  if (form.client_id === '' || form.product_id === '') return
  if (form.device_id === '') {
    error.value = 'Select the device (IMEI) for this subscription.'
    return
  }
  saving.value = true
  error.value = ''
  const payload: SubscriptionCreateInput = {
    client_id: form.client_id,
    product_id: form.product_id,
    device_id: form.device_id,
    phone_number: form.phone_number.trim() || null,
    quantity: Number(form.quantity) || 1,
    unit_price: form.unit_price === '' || form.unit_price === null ? null : Number(form.unit_price),
    interval_months: Number(form.interval_months),
    auto_bill: form.auto_bill,
    start_date: form.start_date || null,
    ends_on: form.ends_on || null,
    notes: form.notes.trim() || null,
  }
  if (form.bill_timing) payload.bill_timing = form.bill_timing
  try {
    const s = await unwrapData<Subscription>(api.post('/subscriptions', payload))
    toast.push(`Subscription created — first invoice ${s.next_issue_date ?? ''}`, 'success')
    modal.value = false
    router.push(`/subscriptions/${s.id}`)
  } catch (e) {
    error.value = errMsg(e, 'Could not create the subscription')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  refresh()
  loadProducts()
  if (wantsNew && canCreate('sales.subscriptions')) openCreate(prefillClient)
})
</script>

<style scoped>
.req {
  color: var(--color-danger);
}
.sub-kpis {
  margin-bottom: 1.1rem;
}
.kpi-sub {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}
.quick-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin-bottom: 0.6rem;
}
.quick-tab {
  border: 1px solid var(--color-border);
  background: #fff;
  border-radius: 999px;
  padding: 0.3rem 0.85rem;
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  color: var(--color-text-muted);
}
.quick-tab--on {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}
.link {
  color: var(--ink);
  font-weight: 600;
  text-decoration: none;
}
.link:hover {
  color: var(--brand-deep);
  text-decoration: underline;
}
.doc-link {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--brand-deep);
  text-decoration: none;
}
.doc-link:hover {
  text-decoration: underline;
}
.row-actions {
  display: flex;
  gap: 0.3rem;
  justify-content: flex-end;
}
.muted {
  color: var(--color-text-muted);
}
.overdue {
  color: var(--brand-deep);
  font-weight: 700;
}
.help {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0 0 0.75rem;
}
.form-field .help {
  margin: 0;
}
.check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  color: var(--ink) !important;
  font-size: 0.88rem !important;
}
.preview {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.35rem 0.75rem;
  padding: 0.75rem 0.9rem;
  margin-bottom: 1rem;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-sm);
  background: #fafafa;
}
.preview strong {
  font-size: 1.2rem;
}
.preview .help {
  margin: 0;
  flex-basis: 100%;
}
</style>
