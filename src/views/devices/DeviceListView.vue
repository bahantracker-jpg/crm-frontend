<template>
  <div class="page">
    <PageHeader title="Devices" subtitle="GPS hardware inventory and assignments">
      <template #actions>
        <button v-if="canAccessModule('reports.reports')" type="button" class="btn btn-secondary" @click="downloadCsv('/reports/devices/export', 'mytrack-devices.csv', exportParams())">Export CSV</button>
        <button v-if="canCreate('crm.devices')" type="button" class="btn btn-primary" @click="openCreate">New device</button>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-imei="{ row }">
        <RouterLink class="doc-link" :to="`/devices/${(row as DeviceRow).id}`">{{ (row as DeviceRow).imei }}</RouterLink>
        <span v-if="(row as DeviceRow).is_demo" class="tag">demo</span>
      </template>
      <template #cell-sim_card="{ row }">
        <RouterLink v-if="(row as DeviceRow).sim_card" class="sim-link" :to="`/inventory/sims/${(row as DeviceRow).sim_card!.id}`">{{ (row as DeviceRow).sim_card!.msisdn }}</RouterLink>
        <span v-else class="no-sim">No SIM</span>
      </template>
      <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
      <template #cell-client.name="{ row }">{{ (row as DeviceRow).client?.name ?? '—' }}</template>
      <template #cell-expires_at="{ value }">{{ formatDate(value as string | null | undefined) }}</template>
      <template #cell-last_seen_at="{ value }">{{ value ? String(value).replace('T', ' ').slice(0, 16) : '—' }}</template>
      <template #cell-actions="{ row }">
        <div class="row-actions">
          <button
            v-if="canEdit('crm.devices') && (row as DeviceRow).status !== 'suspended'"
            type="button"
            class="btn btn-ghost btn-sm"
            @click="openAssign(row as DeviceRow)"
          >
            Assign
          </button>
          <button
            v-if="canEdit('crm.devices') && ['assigned', 'active'].includes(String((row as DeviceRow).status))"
            type="button"
            class="btn btn-ghost btn-sm"
            @click="doSuspend(row as DeviceRow)"
          >
            Suspend
          </button>
          <button
            v-if="canDestroy('crm.devices')"
            type="button"
            class="btn btn-ghost btn-sm btn-danger"
            @click="doDelete(row as DeviceRow)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel" @submit.prevent="save">
          <h2>New device</h2>
          <div class="form-field">
            <label>IMEI</label>
            <input v-model="form.imei" required maxlength="32" />
          </div>
          <div class="form-field">
            <label>Model</label>
            <input v-model="form.model" maxlength="100" />
          </div>
          <div class="form-field">
            <label>Serial (optional)</label>
            <input v-model="form.serial" maxlength="64" />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="assignModal" class="modal-backdrop" @click.self="assignModal = false">
        <form class="modal-panel" @submit.prevent="saveAssign">
          <h2>Assign device</h2>
          <p class="muted">{{ assignTarget?.imei }} — {{ assignTarget?.model ?? 'device' }}</p>
          <p v-if="!assignTarget?.sim_card" class="muted">No SIM yet — you can still assign this device and attach a SIM later.</p>
          <div class="form-field">
            <label>Client</label>
            <select v-model="assignForm.clientId" required>
              <option :value="null" disabled>Select a client…</option>
              <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div class="form-field">
            <label>Vehicle (optional)</label>
            <select v-model="assignForm.vehicleId" :disabled="!assignForm.clientId">
              <option :value="null">No vehicle</option>
              <option v-for="v in vehicleOptions" :key="v.id" :value="v.id">
                {{ v.plate_number ?? v.registration_no }}{{ v.make || v.model ? ` — ${[v.make, v.model].filter(Boolean).join(' ')}` : '' }}
              </option>
            </select>
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="assignModal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="!assignForm.clientId">Assign</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { DEVICE_OWNERSHIP, DEVICE_STATUSES, YES_NO } from '@/constants/options'
import { useDevicesStore } from '@/stores/devices'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { Device } from '@/types/device'
import { downloadCsv } from '@/api/download'
import api, { unwrapData } from '@/api/client'
import type { Paginated } from '@/types/api'
import type { Vehicle } from '@/types/client'

type DeviceRow = Device & { sim_card?: { id: number; msisdn: string } | null; is_demo?: boolean; ownership?: string } & Record<string, unknown>
type ClientLite = { id: number; name: string }

const store = useDevicesStore()
const toast = useToastStore()
const { canCreate, canAccessModule, canEdit, canDestroy } = usePermissions()
const modal = ref(false)

const form = reactive({
  imei: '',
  model: '',
  serial: '',
})

const clients = ref<ClientLite[]>([])
const assignModal = ref(false)
const assignTarget = ref<DeviceRow | null>(null)
const assignForm = reactive<{ clientId: number | null; vehicleId: number | null }>({
  clientId: null,
  vehicleId: null,
})

const vehicleOptions = ref<Vehicle[]>([])
watch(
  () => assignForm.clientId,
  async (id) => {
    vehicleOptions.value = []
    if (!id) return
    try {
      const data = await unwrapData<Vehicle[] | Paginated<Vehicle>>(api.get('/vehicles', { params: { client_id: id, per_page: 100 } }))
      if (assignForm.clientId !== id) return
      vehicleOptions.value = Array.isArray(data) ? data : (data.data ?? [])
      if (assignForm.vehicleId && !vehicleOptions.value.some((v) => v.id === assignForm.vehicleId)) assignForm.vehicleId = null
    } catch {
      /* optional field — the device can still be assigned without a vehicle */
    }
  },
)

const clientOptions = useClientOptions()
const q = useListQuery<Device>('/devices', { search: '', status: '', client_id: '', assigned: '', expiry: '', sim: '', is_demo: '', ownership: '' }, { perPage: 30 })
const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'IMEI, serial, model, client, SIM…' },
  { key: 'status', type: 'select', label: 'Status', options: DEVICE_STATUSES },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  { key: 'assigned', type: 'select', label: 'Assigned', options: [{ value: 'yes', label: 'Assigned' }, { value: 'no', label: 'In stock / free' }] },
  { key: 'expiry', type: 'select', label: 'Expiry', options: [{ value: 'expiring', label: 'Expiring ≤ 30 days' }, { value: 'expired', label: 'Expired' }] },
  { key: 'sim', type: 'select', label: 'SIM', options: [{ value: 'with', label: 'With SIM' }, { value: 'without', label: 'Without SIM' }] },
  { key: 'is_demo', type: 'select', label: 'Demo', options: YES_NO },
  { key: 'ownership', type: 'select', label: 'Ownership', options: DEVICE_OWNERSHIP },
])
function exportParams() {
  const f = q.filterParams()
  const p: Record<string, string | number> = {}
  for (const k of ['status', 'client_id']) if (f[k]) p[k] = f[k]
  return p
}

const columns: DataTableColumn[] = [
  { key: 'imei', label: 'IMEI' },
  { key: 'model', label: 'Model' },
  { key: 'serial', label: 'Serial' },
  { key: 'sim_card', label: 'SIM' },
  { key: 'status', label: 'Status' },
  { key: 'client.name', label: 'Client' },
  { key: 'expires_at', label: 'Expires' },
  { key: 'last_seen_at', label: 'Last fix' },
  { key: 'actions', label: '' },
]

const rows = computed(() => q.rows.value.map((d) => ({ ...d }) as DeviceRow))

function formatDate(value?: string | null) {
  if (!value) return '—'
  return value.slice(0, 10)
}

onMounted(() => q.load())

function openCreate() {
  form.imei = ''
  form.model = ''
  form.serial = ''
  modal.value = true
}

async function save() {
  try {
    await store.create({
      imei: form.imei.trim(),
      model: form.model.trim() || undefined,
      serial: form.serial.trim() || undefined,
    })
    toast.push('Device created', 'success')
    modal.value = false
    await q.load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.push(err.response?.data?.message ?? 'Save failed', 'error')
  }
}

function errMsg(e: unknown, fallback: string) {
  const err = e as { response?: { data?: { message?: string } } }
  return err.response?.data?.message ?? fallback
}

async function loadClients() {
  if (clients.value.length) return
  try {
    const data = await unwrapData<ClientLite[] | Paginated<ClientLite>>(
      api.get('/clients', { params: { per_page: 200 } }),
    )
    clients.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    /* dropdown stays empty; backend still validates */
  }
}

async function openAssign(device: DeviceRow) {
  assignTarget.value = device
  assignForm.clientId = device.client?.id ?? null
  assignForm.vehicleId = null
  assignModal.value = true
  await loadClients()
}

async function saveAssign() {
  if (!assignTarget.value || !assignForm.clientId) return
  try {
    await store.assign(assignTarget.value.id, assignForm.clientId, assignForm.vehicleId ?? null)
    toast.push('Device assigned', 'success')
    assignModal.value = false
    await q.load()
  } catch (e: unknown) {
    toast.push(errMsg(e, 'Assign failed'), 'error')
  }
}

async function doSuspend(device: DeviceRow) {
  if (!confirm(`Suspend device ${device.imei}? The SIM returns to stock.`)) return
  try {
    await store.suspend(device.id)
    toast.push('Device suspended', 'success')
    await q.load()
  } catch (e: unknown) {
    toast.push(errMsg(e, 'Suspend failed'), 'error')
  }
}

async function doDelete(device: DeviceRow) {
  if (!confirm(`Delete device ${device.imei}? This cannot be undone.`)) return
  try {
    await store.destroy(device.id)
    toast.push('Device deleted', 'success')
    await q.load()
  } catch (e: unknown) {
    toast.push(errMsg(e, 'Delete failed'), 'error')
  }
}
</script>

<style scoped>
.doc-link {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--brand-deep);
  text-decoration: none;
}
.doc-link:hover,
.sim-link:hover {
  text-decoration: underline;
}
.sim-link {
  font-family: var(--font-mono);
  color: inherit;
  text-decoration: none;
}
.no-sim {
  color: var(--color-text-muted);
  font-size: 0.82rem;
}
.tag {
  margin-left: 0.35rem;
  font-size: 0.68rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #e1251b;
}
.row-actions {
  display: flex;
  gap: 0.25rem;
  justify-content: flex-end;
}
.muted {
  color: var(--text-muted, #6b7280);
  font-size: 0.85rem;
  margin: -0.25rem 0 0.5rem;
}
</style>
