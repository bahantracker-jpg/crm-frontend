<template>
  <div class="page">
    <PageHeader :title="`Device ${d?.imei ?? ''}`" :subtitle="d ? `${d.model ?? 'GPS device'}${d.client ? ' · ' + d.client.name : ''}` : 'Device'">
      <template #actions>
        <BackButton fallback="/devices" />
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!d" class="card table-empty">Device not found.</div>

    <template v-else>
      <div v-if="can && actions.length" class="dd-actions card">
        <span class="dd-actions-label">Actions</span>
        <button
          v-for="a in actions"
          :key="a.id"
          type="button"
          class="btn btn-sm"
          :class="a.danger ? 'btn-ghost btn-danger' : a.primary ? 'btn-primary' : 'btn-secondary'"
          :disabled="busy"
          @click="openAction(a.id)"
        >
          {{ a.label }}
        </button>
      </div>

      <div class="dd-grid">
        <section class="card">
          <h3 class="dd-h">Identity</h3>
          <dl class="dd-dl">
            <dt>IMEI</dt><dd class="mono">{{ d.imei }}</dd>
            <dt>Model</dt><dd>{{ d.model ?? '—' }}</dd>
            <dt>Serial</dt><dd class="mono">{{ d.serial ?? '—' }}</dd>
            <dt>Status</dt>
            <dd>
              <StatusBadge :status="d.status" />
              <span v-if="d.is_demo" class="tag">Demo pool</span>
            </dd>
            <dt>Ownership</dt>
            <dd>
              <StatusBadge :status="d.ownership" :label="d.ownership === 'client' ? 'Sold to client' : 'Company owned'" />
              <RouterLink v-if="d.sold_invoice_id" class="link small" :to="`/invoices/${d.sold_invoice_id}`">sale invoice →</RouterLink>
            </dd>
            <dt>Expires</dt><dd :class="{ expired }">{{ dateOnly(d.expires_at) }}</dd>
            <dt>Activated</dt><dd>{{ dateOnly(d.activated_at) }}</dd>
            <dt>Last seen</dt><dd>{{ dateTime(d.last_seen_at) }}</dd>
            <template v-if="d.suspended_at">
              <dt>Suspended</dt><dd>{{ dateTime(d.suspended_at) }} <span v-if="d.suspend_reason" class="muted">({{ d.suspend_reason }})</span></dd>
            </template>
            <dt>Unit cost</dt><dd><MoneyText v-if="d.unit_cost !== null" :value="d.unit_cost" /><span v-else>—</span></dd>
            <dt>Purchase</dt>
            <dd>
              <RouterLink v-if="d.purchase" class="link" :to="`/inventory/purchases/${d.purchase.id}`">{{ d.purchase.purchase_number }}</RouterLink>
              <span v-if="d.purchase" class="muted"> · {{ d.purchase.vendor_name }}</span>
              <span v-else>—</span>
            </dd>
            <dt>Warehouse</dt><dd>{{ d.warehouse?.name ?? '—' }}</dd>
          </dl>
          <p v-if="d.notes" class="dd-notes">{{ d.notes }}</p>
        </section>

        <section class="card">
          <h3 class="dd-h">SIM card</h3>
          <template v-if="d.sim_card">
            <dl class="dd-dl">
              <dt>Number</dt>
              <dd><RouterLink class="doc-link" :to="`/inventory/sims/${d.sim_card.id}`">{{ d.sim_card.msisdn }}</RouterLink></dd>
              <dt>Operator</dt><dd>{{ operatorLabel(d.sim_card.operator) }}</dd>
              <dt>ICCID</dt><dd class="mono">{{ d.sim_card.iccid ?? '—' }}</dd>
              <dt>Status</dt><dd><StatusBadge :status="d.sim_card.status" /></dd>
            </dl>
          </template>
          <p v-else class="muted">No SIM in this device.</p>

          <h3 class="dd-h" style="margin-top: 1.25rem">Client</h3>
          <template v-if="d.client">
            <dl class="dd-dl">
              <dt>Name</dt>
              <dd><RouterLink class="link" :to="`/clients/${d.client.id}`">{{ d.client.name }}</RouterLink></dd>
              <template v-if="d.vehicle">
                <dt>Vehicle</dt>
                <dd>{{ vehicleLabel(d.vehicle) }}</dd>
              </template>
            </dl>
          </template>
          <p v-else class="muted">Not assigned to a client.</p>
        </section>
      </div>

      <h3 class="dd-h">Timeline</h3>
      <section class="table-wrap" style="margin-bottom: 1.25rem">
        <table class="data-table">
          <thead>
            <tr><th>When</th><th>Event</th><th>Status</th><th>SIM</th><th>Note</th><th>By</th></tr>
          </thead>
          <tbody>
            <tr v-for="e in events" :key="e.id">
              <td class="nowrap">{{ dateTime(e.created_at) }}</td>
              <td><strong>{{ humanize(e.event) }}</strong></td>
              <td class="nowrap">
                <template v-if="e.from_status || e.to_status">
                  <span>{{ humanize(e.from_status ?? '—') }}</span> → <span>{{ humanize(e.to_status ?? '—') }}</span>
                </template>
                <span v-else class="muted">—</span>
              </td>
              <td class="mono">{{ e.sim ?? '—' }}</td>
              <td>{{ e.note ?? '—' }}</td>
              <td>{{ e.user ?? 'System' }}</td>
            </tr>
            <tr v-if="!events.length"><td colspan="6" class="table-empty">No events recorded.</td></tr>
          </tbody>
        </table>
      </section>

      <h3 class="dd-h">SIM history</h3>
      <section class="table-wrap" style="margin-bottom: 1.25rem">
        <table class="data-table">
          <thead>
            <tr><th>Number</th><th>Operator</th><th>Attached</th><th>Removed</th><th>Reason</th></tr>
          </thead>
          <tbody>
            <tr v-for="h in d.sim_history ?? []" :key="h.id">
              <td class="mono">{{ h.msisdn ?? '—' }}</td>
              <td>{{ operatorLabel(h.operator) }}</td>
              <td>{{ dateTime(h.attached_at) }}</td>
              <td>{{ h.detached_at ? dateTime(h.detached_at) : 'Current' }}</td>
              <td>{{ h.detach_reason ? humanize(h.detach_reason) : '—' }}</td>
            </tr>
            <tr v-if="!(d.sim_history ?? []).length"><td colspan="5" class="table-empty">No SIM history.</td></tr>
          </tbody>
        </table>
      </section>

      <div class="dd-split">
        <section>
          <h3 class="dd-h">Subscriptions</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>#</th><th>Product</th><th>Every</th><th>Next issue</th><th>Status</th></tr>
              </thead>
              <tbody>
                <tr v-for="s in d.subscriptions ?? []" :key="s.id">
                  <td><RouterLink class="doc-link" :to="`/subscriptions/${s.id}`">#{{ s.id }}</RouterLink></td>
                  <td>{{ s.product ?? '—' }}</td>
                  <td>{{ s.interval_months }} mo</td>
                  <td>{{ s.next_issue_date ?? '—' }}</td>
                  <td><StatusBadge :status="s.status" /></td>
                </tr>
                <tr v-if="!(d.subscriptions ?? []).length"><td colspan="5" class="table-empty">No subscriptions.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h3 class="dd-h">Invoices</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Invoice</th><th>Months</th><th>Status</th><th class="align-right">Total</th></tr>
              </thead>
              <tbody>
                <tr v-for="inv in d.invoices ?? []" :key="inv.id">
                  <td><RouterLink class="doc-link" :to="`/invoices/${inv.id}`">{{ inv.invoice_number }}</RouterLink></td>
                  <td>{{ inv.service_months }}</td>
                  <td><InvoiceStatusBadge :status="inv.status" /></td>
                  <td class="align-right"><MoneyText :value="inv.invoice_total" /></td>
                </tr>
                <tr v-if="!(d.invoices ?? []).length"><td colspan="4" class="table-empty">No invoices.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>

    <Teleport to="body">
      <div v-if="action && d" class="modal-backdrop" @click.self="closeAction">
        <form class="modal-panel" :class="{ 'modal-panel--wide': action === 'attach' || action === 'replace' }" @submit.prevent="submitAction">
          <h2>{{ actionTitle }}</h2>
          <p class="muted">{{ d.imei }} — {{ d.model ?? 'device' }}</p>

          <!-- Attach / replace: SIM picker -->
          <template v-if="action === 'attach' || action === 'replace'">
            <p v-if="action === 'replace' && d.sim_card" class="explain">
              Current SIM <strong class="mono">{{ d.sim_card.msisdn }}</strong> will be removed and the SIM you pick below seated instead.
            </p>
            <div class="form-field">
              <label>Find an available SIM</label>
              <input v-model="simSearch" type="search" placeholder="Mobile number, ICCID…" />
            </div>
            <div class="sim-pick">
              <p v-if="simLoading" class="muted">Searching…</p>
              <p v-else-if="!simOptions.length" class="muted">No available SIMs match. Add SIMs via Inventory → Receive stock.</p>
              <label v-for="s in simOptions" v-else :key="s.id" class="sim-opt" :class="{ 'sim-opt--on': form.sim_card_id === s.id }">
                <input v-model="form.sim_card_id" type="radio" :value="s.id" />
                <span class="mono">{{ s.msisdn }}</span>
                <span class="muted">{{ operatorLabel(s.operator) }}{{ s.plan ? ' · ' + s.plan : '' }}</span>
              </label>
            </div>
            <div v-if="action === 'replace'" class="form-field">
              <label>Old SIM goes to</label>
              <select v-model="form.sim_fate">
                <option value="in_stock">Back to stock (reusable)</option>
                <option value="retired">Retired (damaged / lost)</option>
              </select>
            </div>
          </template>

          <template v-else-if="action === 'detach'">
            <p class="explain">SIM <strong class="mono">{{ d.sim_card?.msisdn }}</strong> will be taken out of this device.</p>
            <div class="form-field">
              <label>Reason</label>
              <input v-model="form.reason" maxlength="100" placeholder="e.g. unpaired, faulty" />
            </div>
            <div class="form-field">
              <label>SIM goes to</label>
              <select v-model="form.sim_fate">
                <option value="in_stock">Back to stock (reusable)</option>
                <option value="retired">Retired (damaged / lost)</option>
              </select>
            </div>
          </template>

          <template v-else-if="action === 'assign' || action === 'sell'">
            <p v-if="action === 'sell'" class="explain">
              Hardware ownership transfers to the client. A sold device can never be returned to company stock.
            </p>
            <div class="form-field">
              <label>Client *</label>
              <select v-model="form.client_id" required @change="onClientPicked">
                <option value="" disabled>Select a client…</option>
                <option v-for="c in clientOptions" :key="c.value" :value="c.value">{{ c.label }}</option>
              </select>
            </div>
            <div v-if="action === 'assign'" class="form-field">
              <label>Vehicle (optional)</label>
              <select v-if="vehicles.length" v-model="form.vehicle_id">
                <option value="">— None —</option>
                <option v-for="v in vehicles" :key="v.id" :value="String(v.id)">{{ vehicleLabel(v) }}</option>
              </select>
              <p v-else class="muted">{{ form.client_id ? 'This client has no vehicles yet — add one from the client page.' : 'Select a client first.' }}</p>
            </div>
            <div v-if="action === 'sell'" class="form-field">
              <label>Sale invoice (optional)</label>
              <select v-model="form.invoice_id" :disabled="!form.client_id">
                <option value="">— None —</option>
                <option v-for="i in saleInvoices" :key="i.id" :value="String(i.id)">{{ i.invoice_number ?? '#' + i.id }} · {{ i.issue_date }}</option>
              </select>
            </div>
          </template>

          <template v-else-if="action === 'discontinue'">
            <p class="explain">Device stays with the client, the SIM is taken back to stock and the subscription is cancelled.</p>
            <div class="form-field">
              <label>Note</label>
              <input v-model="form.note" maxlength="255" />
            </div>
          </template>

          <template v-else-if="action === 'return'">
            <p class="explain">
              The device comes back from {{ d.client?.name ?? 'the client' }} into company stock. Active subscriptions are cancelled; the SIM stays seated so the bundle can be reissued.
            </p>
            <label class="check">
              <input v-model="form.demo" type="checkbox" />
              Put it in the demo pool
            </label>
            <div class="form-field">
              <label>Note</label>
              <input v-model="form.note" maxlength="255" />
            </div>
          </template>

          <template v-else-if="action === 'demo'">
            <p class="explain">
              {{ d.is_demo ? 'Take this device out of the demo pool and back into regular sale stock?' : 'Move this device into the demo pool? It will no longer count as sellable stock.' }}
            </p>
          </template>

          <template v-else-if="action === 'suspend'">
            <p class="explain">Tracking service is suspended for this device.</p>
            <div class="form-field">
              <label>Reason</label>
              <input v-model="form.reason" maxlength="100" placeholder="manual" />
            </div>
          </template>

          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="closeAction">Cancel</button>
            <button type="submit" class="btn" :class="dangerAction ? 'btn-danger' : 'btn-primary'" :disabled="busy || !canSubmit">
              {{ busy ? 'Working…' : actionTitle }}
            </button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import BackButton from '@/components/BackButton.vue'
import MoneyText from '@/components/MoneyText.vue'
import InvoiceStatusBadge from '@/components/InvoiceStatusBadge.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useClientOptions } from '@/composables/useClientOptions'
import { useToastStore } from '@/stores/toast'
import { SIM_OPERATORS } from '@/constants/options'
import type { DeviceDetail, SimCardRow } from '@/types/inventory'

type ActionId = 'attach' | 'replace' | 'detach' | 'assign' | 'discontinue' | 'return' | 'sell' | 'demo' | 'suspend'
type VehicleLite = { id: number; plate_number?: string | null; make?: string | null; model?: string | null }

const route = useRoute()
const toast = useToastStore()
const { canEdit } = usePermissions()
const clientOptions = useClientOptions()

const id = Number(route.params.id)
const d = ref<DeviceDetail | null>(null)
const loading = ref(true)
const busy = ref(false)
const can = computed(() => canEdit('crm.devices'))

const expired = computed(() => !!d.value?.expires_at && new Date(d.value.expires_at) < new Date())
const events = computed(() => [...(d.value?.events ?? [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))))

/** Only offer actions the backend business rules allow for the current state. */
const actions = computed(() => {
  const dev = d.value
  if (!dev) return []
  const list: { id: ActionId; label: string; primary?: boolean; danger?: boolean }[] = []
  const soldElsewhere = dev.ownership === 'client' && !!dev.client_id
  if (!dev.sim_card) list.push({ id: 'attach', label: 'Attach SIM', primary: true })
  else {
    list.push({ id: 'replace', label: 'Replace SIM' })
    list.push({ id: 'detach', label: 'Remove SIM' })
  }
  if (!soldElsewhere || dev.status === 'discontinued') {
    list.push({ id: 'assign', label: dev.status === 'discontinued' ? 'Reconnect / assign' : dev.client_id ? 'Reassign' : 'Assign to client', primary: !dev.client_id })
  }
  if (dev.ownership !== 'client') list.push({ id: 'sell', label: 'Sell to client' })
  if (dev.status === 'in_stock' && dev.ownership === 'company') {
    list.push({ id: 'demo', label: dev.is_demo ? 'Remove from demo pool' : 'Move to demo pool' })
  }
  if (['assigned', 'active'].includes(dev.status)) list.push({ id: 'suspend', label: 'Suspend' })
  if (dev.client_id && dev.status !== 'discontinued') list.push({ id: 'discontinue', label: 'Discontinue', danger: true })
  if (dev.ownership !== 'client' && (dev.client_id || dev.status !== 'in_stock')) {
    list.push({ id: 'return', label: 'Return to stock', danger: true })
  }
  return list
})

const titles: Record<ActionId, string> = {
  attach: 'Attach SIM',
  replace: 'Replace SIM',
  detach: 'Remove SIM',
  assign: 'Assign to client',
  discontinue: 'Discontinue device',
  return: 'Return to stock',
  sell: 'Sell to client',
  demo: 'Demo pool',
  suspend: 'Suspend device',
}

const action = ref<ActionId | null>(null)
const actionTitle = computed(() => {
  if (!action.value) return ''
  if (action.value === 'demo') return d.value?.is_demo ? 'Remove from demo pool' : 'Move to demo pool'
  return titles[action.value]
})
const dangerAction = computed(() => ['discontinue', 'return', 'detach', 'suspend'].includes(action.value ?? ''))

const form = reactive({
  sim_card_id: null as number | null,
  sim_fate: 'in_stock' as 'in_stock' | 'retired',
  reason: '',
  client_id: '',
  vehicle_id: '' as string | number,
  invoice_id: '' as string | number,
  note: '',
  demo: false,
})

const canSubmit = computed(() => {
  if (action.value === 'attach' || action.value === 'replace') return !!form.sim_card_id
  if (action.value === 'assign' || action.value === 'sell') return !!form.client_id
  return true
})

function openAction(a: ActionId) {
  Object.assign(form, {
    sim_card_id: null,
    sim_fate: 'in_stock',
    reason: '',
    client_id: d.value?.client_id ? String(d.value.client_id) : '',
    vehicle_id: d.value?.vehicle_id ? String(d.value.vehicle_id) : '',
    invoice_id: '',
    note: '',
    demo: false,
  })
  vehicles.value = []
  action.value = a
  if (a === 'attach' || a === 'replace') {
    simSearch.value = ''
    loadSims()
  }
  if (a === 'assign') loadVehicles()
}
function closeAction() {
  action.value = null
}

// ── SIM picker ──
const simSearch = ref('')
const simOptions = ref<SimCardRow[]>([])
const simLoading = ref(false)
let simTimer: ReturnType<typeof setTimeout> | undefined
let simSeq = 0
async function loadSims() {
  const mine = ++simSeq
  simLoading.value = true
  try {
    const res = await api.get<{ data: SimCardRow[] | { data: SimCardRow[] } }>('/sim-cards', {
      params: { available: 1, per_page: 25, ...(simSearch.value.trim() ? { search: simSearch.value.trim() } : {}) },
    })
    if (mine !== simSeq) return
    const data = res.data.data
    simOptions.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    if (mine === simSeq) simOptions.value = []
  } finally {
    if (mine === simSeq) simLoading.value = false
  }
}
watch(simSearch, () => {
  clearTimeout(simTimer)
  simTimer = setTimeout(loadSims, 300)
})

// ── vehicles for the chosen client ──
const vehicles = ref<VehicleLite[]>([])
type SaleInvoice = { id: number; invoice_number?: string | null; issue_date?: string | null }
const saleInvoices = ref<SaleInvoice[]>([])
async function loadSaleInvoices() {
  saleInvoices.value = []
  form.invoice_id = ''
  if (!form.client_id || action.value !== 'sell') return
  try {
    const res = await api.get<{ data: SaleInvoice[] | { data: SaleInvoice[] } }>('/invoices', { params: { client_id: form.client_id, per_page: 50 } })
    const data = res.data.data
    saleInvoices.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    saleInvoices.value = []
  }
}
function onClientPicked() {
  void loadVehicles()
  void loadSaleInvoices()
}

async function loadVehicles() {
  vehicles.value = []
  if (!form.client_id) return
  try {
    const res = await api.get<{ data: VehicleLite[] | { data: VehicleLite[] } }>('/vehicles', { params: { client_id: form.client_id, per_page: 100 } })
    const data = res.data.data
    vehicles.value = Array.isArray(data) ? data : (data.data ?? [])
    if (form.vehicle_id && !vehicles.value.some((v) => String(v.id) === String(form.vehicle_id))) form.vehicle_id = ''
  } catch {
    vehicles.value = [] // no vehicle permission → free-text ID input
  }
}

function vehicleLabel(v: VehicleLite) {
  const extra = [v.make, v.model].filter(Boolean).join(' ')
  return `${v.plate_number ?? '#' + v.id}${extra ? ' — ' + extra : ''}`
}

async function submitAction() {
  if (!action.value) return
  const base = `/devices/${id}`
  const optNum = (v: string | number) => (v === '' || v === null ? null : Number(v))
  let req: Promise<unknown>
  switch (action.value) {
    case 'attach':
      req = api.post(`${base}/sim`, { sim_card_id: form.sim_card_id })
      break
    case 'replace':
      req = api.post(`${base}/sim/replace`, { sim_card_id: form.sim_card_id, old_sim_fate: form.sim_fate })
      break
    case 'detach':
      req = api.delete(`${base}/sim`, { data: { reason: form.reason.trim() || null, sim_fate: form.sim_fate } })
      break
    case 'assign':
      req = api.post(`${base}/assign`, { client_id: Number(form.client_id), vehicle_id: optNum(form.vehicle_id) })
      break
    case 'sell':
      req = api.post(`${base}/sell`, { client_id: Number(form.client_id), invoice_id: optNum(form.invoice_id) })
      break
    case 'discontinue':
      req = api.post(`${base}/discontinue`, { note: form.note.trim() || null })
      break
    case 'return':
      req = api.post(`${base}/return`, { demo: form.demo, note: form.note.trim() || null })
      break
    case 'demo':
      req = api.post(`${base}/demo`, { demo: !d.value?.is_demo })
      break
    case 'suspend':
      req = api.post(`${base}/suspend`, { reason: form.reason.trim() || 'manual' })
      break
  }
  busy.value = true
  try {
    const res = (await req) as { data?: { message?: string } }
    toast.push(res.data?.message ?? 'Done', 'success')
    action.value = null
    await load()
  } catch (e) {
    toast.push(errMsg(e, `${actionTitle.value} failed`), 'error')
  } finally {
    busy.value = false
  }
}

// ── helpers ──
function errMsg(e: unknown, fallback: string) {
  const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined
  return first ?? data?.message ?? fallback
}
function operatorLabel(v: string | null | undefined) {
  return SIM_OPERATORS.find((o) => o.value === v)?.label ?? (v || '—')
}
function humanize(v: string) {
  return v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}
function dateOnly(v?: string | null) {
  return v ? v.slice(0, 10) : '—'
}
function dateTime(v?: string | null) {
  return v ? v.replace('T', ' ').slice(0, 16) : '—'
}

async function load() {
  if (!d.value) loading.value = true
  try {
    d.value = await unwrapData<DeviceDetail>(api.get(`/devices/${id}`))
  } catch {
    d.value = null
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.dd-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 1.25rem;
  padding: 0.75rem 1rem;
}
.dd-actions-label {
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  margin-right: 0.4rem;
}
.dd-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 1.25rem;
  margin-bottom: 1.25rem;
  align-items: start;
}
.dd-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  align-items: start;
}
.dd-h {
  font-size: 0.95rem;
  margin-bottom: 0.5rem;
}
.dd-dl {
  display: grid;
  grid-template-columns: 110px 1fr;
  gap: 0.45rem 0.75rem;
  font-size: 0.9rem;
}
.dd-dl dt {
  color: var(--color-text-muted);
  font-size: 0.8rem;
  padding-top: 0.1rem;
}
.dd-dl dd {
  margin: 0;
}
.dd-notes {
  margin-top: 0.75rem;
  padding-top: 0.6rem;
  border-top: 1px dashed var(--color-border);
  font-size: 0.88rem;
}
.expired {
  color: #E1251B;
  font-weight: 600;
}
.tag {
  margin-left: 0.4rem;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #E1251B;
}
.small {
  margin-left: 0.5rem;
  font-size: 0.8rem;
}
.muted {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
.nowrap {
  white-space: nowrap;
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
.explain {
  font-size: 0.88rem;
  background: #fff7f6;
  border-left: 3px solid #E1251B;
  padding: 0.55rem 0.75rem;
  margin-bottom: 0.75rem;
  border-radius: var(--radius-sm);
}
.sim-pick {
  max-height: 260px;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  margin-bottom: 0.75rem;
  padding: 0.25rem;
}
.sim-pick > .muted {
  padding: 0.5rem;
}
.sim-opt {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.45rem 0.55rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.sim-opt:hover {
  background: #f6f6f6;
}
.sim-opt--on {
  background: #fff1f0;
}
.check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  margin-bottom: 0.75rem;
  cursor: pointer;
}
@media (max-width: 960px) {
  .dd-grid,
  .dd-split {
    grid-template-columns: 1fr;
  }
}
</style>
