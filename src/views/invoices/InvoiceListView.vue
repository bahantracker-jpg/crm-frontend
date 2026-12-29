<template>
  <div class="page">
    <PageHeader title="Invoices" subtitle="Billing with verified totals">
      <template #actions>
        <button v-if="canAccessModule('reports.reports')" type="button" class="btn btn-secondary" @click="downloadCsv('/reports/invoices/export', 'mytrack-invoices.csv', q.filterParams())">Export CSV</button>
        <RouterLink v-if="canCreate('sales.invoices')" class="btn btn-primary" to="/invoices/create">New invoice</RouterLink>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <div v-if="selected.length" class="bulk-bar">
      <span><strong>{{ selected.length }}</strong> selected</span>
      <button type="button" class="btn btn-primary btn-sm" @click="openSend(selected.map(Number))">Send by e-mail / SMS</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="selected = []">Clear</button>
    </div>

    <DataTable v-model:selected="selected" :columns="columns" :rows="rows" :loading="q.loading.value" :selectable="canEdit('sales.invoices')">
      <template #cell-invoice_number="{ row }">
        <RouterLink class="inv-link" :to="`/invoices/${(row as InvoiceRow).id}`">{{
          (row as InvoiceRow).invoice_number ?? '#' + (row as InvoiceRow).id
        }}</RouterLink>
      </template>
      <template #cell-client.name="{ row }">{{ (row as InvoiceRow).client?.name ?? '—' }}</template>
      <template #cell-invoice_total="{ value }"><MoneyText :value="value as number" /></template>
      <template #cell-amount_due="{ value }"><MoneyText :value="value as number" /></template>
      <template #cell-status="{ value }"><InvoiceStatusBadge :status="String(value)" /></template>
      <template #actions="{ row }">
        <button
          v-if="canEdit('sales.invoices') && !['void', 'rejected', 'expired'].includes(String((row as InvoiceRow).status))"
          type="button"
          class="btn btn-secondary btn-sm"
          @click="openSend([(row as InvoiceRow).id], row as InvoiceRow)"
        >
          Send
        </button>
        <RouterLink class="btn btn-secondary btn-sm" :to="`/invoices/${(row as InvoiceRow).id}`">View</RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="pdf(row as InvoiceRow)">PDF</button>
        <RouterLink
          v-if="canEdit('sales.invoices') && !['paid', 'void'].includes(String((row as InvoiceRow).status))"
          class="btn btn-secondary btn-sm"
          :to="`/invoices/${(row as InvoiceRow).id}/edit`"
          >Edit</RouterLink
        >
        <button
          v-if="canDestroy('sales.invoices') && isDeletable(row as InvoiceRow)"
          type="button"
          class="btn btn-ghost btn-sm btn-danger"
          @click="remove(row as InvoiceRow)"
        >
          Delete
        </button>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <SendDocumentModal
      :open="send.open"
      kind="invoice"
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
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { CLIENT_CATEGORIES, INVOICE_STATUSES, PAYMENT_STATES, YES_NO } from '@/constants/options'
import { useInvoicesStore } from '@/stores/invoices'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import SendDocumentModal from '@/components/SendDocumentModal.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import MoneyText from '@/components/MoneyText.vue'
import InvoiceStatusBadge from '@/components/InvoiceStatusBadge.vue'
import type { Invoice } from '@/types/invoice'
import { downloadCsv, downloadFile } from '@/api/download'

type InvoiceRow = Invoice & Record<string, unknown>

const store = useInvoicesStore()
const toast = useToastStore()
const { canCreate, canAccessModule, canDestroy, canEdit } = usePermissions()

async function pdf(row: InvoiceRow) {
  try {
    await downloadFile(`/invoices/${row.id}/pdf`, `${row.invoice_number ?? 'invoice-' + row.id}.pdf`)
  } catch {
    toast.push('PDF download failed', 'error')
  }
}

/** No payment applied yet (paid invoices must be voided instead). */
function isDeletable(row: InvoiceRow) {
  return row.status !== 'paid' && Number(row.amount_due) >= Number(row.invoice_total)
}

async function remove(row: InvoiceRow) {
  if (!confirm(`Delete invoice ${row.invoice_number ?? '#' + row.id}?`)) return
  try {
    await store.destroy(row.id)
    await q.load()
    toast.push('Invoice deleted', 'success')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.push(err.response?.data?.message ?? 'Delete failed', 'error')
  }
}

const clientOptions = useClientOptions()
const q = useListQuery<Invoice>('/invoices', {
  search: '',
  client_id: '',
  status: '',
  payment_state: '',
  category: '',
  recurring: '',
  date_from: '',
  date_to: '',
})
const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Invoice #, client, phone…' },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  { key: 'payment_state', type: 'select', label: 'Payment', options: PAYMENT_STATES },
  { key: 'status', type: 'select', label: 'Status', options: INVOICE_STATUSES },
  { key: 'category', type: 'select', label: 'Client type', options: CLIENT_CATEGORIES },
  { key: 'recurring', type: 'select', label: 'Recurring', options: YES_NO },
  { key: 'date_from', type: 'date', label: 'Issued from' },
  { key: 'date_to', type: 'date', label: 'Issued to' },
])

const columns: DataTableColumn[] = [
  { key: 'invoice_number', label: '#' },
  { key: 'client.name', label: 'Client' },
  { key: 'issue_date', label: 'Issued' },
  { key: 'due_date', label: 'Due date' },
  { key: 'status', label: 'Status' },
  { key: 'invoice_total', label: 'Total', align: 'right' },
  { key: 'amount_due', label: 'Due', align: 'right' },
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

function openSend(ids: number[], row?: InvoiceRow) {
  const client = (row as { client?: { email?: string | null; work_phone?: string | null } } | undefined)?.client
  Object.assign(send, {
    open: true,
    ids,
    label: row ? String(row.invoice_number ?? '') : '',
    status: row ? String(row.status ?? '') : null,
    email: client?.email ?? null,
    phone: client?.work_phone ?? null,
  })
}

function onSent() {
  if (send.ids.length > 1) selected.value = []
  q.load()
}

const rows = computed(() => q.rows.value.map((i) => ({ ...i }) as InvoiceRow))

onMounted(() => q.load())
</script>
