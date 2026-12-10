<template>
  <div class="page">
    <PageHeader
      :title="sub ? `${sub.product?.name ?? 'Subscription'} #${sub.id}` : 'Subscription'"
      :subtitle="sub?.client?.name ? `Recurring billing for ${sub.client.name}` : 'Recurring billing'"
    >
      <template #actions>
        <template v-if="sub && canEdit('sales.subscriptions')">
          <button v-if="sub.status === 'active'" type="button" class="btn btn-primary" :disabled="busy" @click="billNow">Bill now</button>
          <button v-if="sub.status !== 'cancelled'" type="button" class="btn btn-secondary" :disabled="busy" @click="openEdit">Edit</button>
          <button v-if="sub.status === 'active'" type="button" class="btn btn-secondary" :disabled="busy" @click="openPause">Pause</button>
          <button v-if="sub.status === 'paused'" type="button" class="btn btn-secondary" :disabled="busy" @click="openResume">Resume</button>
          <button v-if="sub.status !== 'cancelled'" type="button" class="btn btn-ghost btn-danger" :disabled="busy" @click="cancelOpen = true">Cancel</button>
        </template>
        <RouterLink class="btn btn-secondary" to="/subscriptions">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!sub" class="card table-empty">Subscription not found.</div>

    <template v-else>
      <div class="card-grid sub-summary">
        <div class="card kpi-card">
          <p class="kpi-label">Projected next invoice</p>
          <p class="kpi-value"><MoneyText :value="sub.projected_amount" /></p>
          <p class="kpi-sub">{{ Number(sub.quantity) }} × <MoneyText :value="sub.effective_unit_price" /> × {{ sub.interval_months }} mo + VAT</p>
        </div>
        <div class="card kpi-card" :class="{ 'kpi-card--red': overdue }">
          <p class="kpi-label">Next invoice date</p>
          <p class="kpi-value kpi-value--sm">{{ sub.status === 'cancelled' ? '—' : sub.status === 'paused' ? 'On hold' : (sub.next_issue_date ?? '—') }}</p>
          <p v-if="overdue" class="kpi-sub kpi-sub--red">Overdue — billed on the next run</p>
          <p v-else-if="sub.last_issued_at" class="kpi-sub">Last issued {{ sub.last_issued_at }}</p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Cycle</p>
          <p class="kpi-value kpi-value--sm">{{ cycleLabel(sub) }}</p>
          <p class="kpi-sub">{{ sub.bill_timing === 'advance' ? 'Bills on the first day of each period' : 'Bills the day after each period ends' }}</p>
        </div>
        <div class="card kpi-card" :class="{ 'kpi-card--green': sub.status === 'active', 'kpi-card--red': sub.status === 'cancelled' }">
          <p class="kpi-label">Status</p>
          <p style="margin-top: 0.35rem"><StatusBadge :status="sub.status" /></p>
          <p v-if="sub.status === 'paused'" class="kpi-sub">
            Since {{ (sub.paused_at ?? '').slice(0, 10) }}{{ sub.pause_reason ? ` · ${sub.pause_reason}` : '' }}
          </p>
          <p v-else-if="sub.ends_on" class="kpi-sub">Ends {{ sub.ends_on }}</p>
        </div>
      </div>

      <section class="card settings" style="margin-bottom: 1.25rem">
        <div class="settings-head">
          <h3 class="sub-h">Settings</h3>
          <button v-if="sub.status !== 'cancelled' && canEdit('sales.subscriptions')" type="button" class="btn btn-secondary btn-sm" @click="openEdit">Edit</button>
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label>Client</label>
            <p>
              <RouterLink v-if="sub.client" class="link" :to="`/clients/${sub.client_id}`">{{ sub.client.name }}</RouterLink>
              <StatusBadge v-if="sub.client?.billing_mode" :status="sub.client.billing_mode" style="margin-left: 0.4rem" />
            </p>
          </div>
          <div class="form-field"><label>Product</label><p>{{ sub.product?.name ?? '—' }}</p></div>
          <div class="form-field">
            <label>Device</label>
            <p>
              <RouterLink v-if="sub.device" class="doc-link" :to="`/devices/${sub.device_id}`">{{ sub.device.imei }}</RouterLink>
              <span v-else>—</span>
            </p>
          </div>
          <div class="form-field"><label>Quantity</label><p>{{ Number(sub.quantity) }}</p></div>
          <div class="form-field">
            <label>Unit price (per month)</label>
            <p>
              <MoneyText :value="sub.effective_unit_price" />
              <span class="muted">{{ sub.unit_price !== null ? ' (override)' : ' (product price)' }}</span>
            </p>
          </div>
          <div class="form-field">
            <label>Settlement</label>
            <p>{{ sub.auto_bill ? 'Auto-settle from credit balance' : 'Manual (invoice stays due)' }}</p>
          </div>
          <div class="form-field"><label>Ends on</label><p>{{ sub.ends_on ?? 'Open-ended' }}</p></div>
          <div class="form-field"><label>Last issued</label><p>{{ sub.last_issued_at ?? '—' }}</p></div>
          <div class="form-field wide"><label>Notes</label><p>{{ sub.notes || '—' }}</p></div>
        </div>
        <p class="help">Pause stops billing; on resume, billing restarts from the resume date and paused months are never billed. Cancel is final.</p>
      </section>

      <div class="sub-bottom">
        <section>
          <h3 class="sub-h">Invoices</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Period</th>
                  <th>Status</th>
                  <th class="align-right">Total</th>
                  <th class="align-right">Due</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="inv in sub.invoices" :key="inv.id">
                  <td><RouterLink class="doc-link" :to="`/invoices/${inv.id}`">{{ inv.invoice_number }}</RouterLink></td>
                  <td>{{ inv.period_start ?? '—' }} → {{ inv.period_end ?? '—' }}</td>
                  <td><StatusBadge :status="inv.status" /></td>
                  <td class="align-right"><MoneyText :value="inv.invoice_total" /></td>
                  <td class="align-right"><MoneyText :value="inv.amount_due" /></td>
                </tr>
                <tr v-if="!sub.invoices.length"><td colspan="5" class="table-empty">No invoices issued yet.</td></tr>
              </tbody>
            </table>
          </div>
          <RouterLink v-if="sub.invoices.length" class="link small" :to="`/invoices?subscription_id=${sub.id}`">All invoices for this subscription →</RouterLink>
        </section>

        <section class="card">
          <h3 class="sub-h">History</h3>
          <ol class="timeline">
            <li v-for="ev in sub.events" :key="ev.id" class="tl-item" :class="`tl-item--${ev.event}`">
              <div class="tl-head">
                <strong class="tl-event">{{ ev.event.replace(/_/g, ' ') }}</strong>
                <span class="muted">{{ formatTs(ev.created_at) }}</span>
              </div>
              <p v-if="ev.note" class="tl-note">{{ ev.note }}</p>
              <p class="tl-meta">
                <RouterLink v-if="ev.invoice" class="doc-link" :to="`/invoices/${ev.invoice.id}`">{{ ev.invoice.invoice_number }}</RouterLink>
                <span v-if="ev.user" class="muted">{{ ev.invoice ? ' · ' : '' }}by {{ ev.user }}</span>
              </p>
            </li>
            <li v-if="!sub.events.length" class="muted">No events yet.</li>
          </ol>
        </section>
      </div>
    </template>

    <ConfirmDialog
      :open="cancelOpen"
      title="Cancel this subscription?"
      message="Cancellation is final — no further invoices will be issued and it cannot be resumed."
      confirm-label="Cancel subscription"
      cancel-label="Keep it"
      @confirm="cancelSub"
      @cancel="cancelOpen = false"
    />

    <Teleport to="body">
      <!-- Pause -->
      <div v-if="pauseOpen" class="modal-backdrop" @click.self="pauseOpen = false">
        <form class="modal-panel" @submit.prevent="pause">
          <h2>Pause subscription</h2>
          <p class="help">Billing stops now. Paused months are never billed — there are no arrears on resume.</p>
          <div class="form-field">
            <label>Reason (optional)</label>
            <input v-model="pauseReason" maxlength="255" placeholder="e.g. vehicle off the road" />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="pauseOpen = false">Back</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Pause</button>
          </div>
        </form>
      </div>

      <!-- Resume -->
      <div v-if="resumeOpen" class="modal-backdrop" @click.self="resumeOpen = false">
        <form class="modal-panel" @submit.prevent="resume">
          <h2>Resume subscription</h2>
          <div class="form-field">
            <label>Resume billing on</label>
            <input v-model="resumeOn" type="date" :min="today" required />
          </div>
          <p class="help">
            The paused period will not be billed.
            {{ sub?.bill_timing === 'arrears' ? 'Arrears: the first invoice comes one cycle after the resume date.' : 'Advance: the first invoice is issued on the resume date.' }}
          </p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="resumeOpen = false">Back</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Resume</button>
          </div>
        </form>
      </div>

      <!-- Edit -->
      <div v-if="editOpen && sub" class="modal-backdrop" @click.self="editOpen = false">
        <form class="modal-panel modal-panel--wide" @submit.prevent="saveEdit">
          <h2>Edit subscription</h2>
          <p class="help">{{ sub.client?.name }} · {{ sub.product?.name }}. Changes apply to the next invoice onwards.</p>

          <div class="form-grid">
            <div class="form-field">
              <label>Device</label>
              <select v-model="edit.device_id">
                <option value="">No device</option>
                <option v-for="d in devices" :key="d.id" :value="d.id">{{ d.imei }}{{ d.model ? ` · ${d.model}` : '' }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Quantity</label>
              <input v-model.number="edit.quantity" type="number" min="0.01" step="0.01" required />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Unit price override (per month)</label>
              <input v-model="edit.unit_price" type="number" min="0" step="0.01" :placeholder="`Product price ${formatMoney(sub.product?.unit_price ?? 0)}`" />
              <small class="help">Leave empty to use the product price.</small>
            </div>
            <div class="form-field">
              <label>Billing cycle</label>
              <select v-model.number="edit.interval_months">
                <option v-for="i in BILLING_INTERVALS" :key="i.value" :value="Number(i.value)">{{ i.label }}</option>
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>Bill timing</label>
              <select v-model="edit.bill_timing">
                <option v-for="t in BILL_TIMINGS" :key="t.value" :value="t.value">{{ t.label }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Next invoice date</label>
              <input v-model="edit.next_issue_date" type="date" required />
            </div>
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>End date (optional)</label>
              <input v-model="edit.ends_on" type="date" />
              <small class="help">Billing stops automatically after this date.</small>
            </div>
            <div class="form-field">
              <label class="check">
                <input v-model="edit.auto_bill" type="checkbox" />
                Auto-settle from credit balance
              </label>
              <small class="help">Prepaid clients always auto-settle; opt-in for postpaid.</small>
            </div>
          </div>

          <div class="form-field">
            <label>Notes</label>
            <textarea v-model="edit.notes" rows="2" maxlength="1000" />
          </div>

          <div class="preview">
            <span>Projected amount per invoice (est.)</span>
            <strong><MoneyText :value="editPreview" /></strong>
          </div>

          <p v-if="editError" class="alert alert-error">{{ editError }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="editOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">{{ busy ? 'Saving…' : 'Save changes' }}</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { usePermissions } from '@/composables/usePermissions'
import { formatMoney } from '@/composables/useMoney'
import { useToastStore } from '@/stores/toast'
import { BILLING_INTERVALS, BILL_TIMINGS } from '@/constants/options'
import type { Device } from '@/types/device'
import { cycleLabel, type BillTiming, type IssueNowResult, type SubscriptionDetail, type SubscriptionUpdateInput } from '@/types/subscription'

const route = useRoute()
const toast = useToastStore()
const { canEdit } = usePermissions()

const id = Number(route.params.id)
const sub = ref<SubscriptionDetail | null>(null)
const loading = ref(true)
const busy = ref(false)
const today = new Date().toISOString().slice(0, 10)

const overdue = computed(() => sub.value?.status === 'active' && !!sub.value.next_issue_date && sub.value.next_issue_date < today)

function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

function formatTs(v: string | null) {
  if (!v) return ''
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

async function load() {
  try {
    const s = await unwrapData<SubscriptionDetail>(api.get(`/subscriptions/${id}`))
    sub.value = { ...s, events: s.events ?? [], invoices: s.invoices ?? [] }
  } catch {
    sub.value = null
  } finally {
    loading.value = false
  }
}

async function run(fn: () => Promise<unknown>, ok: string, fail: string) {
  busy.value = true
  try {
    await fn()
    toast.push(ok, 'success')
    await load()
    return true
  } catch (e) {
    toast.push(errMsg(e, fail), 'error')
    return false
  } finally {
    busy.value = false
  }
}

// Pause
const pauseOpen = ref(false)
const pauseReason = ref('')
function openPause() {
  pauseReason.value = ''
  pauseOpen.value = true
}
async function pause() {
  if (await run(() => api.post(`/subscriptions/${id}/pause`, { reason: pauseReason.value.trim() || null }), 'Subscription paused', 'Pause failed'))
    pauseOpen.value = false
}

// Resume
const resumeOpen = ref(false)
const resumeOn = ref(today)
function openResume() {
  resumeOn.value = today
  resumeOpen.value = true
}
async function resume() {
  if (await run(() => api.post(`/subscriptions/${id}/resume`, { resume_on: resumeOn.value || null }), 'Subscription resumed', 'Resume failed'))
    resumeOpen.value = false
}

// Cancel
const cancelOpen = ref(false)
async function cancelSub() {
  cancelOpen.value = false
  await run(() => api.post(`/subscriptions/${id}/cancel`, {}), 'Subscription cancelled', 'Cancel failed')
}

// Bill now
async function billNow() {
  if (!confirm('Issue the next period’s invoice now (ahead of schedule)?')) return
  busy.value = true
  try {
    const r = await unwrapData<IssueNowResult>(api.post(`/subscriptions/${id}/issue-now`))
    toast.push(`Invoice ${r.invoice_number} issued`, 'success')
    await load()
  } catch (e) {
    toast.push(errMsg(e, 'Billing failed'), 'error')
  } finally {
    busy.value = false
  }
}

// Edit
const editOpen = ref(false)
const editError = ref('')
const devices = ref<Device[]>([])
const edit = reactive({
  device_id: '' as number | '',
  quantity: 1,
  unit_price: '' as string | number,
  interval_months: 1,
  bill_timing: 'advance' as BillTiming,
  next_issue_date: '',
  ends_on: '',
  auto_bill: true,
  notes: '',
})

const editPreview = computed(() => {
  const s = sub.value
  if (!s) return 0
  const price = edit.unit_price !== '' && edit.unit_price !== null ? Number(edit.unit_price) || 0 : Number(s.product?.unit_price ?? 0)
  // Derive VAT factor from the server's own projection so we don't need the product's vat_rate.
  const serverNet = Number(s.quantity) * Number(s.effective_unit_price) * Math.max(1, s.interval_months)
  const vatFactor = serverNet > 0 ? Number(s.projected_amount) / serverNet : 1
  return Math.round((Number(edit.quantity) || 0) * price * Math.max(1, Number(edit.interval_months) || 1) * vatFactor * 100) / 100
})

async function openEdit() {
  const s = sub.value
  if (!s) return
  Object.assign(edit, {
    device_id: s.device_id ?? '',
    quantity: Number(s.quantity),
    unit_price: s.unit_price ?? '',
    interval_months: s.interval_months,
    bill_timing: s.bill_timing,
    next_issue_date: s.next_issue_date ?? today,
    ends_on: s.ends_on ?? '',
    auto_bill: s.auto_bill,
    notes: s.notes ?? '',
  })
  editError.value = ''
  editOpen.value = true
  try {
    const res = await api.get<{ data: Device[] | { data?: Device[] } }>('/devices', { params: { client_id: s.client_id, per_page: 100 } })
    const d = res.data.data
    const list = Array.isArray(d) ? d : (d.data ?? [])
    // Keep the current device selectable even if the list doesn't include it.
    if (s.device && !list.some((x) => x.id === s.device!.id)) list.unshift({ id: s.device.id, imei: s.device.imei } as Device)
    devices.value = list
  } catch {
    devices.value = s.device ? [{ id: s.device.id, imei: s.device.imei } as Device] : []
  }
}

async function saveEdit() {
  busy.value = true
  editError.value = ''
  const payload: SubscriptionUpdateInput = {
    device_id: edit.device_id === '' ? null : edit.device_id,
    quantity: Number(edit.quantity),
    unit_price: edit.unit_price === '' || edit.unit_price === null ? null : Number(edit.unit_price),
    interval_months: Number(edit.interval_months),
    auto_bill: edit.auto_bill,
    bill_timing: edit.bill_timing,
    next_issue_date: edit.next_issue_date,
    ends_on: edit.ends_on || null,
    notes: edit.notes.trim() || null,
  }
  try {
    await api.patch(`/subscriptions/${id}`, payload)
    toast.push('Subscription updated', 'success')
    editOpen.value = false
    await load()
  } catch (e) {
    editError.value = errMsg(e, 'Save failed')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.sub-summary {
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  margin-bottom: 1.25rem;
}
.kpi-value--sm {
  font-size: 1.05rem;
}
.kpi-sub {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}
.kpi-sub--red {
  color: var(--brand-deep);
}
.settings-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;
}
.sub-h {
  font-size: 0.95rem;
  margin-bottom: 0.5rem;
}
.wide {
  grid-column: 1 / -1;
}
.help {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0 0 0.75rem;
}
.form-field .help {
  margin: 0;
}
.settings > .help {
  margin: 0;
}
.muted {
  color: var(--color-text-muted);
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
.small {
  display: inline-block;
  font-size: 0.82rem;
  margin-top: 0.5rem;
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
.sub-bottom {
  display: grid;
  grid-template-columns: 1fr minmax(280px, 380px);
  gap: 1.25rem;
  align-items: start;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
}
.tl-item {
  position: relative;
  padding: 0 0 0.9rem 1.1rem;
  border-left: 2px solid var(--color-border);
  margin-left: 0.3rem;
}
.tl-item::before {
  content: '';
  position: absolute;
  left: -6px;
  top: 0.3rem;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--ink);
}
.tl-item--paused::before,
.tl-item--cancelled::before {
  background: var(--brand);
}
.tl-item--resumed::before,
.tl-item--created::before {
  background: var(--color-success);
}
.tl-item:last-child {
  padding-bottom: 0;
}
.tl-head {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.85rem;
}
.tl-event {
  text-transform: capitalize;
}
.tl-note {
  font-size: 0.85rem;
  margin: 0.15rem 0 0;
}
.tl-meta {
  font-size: 0.78rem;
  margin: 0.15rem 0 0;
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
  align-items: baseline;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  margin-bottom: 1rem;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-sm);
  background: #fafafa;
}
.preview strong {
  font-size: 1.2rem;
}
@media (max-width: 860px) {
  .sub-bottom {
    grid-template-columns: 1fr;
  }
}
</style>
