<template>
  <div class="page">
    <PageHeader title="Inventory" subtitle="Purchased hardware, SIM cards and ready-to-ship bundles">
      <template #actions>
        <button v-if="tab === 'sims' && canCreate('inventory.stock')" type="button" class="btn btn-secondary" @click="openSimModal">Add SIM</button>
        <RouterLink v-if="canCreate('inventory.stock')" class="btn btn-primary" to="/inventory/purchases/create">Receive stock</RouterLink>
      </template>
    </PageHeader>

    <div class="card-grid inv-kpis">
      <div class="card kpi-card">
        <p class="kpi-label">Devices in stock</p>
        <p class="kpi-value">{{ summary?.devices.in_stock ?? '—' }}</p>
        <p class="kpi-sub">excl. demo pool</p>
      </div>
      <div class="card kpi-card kpi-card--green">
        <p class="kpi-label">Ready bundles</p>
        <p class="kpi-value">{{ summary?.devices.ready_bundles ?? '—' }}</p>
        <p class="kpi-sub">device + SIM in stock</p>
      </div>
      <div class="card kpi-card" :class="{ 'kpi-card--red': (summary?.devices.without_sim ?? 0) > 0 }">
        <p class="kpi-label">Without SIM</p>
        <p class="kpi-value">{{ summary?.devices.without_sim ?? '—' }}</p>
        <p class="kpi-sub">stock devices to pair</p>
      </div>
      <div class="card kpi-card">
        <p class="kpi-label">Demo pool</p>
        <p class="kpi-value">{{ summary?.devices.demo_pool ?? '—' }}</p>
      </div>
      <div class="card kpi-card">
        <p class="kpi-label">Sold to clients</p>
        <p class="kpi-value">{{ summary?.devices.sold ?? '—' }}</p>
      </div>
      <div class="card kpi-card">
        <p class="kpi-label">SIMs available</p>
        <p class="kpi-value">{{ summary?.sims.available ?? '—' }}</p>
        <p v-if="operatorBreakdown" class="kpi-sub">{{ operatorBreakdown }}</p>
      </div>
      <div class="card kpi-card kpi-card--dark">
        <p class="kpi-label">SIM monthly cost</p>
        <p class="kpi-value"><MoneyText :value="summary?.sims.monthly_cost ?? 0" /></p>
        <p class="kpi-sub">SIMs in use</p>
      </div>
    </div>

    <nav class="tabs">
      <button type="button" class="tab" :class="{ 'tab--active': tab === 'purchases' }" @click="setTab('purchases')">Purchases</button>
      <button type="button" class="tab" :class="{ 'tab--active': tab === 'sims' }" @click="setTab('sims')">SIM cards</button>
    </nav>

    <template v-if="tab === 'purchases'">
      <FilterBar :fields="purchaseFields" :model="purchases.filters" :active="purchases.hasActiveFilters()" :total="purchases.meta.value.total" @reset="purchases.reset()" />
      <DataTable :columns="purchaseColumns" :rows="purchaseRows" :loading="purchases.loading.value" empty-text="No purchases yet.">
        <template #cell-purchase_number="{ row }">
          <RouterLink class="doc-link" :to="`/inventory/purchases/${(row as PRow).id}`">{{ (row as PRow).purchase_number }}</RouterLink>
        </template>
        <template #cell-purchase_date="{ value }">{{ String(value ?? '').slice(0, 10) || '—' }}</template>
        <template #cell-warehouse.name="{ row }">{{ (row as PRow).warehouse?.name ?? '—' }}</template>
        <template #cell-total_cost="{ value }"><MoneyText :value="value as number" /></template>
        <template #actions="{ row }">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/inventory/purchases/${(row as PRow).id}`">View</RouterLink>
        </template>
      </DataTable>
      <PaginationBar :meta="purchases.meta.value" @page="purchases.setPage" />
    </template>

    <template v-else>
      <FilterBar :fields="simFields" :model="sims.filters" :active="sims.hasActiveFilters()" :total="sims.meta.value.total" @reset="sims.reset()" />
      <DataTable :columns="simColumns" :rows="simRows" :loading="sims.loading.value" empty-text="No SIM cards found.">
        <template #cell-msisdn="{ row }">
          <RouterLink class="doc-link" :to="`/inventory/sims/${(row as SRow).id}`">{{ (row as SRow).msisdn }}</RouterLink>
        </template>
        <template #cell-iccid="{ value }"><span class="mono">{{ value ?? '—' }}</span></template>
        <template #cell-operator="{ value }">{{ operatorLabel(String(value ?? '')) }}</template>
        <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
        <template #cell-device="{ row }">
          <template v-if="(row as SRow).device">
            <RouterLink class="doc-link" :to="`/devices/${(row as SRow).device!.id}`">{{ (row as SRow).device!.imei }}</RouterLink>
            <span v-if="(row as SRow).device!.client" class="sub">{{ (row as SRow).device!.client }}</span>
          </template>
          <span v-else class="muted">—</span>
        </template>
        <template #cell-last_recharged_at="{ value }">{{ value ?? '—' }}</template>
        <template #actions="{ row }">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/inventory/sims/${(row as SRow).id}`">View</RouterLink>
        </template>
      </DataTable>
      <PaginationBar :meta="sims.meta.value" @page="sims.setPage" />
    </template>

    <Teleport to="body">
      <div v-if="simModal" class="modal-backdrop" @click.self="simModal = false">
        <form class="modal-panel" @submit.prevent="saveSim">
          <h2>Add SIM card</h2>
          <div class="form-field">
            <label>Mobile number (MSISDN)</label>
            <input v-model="simForm.msisdn" required maxlength="20" placeholder="01XXXXXXXXX" />
            <small v-if="simErrors.msisdn" class="field-error">{{ simErrors.msisdn }}</small>
          </div>
          <div class="form-field">
            <label>ICCID (optional)</label>
            <input v-model="simForm.iccid" maxlength="32" />
            <small v-if="simErrors.iccid" class="field-error">{{ simErrors.iccid }}</small>
          </div>
          <div class="form-field">
            <label>Operator</label>
            <select v-model="simForm.operator" required>
              <option v-for="o in SIM_OPERATORS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
          </div>
          <div class="form-field">
            <label>Plan (optional)</label>
            <input v-model="simForm.plan" maxlength="100" />
          </div>
          <div class="form-field">
            <label>Unit cost</label>
            <input v-model.number="simForm.unit_cost" type="number" min="0" step="0.01" />
          </div>
          <div class="form-field">
            <label>Monthly cost</label>
            <input v-model.number="simForm.monthly_cost" type="number" min="0" step="0.01" />
          </div>
          <div class="form-field">
            <label>Notes</label>
            <input v-model="simForm.notes" />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="simModal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="simBusy">{{ simBusy ? 'Saving…' : 'Save' }}</button>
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
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { FilterValues, PageMeta } from '@/composables/useListQuery'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { SIM_OPERATORS, SIM_STATUSES } from '@/constants/options'
import type { InventorySummary, Purchase, SimCardRow, Warehouse } from '@/types/inventory'

type PRow = Purchase & Record<string, unknown>
type SRow = SimCardRow & Record<string, unknown>
type Tab = 'purchases' | 'sims'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canCreate } = usePermissions()

const tab = ref<Tab>(route.query.tab === 'sims' ? 'sims' : 'purchases')
const summary = ref<InventorySummary | null>(null)
const warehouses = ref<Warehouse[]>([])

/**
 * Two server-side lists on one page. useListQuery rewrites the whole URL query on
 * every load (which would drop ?tab= and mix both tabs' filters), so this page keeps
 * a small local equivalent and only mirrors the active tab into the URL.
 */
function makeList<T>(path: string, defaults: FilterValues, perPage = 20) {
  const filters = reactive<FilterValues>({ ...defaults })
  const page = ref(1)
  const rows = ref<T[]>([]) as { value: T[] }
  const meta = ref<PageMeta>({ current_page: 1, last_page: 1, per_page: perPage, total: 0 })
  const loading = ref(false)
  let loaded = false
  let seq = 0

  async function load() {
    const mine = ++seq
    loaded = true
    loading.value = true
    try {
      const params: Record<string, string | number> = { page: page.value, per_page: perPage }
      for (const [k, v] of Object.entries(filters)) if (v !== '' && v != null) params[k] = v
      const res = await api.get<{ data: T[] | { data: T[] }; meta?: Partial<PageMeta> }>(path, { params })
      if (mine !== seq) return
      const data = res.data.data
      rows.value = Array.isArray(data) ? data : (data.data ?? [])
      const m = res.data.meta
      meta.value = {
        current_page: m?.current_page ?? 1,
        last_page: m?.last_page ?? 1,
        per_page: m?.per_page ?? perPage,
        total: m?.total ?? rows.value.length,
      }
    } catch (e) {
      if (mine === seq) toast.push(errMsg(e, 'Could not load list'), 'error')
    } finally {
      if (mine === seq) loading.value = false
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => ({ ...filters }),
    () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        page.value = 1
        load()
      }, 300)
    },
  )

  return {
    filters,
    rows,
    meta,
    loading,
    load,
    ensureLoaded: () => (loaded ? Promise.resolve() : load()),
    setPage: (p: number) => {
      page.value = p
      load()
    },
    reset: () => Object.assign(filters, defaults),
    hasActiveFilters: () => Object.entries(filters).some(([k, v]) => v !== (defaults[k] ?? '')),
  }
}

const purchases = makeList<Purchase>('/purchases', { search: '', warehouse_id: '', date_from: '', date_to: '' })
const sims = makeList<SimCardRow>('/sim-cards', { search: '', operator: '', status: '', paired: '', available: '' }, 30)

const purchaseFields = computed<FilterField[]>(() => {
  const f: FilterField[] = [{ key: 'search', type: 'search', placeholder: 'PO number, vendor, reference…' }]
  if (warehouses.value.length) {
    f.push({ key: 'warehouse_id', type: 'select', label: 'Warehouse', options: warehouses.value.map((w) => ({ value: String(w.id), label: w.name })) })
  }
  f.push({ key: 'date_from', type: 'date', label: 'From' }, { key: 'date_to', type: 'date', label: 'To' })
  return f
})

const simFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Mobile number, ICCID, plan, device IMEI…' },
  { key: 'operator', type: 'select', label: 'Operator', options: SIM_OPERATORS },
  { key: 'status', type: 'select', label: 'Status', options: SIM_STATUSES },
  // SimCardController::index matches paired=yes|no
  { key: 'paired', type: 'select', label: 'Paired', options: [{ value: 'yes', label: 'In a device' }, { value: 'no', label: 'Not paired' }] },
  { key: 'available', type: 'select', label: 'Availability', allLabel: 'Any', options: [{ value: '1', label: 'Available to pair' }] },
])

const purchaseColumns: DataTableColumn[] = [
  { key: 'purchase_number', label: 'PO #' },
  { key: 'purchase_date', label: 'Date' },
  { key: 'vendor_name', label: 'Vendor' },
  { key: 'reference', label: 'Reference' },
  { key: 'warehouse.name', label: 'Warehouse' },
  { key: 'devices_count', label: 'Devices', align: 'right' },
  { key: 'sim_cards_count', label: 'SIMs', align: 'right' },
  { key: 'total_cost', label: 'Total', align: 'right' },
]

const simColumns: DataTableColumn[] = [
  { key: 'msisdn', label: 'MSISDN' },
  { key: 'iccid', label: 'ICCID' },
  { key: 'operator', label: 'Operator' },
  { key: 'status', label: 'Status' },
  { key: 'device', label: 'Paired device' },
  { key: 'last_recharged_at', label: 'Last recharge' },
]

const purchaseRows = computed(() => purchases.rows.value.map((r) => ({ ...r }) as PRow))
const simRows = computed(() => sims.rows.value.map((r) => ({ ...r }) as SRow))

const operatorBreakdown = computed(() => {
  const m = summary.value?.sims.by_operator
  if (!m || Array.isArray(m)) return ''
  return Object.entries(m)
    .map(([op, c]) => `${operatorLabel(op)} ${c}`)
    .join(' · ')
})

function operatorLabel(v: string) {
  return SIM_OPERATORS.find((o) => o.value === v)?.label ?? (v || '—')
}

function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

function setTab(t: Tab) {
  tab.value = t
  router.replace({ query: { ...route.query, tab: t === 'purchases' ? undefined : t } })
}

watch(tab, (t) => (t === 'sims' ? sims.ensureLoaded() : purchases.ensureLoaded()), { immediate: false })

async function loadSummary() {
  try {
    summary.value = await unwrapData<InventorySummary>(api.get('/inventory/summary'))
  } catch {
    summary.value = null
  }
}

async function loadWarehouses() {
  try {
    warehouses.value = await unwrapData<Warehouse[]>(api.get('/inventory/warehouses'))
  } catch {
    warehouses.value = []
  }
}

// ── Add SIM ────────────────────────────────────────────────────────────
const simModal = ref(false)
const simBusy = ref(false)
const simForm = reactive({
  msisdn: '',
  iccid: '',
  operator: 'gp',
  plan: '',
  unit_cost: null as number | null,
  monthly_cost: null as number | null,
  notes: '',
})
const simErrors = reactive<Record<string, string>>({})

function openSimModal() {
  Object.assign(simForm, { msisdn: '', iccid: '', operator: 'gp', plan: '', unit_cost: null, monthly_cost: null, notes: '' })
  for (const k of Object.keys(simErrors)) delete simErrors[k]
  simModal.value = true
}

async function saveSim() {
  simBusy.value = true
  for (const k of Object.keys(simErrors)) delete simErrors[k]
  try {
    await api.post('/sim-cards', {
      msisdn: simForm.msisdn.trim(),
      iccid: simForm.iccid.trim() || null,
      operator: simForm.operator,
      plan: simForm.plan.trim() || null,
      unit_cost: simForm.unit_cost === null || (simForm.unit_cost as unknown) === '' ? null : simForm.unit_cost,
      monthly_cost: simForm.monthly_cost === null || (simForm.monthly_cost as unknown) === '' ? null : simForm.monthly_cost,
      notes: simForm.notes.trim() || null,
    })
    toast.push('SIM added', 'success')
    simModal.value = false
    await Promise.all([sims.load(), loadSummary()])
  } catch (e) {
    const errors = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data?.errors
    if (errors) for (const [k, v] of Object.entries(errors)) simErrors[k] = v[0] ?? ''
    toast.push(errMsg(e, 'Could not add SIM'), 'error')
  } finally {
    simBusy.value = false
  }
}

onMounted(() => {
  loadSummary()
  loadWarehouses()
  if (tab.value === 'sims') sims.load()
  else purchases.load()
})
</script>

<style scoped>
.inv-kpis {
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  margin-bottom: 1.25rem;
}
.kpi-sub {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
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
.sub {
  display: block;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
.muted {
  color: var(--color-text-muted);
}
.field-error {
  color: #a8071a;
  font-size: 0.78rem;
}
</style>
