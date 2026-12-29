<template>
  <div class="page">
    <PageHeader :title="client?.name ?? 'Client'" subtitle="Client workspace">
      <template #actions>
        <button v-if="canEdit('crm.clients')" type="button" class="btn btn-secondary" @click="openEdit">Edit</button>
        <RouterLink class="btn btn-secondary" to="/clients">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="client" class="client-top">
      <div class="client-id">
        <div class="client-avatar">{{ client.name.charAt(0).toUpperCase() }}</div>
        <div>
          <div class="client-badges">
            <PipelineChip :stage="client.life_stage" />
            <StatusBadge :status="client.category" :label="client.category_label ?? client.category" />
            <StatusBadge :status="client.billing_mode ?? 'prepaid'" :label="billingLabel(client.billing_mode)" />
          </div>
          <p class="client-contact">
            <span v-if="client.work_phone" class="mono">{{ client.work_phone }}</span>
            <span v-if="client.email">· {{ client.email }}</span>
            <span class="client-code">· ID #{{ client.id }}</span>
          </p>
        </div>
      </div>
      <div class="client-stats">
        <div class="cstat">
          <span class="cstat-label">Balance</span>
          <span class="cstat-value" :class="{ 'is-negative': (balance?.balance ?? client.balance ?? 0) < 0 }">
            <MoneyText :value="balance?.balance ?? client.balance ?? 0" />
          </span>
        </div>
        <div class="cstat">
          <span class="cstat-label">Amount due</span>
          <span class="cstat-value" :class="{ 'is-hot': (balance?.amount_due ?? 0) > 0 }">
            <MoneyText :value="balance?.amount_due ?? 0" />
          </span>
        </div>
        <div class="cstat">
          <span class="cstat-label">Reward pts</span>
          <span class="cstat-value">{{ client.reward_points ?? 0 }}</span>
        </div>
      </div>
    </div>

    <div v-if="client" class="client-quick">
      <RouterLink v-if="canCreate('sales.invoices')" class="btn btn-primary btn-sm" to="/invoices/create">New invoice</RouterLink>
      <RouterLink v-if="canCreate('sales.payments')" class="btn btn-secondary btn-sm" to="/payments/create">Record payment</RouterLink>
      <button v-if="canCreate('crm.vehicles')" type="button" class="btn btn-secondary btn-sm" @click="openVehicle">Add vehicle</button>
      <button v-if="canCreate('crm.tasks')" type="button" class="btn btn-secondary btn-sm" @click="openTask">Add task</button>
    </div>

    <nav class="tabs">
      <button
        v-for="t in tabs"
        :key="t.id"
        type="button"
        class="tab"
        :class="{ 'tab--active': tab === t.id }"
        @click="tab = t.id"
      >
        {{ t.label }}
      </button>
    </nav>

    <div v-if="loading" class="card">Loading…</div>

    <template v-else-if="tab === 'overview' && client">
      <section class="card ov-card">
        <h3>Profile</h3>
        <div class="form-grid">
          <div class="form-field"><label>Full name</label><p>{{ client.name }}</p></div>
          <div class="form-field"><label>Category</label><p>{{ client.category_label ?? client.category }}</p></div>
          <div class="form-field"><label>Life stage</label><p><PipelineChip :stage="client.life_stage" /></p></div>
          <div class="form-field"><label>Billing mode</label><p><StatusBadge :status="client.billing_mode ?? 'prepaid'" :label="billingLabel(client.billing_mode)" /></p></div>
          <div class="form-field"><label>Grace days</label><p>{{ client.grace_days ?? 7 }}</p></div>
          <div class="form-field"><label>Client since</label><p>{{ formatDate(client.created_at) }}</p></div>
        </div>
      </section>

      <section class="card ov-card">
        <h3>Contact</h3>
        <div class="form-grid">
          <div class="form-field"><label>Phone</label><p class="mono">{{ client.work_phone ?? '—' }}</p></div>
          <div class="form-field"><label>Alt phone</label><p class="mono">{{ client.alt_phone ?? '—' }}</p></div>
          <div class="form-field"><label>Email</label><p>{{ client.email ?? '—' }}</p></div>
          <div class="form-field ov-wide"><label>Address</label><p>{{ client.home_address ?? client.address ?? '—' }}</p></div>
        </div>
      </section>

      <section v-if="client.category !== 'personal'" class="card ov-card">
        <h3>Company</h3>
        <div class="form-grid">
          <div class="form-field"><label>Company name</label><p>{{ client.company_name ?? '—' }}</p></div>
          <div class="form-field"><label>BIN / VAT</label><p class="mono">{{ client.bin ?? '—' }}</p></div>
          <div class="form-field"><label>Contact person</label><p>{{ client.contact_person_name ?? '—' }}</p></div>
          <div class="form-field"><label>Designation</label><p>{{ client.contact_person_designation ?? '—' }}</p></div>
          <div class="form-field ov-wide"><label>Office address</label><p>{{ client.office_address ?? '—' }}</p></div>
        </div>
      </section>
    </template>

    <section v-else-if="tab === 'devices'" class="card">
      <DataTable :columns="deviceCols" :rows="deviceRows" :loading="tabLoading">
        <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
        <template #cell-expires_at="{ value }">{{ formatDate(value as string | null | undefined) }}</template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'vehicles'" class="card">
      <div class="sub-tab-head">
        <p class="sub-tab-help">Vehicles owned by this client. Pick one when assigning a device.</p>
        <button v-if="canCreate('crm.vehicles')" type="button" class="btn btn-primary btn-sm" @click="openVehicle">Add vehicle</button>
      </div>
      <DataTable :columns="vehicleCols" :rows="vehicleRows" :loading="tabLoading" empty-text="No vehicles yet for this client." />
    </section>

    <section v-else-if="tab === 'tasks'" class="card">
      <div class="sub-tab-head">
        <p class="sub-tab-help">Follow-ups, calls, visits and installations for this client.</p>
        <button v-if="canCreate('crm.tasks')" type="button" class="btn btn-primary btn-sm" @click="openTask">Add task</button>
      </div>
      <DataTable :columns="taskCols" :rows="taskRows" :loading="tabLoading" empty-text="No tasks for this client.">
        <template #cell-type="{ value }">{{ taskTypeLabel(String(value)) }}</template>
        <template #cell-due_at="{ value }">{{ value ? String(value).slice(0, 16).replace('T', ' ') : '—' }}</template>
        <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
        <template #actions="{ row }">
          <button
            v-if="canEdit('crm.tasks') && (row as Row).status !== 'done'"
            type="button"
            class="btn btn-secondary btn-sm"
            @click="completeTask((row as Row).id)"
          >
            Done
          </button>
        </template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'invoices'" class="card">
      <DataTable :columns="invoiceCols" :rows="invoiceRows" :loading="tabLoading">
        <template #cell-amount_due="{ value }"><MoneyText :value="value as number" /></template>
        <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
        <template #actions="{ row }">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/invoices/${(row as Row).id}`">View</RouterLink>
        </template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'payments'" class="card">
      <DataTable :columns="paymentCols" :rows="paymentRows" :loading="tabLoading">
        <template #cell-amount="{ value }"><MoneyText :value="value as number" /></template>
        <template #cell-status="{ row }"><StatusBadge :status="paymentStatusLabel(row as unknown as Payment)" /></template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'tickets'" class="card">
      <DataTable :columns="ticketCols" :rows="ticketRows" :loading="tabLoading">
        <template #actions="{ row }">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/tickets/${(row as Row).id}`">Open</RouterLink>
        </template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'subscriptions'" class="card">
      <div class="sub-tab-head">
        <p class="sub-tab-help">Recurring invoices billed every cycle. Paused months are never billed.</p>
        <RouterLink
          v-if="canCreate('sales.subscriptions')"
          class="btn btn-primary btn-sm"
          :to="{ path: '/subscriptions', query: { new: '1', client_id: String(clientId) } }"
        >
          New subscription
        </RouterLink>
      </div>
      <DataTable :columns="subscriptionCols" :rows="subscriptionRows" :loading="tabLoading" empty-text="No subscriptions for this client.">
        <template #cell-product="{ row }">{{ (row as unknown as Subscription).product?.name ?? '—' }}</template>
        <template #cell-device="{ row }">{{ (row as unknown as Subscription).device?.imei ?? '—' }}</template>
        <template #cell-cycle="{ row }">{{ cycleLabel(row as unknown as Subscription) }}</template>
        <template #cell-projected_amount="{ value }"><MoneyText :value="value as number" /></template>
        <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
        <template #actions="{ row }">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/subscriptions/${(row as Row).id}`">View</RouterLink>
        </template>
      </DataTable>
    </section>

    <section v-else-if="tab === 'balance'" class="card">
      <dl class="invoice-totals" style="max-width: none">
        <dt>Account balance</dt>
        <dd><MoneyText :value="balance?.balance" /></dd>
        <dt>Total payments</dt>
        <dd><MoneyText :value="balance?.total_payments" /></dd>
        <dt>Total invoiced</dt>
        <dd><MoneyText :value="balance?.total_invoiced" /></dd>
        <dt>Amount due</dt>
        <dd><MoneyText :value="balance?.amount_due" /></dd>
      </dl>
    </section>

    <Teleport to="body">
      <div v-if="vehicleOpen" class="modal-backdrop" @click.self="vehicleOpen = false">
        <form class="modal-panel" @submit.prevent="saveVehicle">
          <h2>Add vehicle</h2>
          <p class="muted">For {{ client?.name }}</p>
          <div class="form-field"><label>Plate / registration no.</label><input v-model="vehicleForm.plate_number" required maxlength="50" /></div>
          <div class="form-grid">
            <div class="form-field"><label>Make</label><input v-model="vehicleForm.make" maxlength="100" placeholder="Toyota" /></div>
            <div class="form-field"><label>Model</label><input v-model="vehicleForm.model" maxlength="100" placeholder="Axio" /></div>
            <div class="form-field"><label>Year</label><input v-model.number="vehicleForm.year" type="number" min="1900" max="2100" /></div>
            <div class="form-field"><label>Color</label><input v-model="vehicleForm.color" maxlength="50" /></div>
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="vehicleOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving || !vehicleForm.plate_number.trim()">Save vehicle</button>
          </div>
        </form>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="taskOpen" class="modal-backdrop" @click.self="taskOpen = false">
        <form class="modal-panel" @submit.prevent="saveTask">
          <h2>Add task</h2>
          <p class="muted">For {{ client?.name }}</p>
          <div class="form-field"><label>Title</label><input v-model="taskForm.title" required maxlength="200" placeholder="e.g. Install GPS device" /></div>
          <div class="form-grid">
            <div class="form-field">
              <label>Type</label>
              <select v-model="taskForm.type">
                <option v-for="t in TASK_TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
              </select>
            </div>
            <div class="form-field"><label>Due</label><input v-model="taskForm.due_at" type="datetime-local" /></div>
          </div>
          <div class="form-field"><label>Notes</label><textarea v-model="taskForm.notes" rows="2" /></div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="taskOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving || !taskForm.title.trim()">Save task</button>
          </div>
        </form>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="editOpen" class="modal-backdrop" @click.self="editOpen = false">
        <form v-if="client" class="modal-panel modal-panel--wide" @submit.prevent="saveEdit">
          <h2>Edit client</h2>
          <div class="form-field"><label>Name</label><input v-model="editForm.name" required /></div>
          <div class="form-grid">
            <div class="form-field">
              <label>Category</label>
              <select v-model="editForm.category">
                <option value="personal">Personal</option>
                <option value="corporate">Corporate</option>
                <option value="distributor">Distributor</option>
              </select>
            </div>
            <div class="form-field">
              <label>Billing mode</label>
              <div class="mode-toggle" role="group">
                <button
                  type="button"
                  class="mode-toggle__btn"
                  :class="{ 'mode-toggle__btn--active': editForm.billing_mode === 'prepaid' }"
                  @click="editForm.billing_mode = 'prepaid'"
                >
                  Prepaid
                </button>
                <button
                  type="button"
                  class="mode-toggle__btn"
                  :class="{ 'mode-toggle__btn--active': editForm.billing_mode === 'postpaid' }"
                  @click="editForm.billing_mode = 'postpaid'"
                >
                  Postpaid
                </button>
              </div>
            </div>
          </div>
          <template v-if="editForm.category === 'corporate'">
            <div class="form-field"><label>Company name</label><input v-model="editForm.company_name" /></div>
            <div class="form-grid">
              <div class="form-field"><label>BIN</label><input v-model="editForm.bin" /></div>
              <div class="form-field"><label>Grace days</label><input v-model.number="editForm.grace_days" type="number" min="0" max="90" /></div>
            </div>
            <div class="form-grid">
              <div class="form-field"><label>Contact person</label><input v-model="editForm.contact_person_name" /></div>
              <div class="form-field"><label>Designation</label><input v-model="editForm.contact_person_designation" /></div>
            </div>
            <div class="form-field"><label>Office address</label><textarea v-model="editForm.office_address" rows="2" /></div>
          </template>
          <label class="form-field opt-out-check" style="flex-direction: row; align-items: center; gap: 0.5rem"><input v-model="editForm.marketing_opt_out" type="checkbox" /> Do not send marketing campaigns</label>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="editOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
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
import { useClientsStore } from '@/stores/clients'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import PipelineChip from '@/components/PipelineChip.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { BillingMode, ClientBalance, ClientCategory, Vehicle } from '@/types/client'
import type { Device } from '@/types/device'
import type { Invoice } from '@/types/invoice'
import type { Payment } from '@/types/payment'
import type { Ticket } from '@/types/ticket'
import { cycleLabel, type Subscription } from '@/types/subscription'

type Row = Record<string, unknown> & { id: number }
type TabId = 'overview' | 'devices' | 'vehicles' | 'tasks' | 'invoices' | 'payments' | 'tickets' | 'subscriptions' | 'balance'

const route = useRoute()
const store = useClientsStore()
const toast = useToastStore()
const { canEdit, canCreate } = usePermissions()
const clientId = computed(() => Number(route.params.id))
const client = computed(() => store.current)
const balance = ref<ClientBalance | null>(null)
const loading = ref(true)
const tabLoading = ref(false)
const tab = ref<TabId>('overview')
const editOpen = ref(false)

const tabs: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'devices', label: 'Devices' },
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'payments', label: 'Payments' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'subscriptions', label: 'Subscriptions' },
  { id: 'balance', label: 'Balance' },
]

const editForm = reactive({
  name: '',
  category: 'personal' as ClientCategory,
  billing_mode: 'prepaid' as BillingMode,
  company_name: '',
  bin: '',
  contact_person_name: '',
  contact_person_designation: '',
  office_address: '',
  grace_days: 7,
  marketing_opt_out: false,
})

const devices = ref<Device[]>([])
const vehicles = ref<Vehicle[]>([])
const invoices = ref<Invoice[]>([])
const payments = ref<Payment[]>([])
const tickets = ref<Ticket[]>([])
const subscriptions = ref<Subscription[]>([])
const tasks = ref<Row[]>([])

const saving = ref(false)
const vehicleOpen = ref(false)
const taskOpen = ref(false)
const vehicleForm = reactive({ plate_number: '', make: '', model: '', year: null as number | null, color: '' })
const taskForm = reactive({ title: '', type: 'follow_up', due_at: '', notes: '' })
const TASK_TYPES = [
  { value: 'follow_up', label: 'Follow up' },
  { value: 'call', label: 'Call' },
  { value: 'installation', label: 'Installation' },
  { value: 'visit', label: 'Visit' },
  { value: 'other', label: 'Other' },
]

const deviceCols: DataTableColumn[] = [
  { key: 'imei', label: 'IMEI' },
  { key: 'model', label: 'Model' },
  { key: 'status', label: 'Status' },
  { key: 'expires_at', label: 'Expires' },
]
const vehicleCols: DataTableColumn[] = [
  { key: 'plate_number', label: 'Plate / Reg #' },
  { key: 'make', label: 'Make' },
  { key: 'model', label: 'Model' },
  { key: 'year', label: 'Year' },
  { key: 'color', label: 'Color' },
]
const taskCols: DataTableColumn[] = [
  { key: 'title', label: 'Task' },
  { key: 'type', label: 'Type' },
  { key: 'due_at', label: 'Due' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: '' },
]
const invoiceCols: DataTableColumn[] = [
  { key: 'invoice_number', label: '#' },
  { key: 'issue_date', label: 'Issued' },
  { key: 'status', label: 'Status' },
  { key: 'amount_due', label: 'Due', align: 'right' },
]
const paymentCols: DataTableColumn[] = [
  { key: 'approved_at', label: 'Date' },
  { key: 'reference', label: 'Reference' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
]
const ticketCols: DataTableColumn[] = [
  { key: 'subject', label: 'Subject' },
  { key: 'status', label: 'Status' },
  { key: 'priority', label: 'Priority' },
]
const subscriptionCols: DataTableColumn[] = [
  { key: 'product', label: 'Product' },
  { key: 'device', label: 'Device' },
  { key: 'cycle', label: 'Cycle' },
  { key: 'next_issue_date', label: 'Next invoice' },
  { key: 'projected_amount', label: 'Projected', align: 'right' },
  { key: 'status', label: 'Status' },
]

const deviceRows = computed(() => devices.value.map((v) => ({ ...v }) as Row))
const vehicleRows = computed(() => vehicles.value.map((v) => ({ ...v }) as Row))
const invoiceRows = computed(() => invoices.value.map((v) => ({ ...v }) as Row))
const paymentRows = computed(() =>
  payments.value.map((p) => ({
    ...p,
    approved_at: p.approved_at ? p.approved_at.slice(0, 10) : '—',
  }) as Row),
)
const taskRows = computed(() => tasks.value.map((t) => ({ ...t }) as Row))
const ticketRows = computed(() => tickets.value.map((v) => ({ ...v }) as Row))
const subscriptionRows = computed(() => subscriptions.value.map((v) => ({ ...v }) as unknown as Row))

function billingLabel(mode?: BillingMode | string) {
  return mode === 'postpaid' ? 'Postpaid' : 'Prepaid'
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return value.slice(0, 10)
}

function paymentStatusLabel(p: Payment) {
  if (p.auto_applied && p.status === 'approved') return 'auto_applied'
  return p.status
}

function openEdit() {
  const c = client.value
  if (!c) return
  editForm.name = c.name
  editForm.category = c.category
  editForm.billing_mode = c.billing_mode ?? 'prepaid'
  editForm.company_name = c.company_name ?? ''
  editForm.bin = c.bin ?? ''
  editForm.contact_person_name = c.contact_person_name ?? ''
  editForm.contact_person_designation = c.contact_person_designation ?? ''
  editForm.office_address = c.office_address ?? ''
  editForm.grace_days = c.grace_days ?? 7
  editForm.marketing_opt_out = !!c.marketing_opt_out
  editOpen.value = true
}

async function saveEdit() {
  try {
    await store.update(clientId.value, { ...editForm })
    toast.push('Client updated', 'success')
    editOpen.value = false
    await store.fetchOne(clientId.value)
  } catch {
    toast.push('Save failed', 'error')
  }
}

function taskTypeLabel(v: string) {
  return TASK_TYPES.find((t) => t.value === v)?.label ?? v
}

function errMsg(e: unknown, fallback: string) {
  const err = e as { response?: { data?: { message?: string } } }
  return err.response?.data?.message ?? fallback
}

function openVehicle() {
  Object.assign(vehicleForm, { plate_number: '', make: '', model: '', year: null, color: '' })
  vehicleOpen.value = true
}

async function saveVehicle() {
  saving.value = true
  try {
    await api.post('/vehicles', {
      client_id: clientId.value,
      plate_number: vehicleForm.plate_number.trim(),
      make: vehicleForm.make.trim() || null,
      model: vehicleForm.model.trim() || null,
      year: vehicleForm.year || null,
      color: vehicleForm.color.trim() || null,
    })
    toast.push('Vehicle added', 'success')
    vehicleOpen.value = false
    tab.value = 'vehicles'
    await loadTab()
  } catch (e) {
    toast.push(errMsg(e, 'Could not add vehicle'), 'error')
  } finally {
    saving.value = false
  }
}

function openTask() {
  Object.assign(taskForm, { title: '', type: 'follow_up', due_at: '', notes: '' })
  taskOpen.value = true
}

async function saveTask() {
  saving.value = true
  try {
    await api.post('/crm/tasks', {
      client_id: clientId.value,
      title: taskForm.title.trim(),
      type: taskForm.type,
      due_at: taskForm.due_at || null,
      notes: taskForm.notes.trim() || null,
    })
    toast.push('Task added', 'success')
    taskOpen.value = false
    tab.value = 'tasks'
    await loadTab()
  } catch (e) {
    toast.push(errMsg(e, 'Could not add task'), 'error')
  } finally {
    saving.value = false
  }
}

async function completeTask(id: number) {
  try {
    await api.post(`/crm/tasks/${id}/complete`)
    toast.push('Task completed', 'success')
    await loadTab()
  } catch (e) {
    toast.push(errMsg(e, 'Could not complete task'), 'error')
  }
}

async function loadTab() {
  if (!clientId.value) return
  tabLoading.value = true
  try {
    if (tab.value === 'devices') {
      const data = await unwrapData<Device[] | { data: Device[] }>(
        api.get('/devices', { params: { client_id: clientId.value } }),
      )
      devices.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'vehicles') {
      const vehicleData = await unwrapData<Vehicle[] | { data: Vehicle[] }>(
        api.get('/vehicles', { params: { client_id: clientId.value } }),
      )
      vehicles.value = Array.isArray(vehicleData) ? vehicleData : (vehicleData.data ?? [])
    } else if (tab.value === 'tasks') {
      const data = await unwrapData<Row[] | { data: Row[] }>(
        api.get('/crm/tasks', { params: { client_id: clientId.value } }),
      )
      tasks.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'invoices') {
      const data = await unwrapData<Invoice[] | { data: Invoice[] }>(
        api.get('/invoices', { params: { client_id: clientId.value } }),
      )
      invoices.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'payments') {
      const data = await unwrapData<Payment[] | { data: Payment[] }>(
        api.get('/payments', { params: { client_id: clientId.value } }),
      )
      payments.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'tickets') {
      const data = await unwrapData<Ticket[] | { data: Ticket[] }>(
        api.get('/tickets', { params: { client_id: clientId.value } }),
      )
      tickets.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'subscriptions') {
      const data = await unwrapData<Subscription[] | { data: Subscription[] }>(
        api.get('/subscriptions', { params: { client_id: clientId.value, per_page: 100 } }),
      )
      subscriptions.value = Array.isArray(data) ? data : (data.data ?? [])
    } else if (tab.value === 'balance') {
      await store.fetchBalance(clientId.value)
      balance.value = store.balance
    }
  } finally {
    tabLoading.value = false
  }
}

watch(tab, loadTab)

onMounted(async () => {
  await store.fetchOne(clientId.value)
  loading.value = false
  try {
    await store.fetchBalance(clientId.value)
    balance.value = store.balance
  } catch {
    /* balance is best-effort for the summary strip */
  }
})
</script>

<style scoped>
.client-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
  margin-bottom: 0.85rem;
}
.client-id {
  display: flex;
  align-items: center;
  gap: 0.9rem;
}
.client-avatar {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--brand);
  color: #fff;
  display: grid;
  place-items: center;
  font-family: var(--font-display);
  font-size: 1.4rem;
  font-weight: 600;
  flex-shrink: 0;
}
.client-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.35rem;
}
.client-contact {
  margin: 0;
  font-size: 0.88rem;
  color: var(--color-text-muted);
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.client-code {
  color: var(--color-text-muted);
}
.client-stats {
  display: flex;
  gap: 1.75rem;
}
.cstat {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.cstat-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.cstat-value {
  font-family: var(--font-mono);
  font-size: 1.15rem;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.cstat-value.is-negative,
.cstat-value.is-hot {
  color: var(--color-danger);
}
.client-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.sub-tab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.75rem;
}
.sub-tab-help {
  margin: 0;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}
.ov-card {
  margin-bottom: 1rem;
}
.ov-card h3 {
  margin-bottom: 0.9rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--color-border-soft);
}
.ov-wide {
  grid-column: 1 / -1;
}
.modal-panel--wide {
  max-width: 540px;
}
.mode-toggle {
  display: inline-flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.mode-toggle__btn {
  padding: 0.45rem 1.1rem;
  border: none;
  background: var(--color-surface);
  color: var(--color-text-muted);
  font: inherit;
  cursor: pointer;
}
.mode-toggle__btn--active {
  background: var(--color-primary);
  color: white;
}
</style>
