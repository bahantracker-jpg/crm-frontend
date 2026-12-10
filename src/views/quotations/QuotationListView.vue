<template>
  <div class="page">
    <PageHeader title="Quotations" subtitle="Pre-sales proposals">
      <template #actions>
        <RouterLink v-if="canCreate('sales.quotations')" class="btn btn-primary" to="/quotations/create">New quotation</RouterLink>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <div v-if="selected.length" class="bulk-bar">
      <span><strong>{{ selected.length }}</strong> selected</span>
      <button type="button" class="btn btn-primary btn-sm" @click="openSend(selected.map(Number))">Send by e-mail / SMS</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="selected = []">Clear</button>
    </div>

    <DataTable v-model:selected="selected" :columns="columns" :rows="rows" :loading="q.loading.value" :selectable="canEdit('sales.quotations')">
      <template #cell-quotation_number="{ row }">
        <RouterLink class="doc-link" :to="`/quotations/${(row as QRow).id}`">{{ (row as QRow).quotation_number }}</RouterLink>
      </template>
      <template #cell-client.name="{ row }">{{ (row as QRow).client?.name ?? '—' }}</template>
      <template #cell-total="{ value }"><MoneyText :value="value as number" /></template>
      <template #cell-status="{ row }">
        <StatusBadge :status="(row as QRow).converted_at ? 'converted' : String((row as QRow).status)" />
      </template>
      <template #actions="{ row }">
        <button
          v-if="canEdit('sales.quotations') && !['void', 'rejected', 'expired'].includes(String((row as QRow).status))"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="openSend([(row as QRow).id], row as QRow)"
        >
          Send
        </button>
        <div class="row-actions">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/quotations/${(row as QRow).id}`">View</RouterLink>
          <RouterLink v-if="isEditable(row as QRow) && canEdit('sales.quotations')" class="btn btn-secondary btn-sm" :to="`/quotations/${(row as QRow).id}/edit`">Edit</RouterLink>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="pdfBusy === (row as QRow).id" @click="pdf(row as QRow)">PDF</button>
          <button v-if="canCreate('sales.quotations')" type="button" class="btn btn-ghost btn-sm" @click="duplicate(row as QRow)">Duplicate</button>
          <RouterLink v-if="(row as QRow).invoice_id" :to="`/invoices/${(row as QRow).invoice_id}`" class="btn btn-ghost btn-sm">Invoice →</RouterLink>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <SendDocumentModal
      :open="send.open"
      kind="quotation"
      :ids="send.ids"
      :label="send.label"
      :status="send.status"
      :default-email="send.email"
      :default-phone="send.phone"
      @close="send.open = false"
      @sent="onSent"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import SendDocumentModal from '@/components/SendDocumentModal.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { useToastStore } from '@/stores/toast'
import { downloadFile } from '@/api/download'
import type { Quotation } from '@/types/quotation'

type QRow = Quotation & Record<string, unknown>

const { canCreate, canEdit } = usePermissions()
const toast = useToastStore()
const clientOptions = useClientOptions()

const q = useListQuery<Quotation>('/quotations', { search: '', status: '', client_id: '', date_from: '', date_to: '' })

const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Search number or client…' },
  {
    key: 'status',
    type: 'select',
    label: 'Status',
    options: ['draft', 'sent', 'accepted', 'rejected', 'expired'].map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) })),
  },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  { key: 'date_from', type: 'date', label: 'Issued from' },
  { key: 'date_to', type: 'date', label: 'Issued to' },
])

const columns: DataTableColumn[] = [
  { key: 'quotation_number', label: '#' },
  { key: 'client.name', label: 'Client' },
  { key: 'issue_date', label: 'Issued' },
  { key: 'valid_until', label: 'Valid until' },
  { key: 'status', label: 'Status' },
  { key: 'total', label: 'Total', align: 'right' },
]

const selected = ref<Array<string | number>>([])
const send = reactive({
  open: false,
  ids: [] as number[],
  label: '',
  status: null as string | null,
  email: null as string | null,
  phone: null as string | null,
})

function openSend(ids: number[], row?: QRow) {
  const client = (row as { client?: { email?: string | null; work_phone?: string | null } } | undefined)?.client
  Object.assign(send, {
    open: true,
    ids,
    label: row ? String(row.quotation_number ?? '') : '',
    status: row ? String(row.status ?? '') : null,
    email: client?.email ?? null,
    phone: client?.work_phone ?? null,
  })
}

function onSent() {
  if (send.ids.length > 1) selected.value = []
  q.load()
}

const rows = computed(() => q.rows.value.map((r) => ({ ...r }) as QRow))

function isEditable(row: QRow) {
  return !row.converted_at && ['draft', 'sent'].includes(row.status)
}

const pdfBusy = ref<number | null>(null)
async function pdf(row: QRow) {
  pdfBusy.value = row.id
  try {
    await downloadFile(`/quotations/${row.id}/pdf`, `${row.quotation_number ?? 'quotation-' + row.id}.pdf`)
  } catch {
    toast.push('PDF download failed', 'error')
  } finally {
    pdfBusy.value = null
  }
}

const router = useRouter()
async function duplicate(row: QRow) {
  try {
    const copy = await unwrapData<Quotation>(api.post(`/quotations/${row.id}/duplicate`))
    toast.push(`Duplicated as ${copy.quotation_number}`, 'success')
    router.push(`/quotations/${copy.id}/edit`)
  } catch {
    toast.push('Duplicate failed', 'error')
  }
}

onMounted(() => q.load())
</script>

<style scoped>
.row-actions {
  display: flex;
  gap: 0.3rem;
  justify-content: flex-end;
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
</style>
