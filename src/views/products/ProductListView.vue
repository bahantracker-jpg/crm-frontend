<template>
  <div class="page">
    <PageHeader title="Products" subtitle="Devices, subscriptions, and services">
      <template #actions>
        <button v-if="canCreate('sales.products')" type="button" class="btn btn-primary" @click="openModal()">New product</button>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-unit_price="{ value }"><MoneyText :value="value as number" /></template>
      <template #cell-type="{ value }">{{ typeLabel(String(value)) }}</template>
      <template #cell-is_recurring="{ value }"><span class="tag" :class="{ 'tag--service': value }">{{ value ? 'Recurring' : 'One-time' }}</span></template>
      <template #cell-is_active="{ value }"><StatusBadge :status="value ? 'active' : 'inactive'" /></template>
      <template #actions="{ row }">
        <button v-if="canEdit('sales.products')" type="button" class="btn btn-secondary btn-sm" @click="openModal(row as ProductRow)">Edit</button>
        <button
          v-if="canDestroy('sales.products')"
          type="button"
          class="btn btn-danger btn-sm"
          @click="askDelete(row as ProductRow)"
        >
          Delete
        </button>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="closeModal">
        <form class="modal-panel" @submit.prevent="save">
          <h2>{{ editingId ? 'Edit product' : 'New product' }}</h2>
          <div class="form-field"><label>Name</label><input v-model="form.name" required /></div>
          <div class="form-field"><label>SKU</label><input v-model="form.sku" /></div>
          <div class="form-field">
            <label for="prod-type">Type</label>
            <select id="prod-type" v-model="form.type">
              <option v-for="t in TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
            </select>
            <small class="form-hint">
              {{ form.type === 'subscription' ? 'Recurring: billed every cycle through a client subscription.' : 'One-time: billed once on an invoice. Only Subscription products can be recurring.' }}
            </small>
          </div>
          <div class="form-grid">
            <div class="form-field"><label>Unit price</label><input v-model.number="form.unit_price" type="number" step="0.01" min="0" required /></div>
            <div class="form-field"><label>VAT %</label><input v-model.number="form.vat_rate" type="number" step="0.01" min="0" /></div>
          </div>
          <label class="form-field"><input v-model="form.activates_device" type="checkbox" /> Activates the device when paid</label>
          <label class="form-field"><input v-model="form.is_active" type="checkbox" /> Active</label>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="closeModal">Cancel</button>
            <button type="submit" class="btn btn-primary">Save</button>
          </div>
        </form>
      </div>
    </Teleport>

    <ConfirmDialog
      :open="confirmOpen"
      title="Delete product?"
      message="This cannot be undone."
      @confirm="doDelete"
      @cancel="confirmOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import { useListQuery } from '@/composables/useListQuery'
import { YES_NO } from '@/constants/options'
import { useProductsStore } from '@/stores/products'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

type ProductRow = Record<string, unknown> & { id: number }

const store = useProductsStore()
const toast = useToastStore()
const { canCreate, canEdit, canDestroy } = usePermissions()
const modal = ref(false)
const editingId = ref<number | null>(null)
const confirmOpen = ref(false)
const deleteTarget = ref<number | null>(null)

const form = reactive({
  name: '',
  sku: '',
  unit_price: 0,
  vat_rate: 0,
  type: 'service',
  activates_device: false,
  is_active: true,
})

const TYPES = [
  { value: 'device', label: 'Device (one-time sale)' },
  { value: 'subscription', label: 'Subscription (recurring)' },
  { value: 'service', label: 'Service (one-time)' },
  { value: 'other', label: 'Other (one-time)' },
]
const typeLabel = (t: string) => TYPES.find((x) => x.value === t)?.label.split(' (')[0] ?? t

const q = useListQuery<ProductRow>('/products', { search: '', type: '', is_active: '', is_recurring: '' })
const filterFields: FilterField[] = [
  { key: 'search', type: 'search', placeholder: 'Name, SKU, description…' },
  { key: 'is_active', type: 'select', label: 'Active', options: YES_NO },
  { key: 'type', type: 'select', label: 'Type', options: TYPES },
  { key: 'is_recurring', type: 'select', label: 'Recurring', options: YES_NO },
]

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'sku', label: 'SKU' },
  { key: 'type', label: 'Type' },
  { key: 'is_recurring', label: 'Billing' },
  { key: 'unit_price', label: 'Price', align: 'right' },
  { key: 'vat_rate', label: 'VAT %', align: 'right' },
  { key: 'is_active', label: 'Status' },
]

const rows = computed(() => q.rows.value.map((p) => ({ ...p }) as ProductRow))

onMounted(() => q.load())

function openModal(row?: ProductRow) {
  editingId.value = row?.id ?? null
  form.name = String(row?.name ?? '')
  form.sku = String(row?.sku ?? '')
  form.unit_price = Number(row?.unit_price ?? 0)
  form.vat_rate = Number(row?.vat_rate ?? 0)
  form.type = String(row?.type ?? 'service')
  form.activates_device = Boolean(row?.activates_device ?? false)
  form.is_active = Boolean(row?.is_active ?? true)
  modal.value = true
}

function closeModal() {
  modal.value = false
}

async function save() {
  try {
    if (editingId.value) await store.update(editingId.value, form)
    else await store.create(form)
    toast.push('Product saved', 'success')
    closeModal()
    await q.load()
  } catch {
    toast.push('Save failed', 'error')
  }
}

function askDelete(row: ProductRow) {
  deleteTarget.value = row.id
  confirmOpen.value = true
}

async function doDelete() {
  if (!deleteTarget.value) return
  try {
    await store.destroy(deleteTarget.value)
    toast.push('Product deleted', 'success')
    await q.load()
  } catch {
    toast.push('Delete failed', 'error')
  } finally {
    confirmOpen.value = false
  }
}
</script>

<style scoped>
.tag { display: inline-block; padding: 0.1rem 0.5rem; border-radius: 999px; font-size: 0.75rem; background: var(--color-surface-2, #f1f1f1); }
.tag--service { background: #fde8e6; color: var(--brand, #e1251b); }
.form-hint { display: block; margin-top: 0.25rem; color: var(--color-text-muted); }
</style>
