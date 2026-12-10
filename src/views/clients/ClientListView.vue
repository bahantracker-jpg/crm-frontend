<template>
  <div class="page">
    <PageHeader title="Clients" subtitle="Fleet & telematics subscribers">
      <template #actions>
        <button v-if="canAccessModule('reports.reports')" type="button" class="btn btn-secondary" @click="exportClients">Export CSV</button>
        <button v-if="canCreate('crm.clients')" type="button" class="btn btn-primary" @click="openCreate">New client</button>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-name="{ row }">
        <RouterLink class="name-link" :to="`/clients/${(row as ClientRow).id}`">{{ (row as ClientRow).name }}</RouterLink>
        <small v-if="(row as ClientRow).company_name && (row as ClientRow).company_name !== (row as ClientRow).name" class="sub">{{ (row as ClientRow).company_name }}</small>
      </template>
      <template #cell-category="{ value }">{{ titled(String(value ?? '')) }}</template>
      <template #cell-balance="{ value }">
        <MoneyText :value="Number(value ?? 0)" :class="{ 'neg': Number(value ?? 0) < 0 }" />
      </template>
      <template #cell-life_stage="{ row }">
        <PipelineChip :stage="String((row as ClientRow).life_stage)" />
      </template>
      <template #cell-billing_mode="{ value }">
        <StatusBadge :status="String(value)" :label="billingLabel(String(value))" />
      </template>
      <template #actions="{ row }">
        <RouterLink class="btn btn-secondary btn-sm" :to="`/clients/${(row as ClientRow).id}`">View</RouterLink>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel modal-panel--wide" @submit.prevent="saveClient">
          <h2>New client</h2>
          <div class="form-field">
            <label>Name</label>
            <input v-model="form.name" required />
          </div>
          <div class="form-field">
            <label>Email</label>
            <input v-model="form.email" type="email" />
          </div>
          <div class="form-field">
            <label>Phone</label>
            <input v-model="form.work_phone" />
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Life stage</label>
              <select v-model="form.life_stage">
                <option v-for="s in stages" :key="s" :value="s">{{ lifeStageLabel(s) }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Category</label>
              <select v-model="form.category">
                <option value="personal">Personal</option>
                <option value="corporate">Corporate</option>
                <option value="distributor">Distributor</option>
              </select>
            </div>
          </div>
          <div class="form-field">
            <label>Billing mode</label>
            <div class="mode-toggle" role="group" aria-label="Billing mode">
              <button
                type="button"
                class="mode-toggle__btn"
                :class="{ 'mode-toggle__btn--active': form.billing_mode === 'prepaid' }"
                @click="form.billing_mode = 'prepaid'"
              >
                Prepaid
              </button>
              <button
                type="button"
                class="mode-toggle__btn"
                :class="{ 'mode-toggle__btn--active': form.billing_mode === 'postpaid' }"
                @click="form.billing_mode = 'postpaid'"
              >
                Postpaid
              </button>
            </div>
          </div>
          <template v-if="form.category === 'corporate'">
            <p class="form-section-label">Corporate details</p>
            <div class="form-field">
              <label>Company name</label>
              <input v-model="form.company_name" />
            </div>
            <div class="form-grid">
              <div class="form-field">
                <label>BIN</label>
                <input v-model="form.bin" />
              </div>
              <div class="form-field">
                <label>Grace days</label>
                <input v-model.number="form.grace_days" type="number" min="0" max="90" />
              </div>
            </div>
            <div class="form-grid">
              <div class="form-field">
                <label>Contact person</label>
                <input v-model="form.contact_person_name" />
              </div>
              <div class="form-field">
                <label>Designation</label>
                <input v-model="form.contact_person_designation" />
              </div>
            </div>
            <div class="form-field">
              <label>Office address</label>
              <textarea v-model="form.office_address" rows="2" />
            </div>
          </template>
          <label class="form-field opt-out-check" style="flex-direction: row; align-items: center; gap: 0.5rem"><input v-model="form.marketing_opt_out" type="checkbox" /> Do not send marketing campaigns</label>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useListQuery } from '@/composables/useListQuery'
import { BALANCE_STATES, BILLING_MODES, CLIENT_CATEGORIES, LIFE_STAGES } from '@/constants/options'
import { useClientsStore } from '@/stores/clients'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import PipelineChip from '@/components/PipelineChip.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { LIFE_STAGE_LABELS, lifeStageLabel } from '@/composables/useLifeStages'
import { downloadCsv } from '@/api/download'
import type { BillingMode, ClientCategory, ClientLifeStage } from '@/types/client'

type ClientRow = Record<string, unknown> & { id: number; name: string; company_name?: string | null; life_stage: string; billing_mode?: string }

const store = useClientsStore()
const toast = useToastStore()
const { canCreate, canAccessModule } = usePermissions()
const modal = ref(false)
const stages = Object.keys(LIFE_STAGE_LABELS) as ClientLifeStage[]

const form = reactive({
  name: '',
  email: '',
  work_phone: '',
  life_stage: 'lead' as ClientLifeStage,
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

const q = useListQuery<ClientRow>('/clients', {
  search: '',
  category: '',
  life_stage: '',
  billing_mode: '',
  balance_state: '',
  date_from: '',
  date_to: '',
})
const filterFields: FilterField[] = [
  { key: 'search', type: 'search', placeholder: 'Name, company, phone, email, BIN…' },
  { key: 'category', type: 'select', label: 'Category', options: CLIENT_CATEGORIES },
  { key: 'life_stage', type: 'select', label: 'Stage', options: LIFE_STAGES },
  { key: 'billing_mode', type: 'select', label: 'Billing', options: BILLING_MODES },
  { key: 'balance_state', type: 'select', label: 'Balance', options: BALANCE_STATES },
  { key: 'date_from', type: 'date', label: 'Joined from' },
  { key: 'date_to', type: 'date', label: 'Joined to' },
]

function titled(v: string) {
  return v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

const columns: DataTableColumn[] = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'work_phone', label: 'Phone' },
  { key: 'life_stage', label: 'Stage' },
  { key: 'category', label: 'Category' },
  { key: 'billing_mode', label: 'Billing' },
  { key: 'balance', label: 'Balance', align: 'right' },
]

const rows = computed(() => q.rows.value.map((c) => ({ ...c }) as ClientRow))

function billingLabel(mode: string) {
  return mode === 'postpaid' ? 'Postpaid' : 'Prepaid'
}

onMounted(() => q.load())

function openCreate() {
  modal.value = true
}

function exportClients() {
  const f = q.filterParams()
  downloadCsv('/reports/clients/export', 'mytrack-clients.csv', {
    ...(f.category ? { category: f.category } : {}),
    ...(f.life_stage ? { status: f.life_stage } : {}),
    ...(f.billing_mode ? { billing_mode: f.billing_mode } : {}),
    ...(f.date_from ? { date_from: f.date_from } : {}),
    ...(f.date_to ? { date_to: f.date_to } : {}),
  })
}

async function saveClient() {
  const payload = { ...form }
  if (payload.category !== 'corporate') {
    payload.company_name = ''
    payload.bin = ''
    payload.contact_person_name = ''
    payload.contact_person_designation = ''
    payload.office_address = ''
  }
  try {
    await store.create(payload)
    toast.push('Client created', 'success')
    modal.value = false
    await q.load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.push(err.response?.data?.message ?? 'Save failed', 'error')
  }
}
</script>

<style scoped>
.name-link {
  font-weight: 600;
  color: var(--ink);
  text-decoration: none;
}
.name-link:hover {
  color: var(--brand-deep);
  text-decoration: underline;
}
.sub {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.neg {
  color: var(--brand-deep);
}
.modal-panel--wide {
  max-width: 540px;
}
.form-section-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-primary);
  margin: 0.5rem 0;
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
