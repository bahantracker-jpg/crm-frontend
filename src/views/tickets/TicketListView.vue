<template>
  <div class="page">
    <PageHeader title="Support tickets" subtitle="Client issues and follow-ups">
      <template #actions>
        <button v-if="canAccessModule('reports.reports')" type="button" class="btn btn-secondary" @click="exportCsv">Export CSV</button>
        <button v-if="canCreate('support.tickets')" type="button" class="btn btn-primary" @click="openCreate">New ticket</button>
      </template>
    </PageHeader>

    <div class="quick-tabs">
      <button v-for="t in quickTabs" :key="t.label" type="button" class="quick-tab" :class="{ 'quick-tab--on': isQuick(t) }" @click="applyQuick(t)">
        {{ t.label }}
      </button>
    </div>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-number="{ row }">
        <RouterLink class="doc-link" :to="`/tickets/${(row as TRow).id}`">{{ (row as TRow).number ?? '#' + (row as TRow).id }}</RouterLink>
      </template>
      <template #cell-client.name="{ row }">{{ (row as TRow).client?.name ?? '—' }}</template>
      <template #cell-type="{ row }">{{ (row as TRow).type?.name ?? '—' }}</template>
      <template #cell-assignee="{ row }">
        <span :class="{ muted: !(row as TRow).assignee }">{{ (row as TRow).assignee?.name ?? 'Unassigned' }}</span>
      </template>
      <template #cell-priority="{ value }">
        <span class="prio" :class="`prio--${value}`">{{ value }}</span>
      </template>
      <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
      <template #cell-created_at="{ value }">{{ value ? String(value).slice(0, 10) : '—' }}</template>
      <template #actions="{ row }">
        <div class="row-actions">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/tickets/${(row as TRow).id}`">Open</RouterLink>
          <button v-if="canDestroy('support.tickets')" type="button" class="btn btn-ghost btn-sm btn-danger" @click="remove(row as TRow)">Delete</button>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel" @submit.prevent="createTicket">
          <h2>New ticket</h2>
          <div class="form-field">
            <label>Client</label>
            <select v-model="form.client_id" required>
              <option value="" disabled>Select a client…</option>
              <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
            </select>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Type</label>
              <select v-model="form.ticket_type_id">
                <option value="">—</option>
                <option v-for="t in types" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Priority</label>
              <select v-model="form.priority">
                <option v-for="p in TICKET_PRIORITIES" :key="p.value" :value="p.value">{{ p.label }}</option>
              </select>
            </div>
          </div>
          <div class="form-field">
            <label>Subject</label>
            <input v-model="form.subject" required maxlength="255" />
          </div>
          <div class="form-field">
            <label>Description</label>
            <textarea v-model="form.description" rows="3" />
          </div>
          <div class="form-field">
            <label>Assign to</label>
            <select v-model="form.assigned_to">
              <option value="">Unassigned</option>
              <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
            </select>
          </div>
          <p v-if="error" class="alert alert-error">{{ error }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Opening…' : 'Open ticket' }}</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { downloadCsv } from '@/api/download'
import { usePermissions } from '@/composables/usePermissions'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { TICKET_PRIORITIES, TICKET_STATUSES } from '@/constants/options'
import type { Ticket } from '@/types/ticket'
import type { Paginated } from '@/types/api'

type TRow = Ticket & Record<string, unknown>
type Lite = { id: number; name: string }

const router = useRouter()
const toast = useToastStore()
const auth = useAuthStore()
const { canAccessModule, canCreate, canDestroy } = usePermissions()
const clientOptions = useClientOptions()
const types = ref<Lite[]>([])
const users = ref<Lite[]>([])

const q = useListQuery<Ticket>('/tickets', {
  search: '',
  status: '',
  priority: '',
  ticket_type_id: '',
  client_id: '',
  assigned_to: '',
  open_only: '',
  date_from: '',
  date_to: '',
})

const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Ticket #, subject, client…' },
  { key: 'status', type: 'select', label: 'Status', options: TICKET_STATUSES },
  { key: 'priority', type: 'select', label: 'Priority', options: TICKET_PRIORITIES },
  { key: 'ticket_type_id', type: 'select', label: 'Type', options: types.value.map((t) => ({ value: String(t.id), label: t.name })) },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  {
    key: 'assigned_to',
    type: 'select',
    label: 'Assignee',
    options: [{ value: 'none', label: 'Unassigned' }, ...users.value.map((u) => ({ value: String(u.id), label: u.name }))],
  },
  { key: 'date_from', type: 'date', label: 'Created from' },
  { key: 'date_to', type: 'date', label: 'Created to' },
])

interface QuickTab {
  label: string
  set: Record<string, string>
}
const quickTabs = computed<QuickTab[]>(() => [
  { label: 'All', set: { open_only: '', assigned_to: '', status: '' } },
  { label: 'Open', set: { open_only: '1', assigned_to: '', status: '' } },
  { label: 'Mine', set: { open_only: '1', assigned_to: String(auth.user?.id ?? ''), status: '' } },
  { label: 'Unassigned', set: { open_only: '1', assigned_to: 'none', status: '' } },
  { label: 'Resolved', set: { open_only: '', assigned_to: '', status: 'resolved' } },
])
function isQuick(t: QuickTab) {
  return Object.entries(t.set).every(([k, v]) => (q.filters[k] ?? '') === v)
}
function applyQuick(t: QuickTab) {
  Object.assign(q.filters, t.set)
}

const columns: DataTableColumn[] = [
  { key: 'number', label: 'Ticket' },
  { key: 'subject', label: 'Subject' },
  { key: 'client.name', label: 'Client' },
  { key: 'type', label: 'Type' },
  { key: 'assignee', label: 'Assignee' },
  { key: 'priority', label: 'Priority' },
  { key: 'status', label: 'Status' },
  { key: 'created_at', label: 'Created' },
]

const rows = computed(() => q.rows.value.map((t) => ({ ...t }) as TRow))

onMounted(async () => {
  q.load()
  const [t, u] = await Promise.allSettled([
    unwrapData<Lite[]>(api.get('/ticket-types')),
    unwrapData<Lite[] | Paginated<Lite>>(api.get('/users', { params: { per_page: 200 } })),
  ])
  if (t.status === 'fulfilled') types.value = t.value
  if (u.status === 'fulfilled') users.value = Array.isArray(u.value) ? u.value : (u.value.data ?? [])
})

const modal = ref(false)
const saving = ref(false)
const error = ref('')
const form = reactive({
  client_id: '' as number | '',
  ticket_type_id: '' as number | '',
  priority: 'normal',
  subject: '',
  description: '',
  assigned_to: '' as number | '',
})

function openCreate() {
  Object.assign(form, { client_id: '', ticket_type_id: '', priority: 'normal', subject: '', description: '', assigned_to: '' })
  error.value = ''
  modal.value = true
}

async function createTicket() {
  saving.value = true
  error.value = ''
  try {
    const t = await unwrapData<Ticket>(
      api.post('/tickets', {
        client_id: form.client_id,
        ticket_type_id: form.ticket_type_id || null,
        priority: form.priority,
        subject: form.subject,
        description: form.description || null,
        assigned_to: form.assigned_to || null,
      }),
    )
    toast.push(`Ticket ${t.number ?? ''} opened`, 'success')
    modal.value = false
    router.push(`/tickets/${t.id}`)
  } catch (e: unknown) {
    error.value = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not open the ticket'
  } finally {
    saving.value = false
  }
}

async function remove(row: TRow) {
  if (!confirm(`Delete ticket ${row.number ?? '#' + row.id}?`)) return
  try {
    await api.delete(`/tickets/${row.id}`)
    toast.push('Ticket deleted', 'success')
    await q.load()
  } catch {
    toast.push('Delete failed', 'error')
  }
}

function exportCsv() {
  const f = q.filterParams()
  const p: Record<string, string | number> = {}
  for (const k of ['status', 'client_id', 'date_from', 'date_to']) if (f[k]) p[k] = f[k]
  downloadCsv('/reports/tickets/export', 'mytrack-tickets.csv', p)
}
</script>

<style scoped>
.quick-tabs {
  display: flex;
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
.doc-link {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--brand-deep);
  text-decoration: none;
}
.row-actions {
  display: flex;
  gap: 0.3rem;
  justify-content: flex-end;
}
.muted {
  color: var(--color-text-muted);
}
.prio {
  text-transform: capitalize;
  font-size: 0.82rem;
  font-weight: 600;
}
.prio--high {
  color: #b86e00;
}
.prio--urgent {
  color: var(--brand-deep);
}
.prio--low {
  color: var(--color-text-muted);
}
</style>
