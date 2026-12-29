<template>
  <div class="page">
    <PageHeader title="Payments" subtitle="Instant apply — no approval queue">
      <template #actions>
        <button v-if="canAccessModule('reports.reports')" type="button" class="btn btn-secondary" @click="downloadCsv('/reports/payments/export', 'mytrack-payments.csv', q.filterParams())">Export CSV</button>
        <RouterLink v-if="canCreate('sales.payments')" class="btn btn-primary" to="/payments/create">Record payment</RouterLink>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-client.name="{ row }">{{ (row as PayRow).client?.name ?? '—' }}</template>
      <template #cell-amount="{ row }">
        <MoneyText :value="(row as PayRow).amount_final ?? (row as PayRow).amount" />
      </template>
      <template #cell-status="{ row }">
        <StatusBadge :status="(row as PayRow).status" :label="statusLabel(row as PayRow)" />
      </template>
      <template #actions="{ row }">
        <button
          v-if="showApprove(row as PayRow)"
          type="button"
          class="btn btn-accent btn-sm"
          @click="approve((row as PayRow).id)"
        >
          Approve
        </button>
        <button
          v-if="hasPermission('sales.payments.correct') && (row as PayRow).status === 'approved'"
          type="button"
          class="btn btn-danger btn-sm"
          @click="voidPay((row as PayRow).id)"
        >
          Void
        </button>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { useListQuery } from '@/composables/useListQuery'
import { useClientOptions } from '@/composables/useClientOptions'
import { CLIENT_CATEGORIES, PAYMENT_METHODS, PAYMENT_STATUSES } from '@/constants/options'
import { usePaymentsStore } from '@/stores/payments'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { Payment } from '@/types/payment'
import { errorMessage } from '@/api/client'
import { downloadCsv } from '@/api/download'

type PayRow = Payment & Record<string, unknown>

const store = usePaymentsStore()
const toast = useToastStore()
const { canCreate, canEdit, hasPermission, canAccessModule } = usePermissions()

const clientOptions = useClientOptions()
const q = useListQuery<Payment>('/payments', {
  search: '',
  client_id: '',
  status: '',
  payment_method: '',
  category: '',
  date_from: '',
  date_to: '',
})
const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Reference, transaction ID, client…' },
  { key: 'client_id', type: 'select', label: 'Client', options: clientOptions.value },
  { key: 'payment_method', type: 'select', label: 'Method', options: PAYMENT_METHODS },
  { key: 'status', type: 'select', label: 'Status', options: PAYMENT_STATUSES },
  { key: 'category', type: 'select', label: 'Client type', options: CLIENT_CATEGORIES },
  { key: 'date_from', type: 'date', label: 'From' },
  { key: 'date_to', type: 'date', label: 'To' },
])

const columns: DataTableColumn[] = [
  { key: 'id', label: 'ID' },
  { key: 'approved_at', label: 'Date' },
  { key: 'client.name', label: 'Client' },
  { key: 'payment_method', label: 'Method' },
  { key: 'reference', label: 'Reference' },
  { key: 'amount', label: 'Amount', align: 'right' },
  { key: 'status', label: 'Status' },
]

const rows = computed(() =>
  q.rows.value.map(
    (p) =>
      ({
        ...p,
        approved_at: (p.approved_at ?? (p as Payment & { created_at?: string }).created_at ?? '').slice(0, 10) || '—',
      }) as PayRow,
  ),
)

function statusLabel(p: Payment) {
  if (p.auto_applied && p.status === 'approved') return 'Applied'
  return p.status.replace(/_/g, ' ')
}

function showApprove(p: Payment) {
  if (!canEdit('sales.payments')) return false
  if (p.status === 'approved' || p.auto_applied) return false
  return p.status === 'pending'
}

onMounted(() => q.load())

async function approve(id: number) {
  try {
    await store.approve(id)
    toast.push('Payment approved', 'success')
    await q.load()
  } catch {
    toast.push('Approve failed', 'error')
  }
}

async function voidPay(id: number) {
  const reason = prompt('Void this payment? Invoices it paid become unpaid again.\n\nReason:')?.trim()
  if (!reason) return
  try {
    await store.voidPayment(id, reason)
    toast.push('Payment voided', 'success')
    await q.load()
  } catch (e) {
    toast.push(errorMessage(e, 'Void failed'), 'error')
  }
}
</script>
