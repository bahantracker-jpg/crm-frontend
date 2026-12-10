<template>
  <div class="page">
    <PageHeader title="Employees" subtitle="KAMs, technicians, and staff">
      <template #actions>
        <button v-if="canCreate('hrm.employees')" type="button" class="btn btn-primary" @click="openForm()">New employee</button>
      </template>
    </PageHeader>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value">
      <template #cell-name="{ row }">
        <strong>{{ (row as ERow).name }}</strong>
        <small v-if="(row as ERow).position" class="sub">{{ (row as ERow).position }}</small>
      </template>
      <template #cell-department="{ row }">{{ deptName(row as ERow) }}</template>
      <template #cell-is_active="{ value }"><StatusBadge :status="value ? 'active' : 'inactive'" /></template>
      <template #actions="{ row }">
        <div class="row-actions">
          <button v-if="canEdit('hrm.employees')" type="button" class="btn btn-secondary btn-sm" @click="openForm(row as ERow)">Edit</button>
          <button v-if="canDestroy('hrm.employees')" type="button" class="btn btn-ghost btn-sm btn-danger" @click="remove(row as ERow)">Delete</button>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel modal-panel--wide" @submit.prevent="save">
          <h2>{{ editingId ? 'Edit employee' : 'New employee' }}</h2>
          <div class="form-grid">
            <div class="form-field"><label>First name</label><input v-model="form.first_name" required maxlength="255" /></div>
            <div class="form-field"><label>Last name</label><input v-model="form.last_name" required maxlength="255" /></div>
          </div>
          <div class="form-grid">
            <div class="form-field"><label>Email</label><input v-model="form.email" type="email" /></div>
            <div class="form-field"><label>Phone</label><input v-model="form.phone" maxlength="50" /></div>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Department</label>
              <select v-model="form.department_id">
                <option :value="null">—</option>
                <option v-for="d in departments" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Designation</label>
              <select v-model="form.designation_id">
                <option :value="null">—</option>
                <option v-for="d in designations" :key="d.id" :value="d.id">{{ d.name }}</option>
              </select>
            </div>
          </div>
          <div class="form-grid">
            <div class="form-field"><label>Position / title</label><input v-model="form.position" maxlength="100" /></div>
            <div class="form-field"><label>Join date</label><input v-model="form.join_date" type="date" /></div>
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label>Employment status</label>
              <select v-model="form.employment_status">
                <option v-for="o in EMPLOYMENT" :key="o.value" :value="o.value">{{ o.label }}</option>
              </select>
            </div>
            <div class="form-field">
              <label>Pay</label>
              <div class="pay-row">
                <select v-model="form.pay_type">
                  <option value="monthly">Monthly</option>
                  <option value="daily">Daily</option>
                  <option value="hourly">Hourly</option>
                </select>
                <input v-model.number="form.pay_rate" type="number" min="0" step="0.01" placeholder="Rate" />
              </div>
            </div>
          </div>
          <label class="form-check"><input v-model="form.is_active" type="checkbox" /> Active</label>
          <p v-if="error" class="alert alert-error">{{ error }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { useListQuery } from '@/composables/useListQuery'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { YES_NO } from '@/constants/options'
import type { Employee } from '@/types/employee'

type ERow = Employee & Record<string, unknown>
type Lite = { id: number; name: string }

const EMPLOYMENT = [
  { value: 'active', label: 'Active' },
  { value: 'probation', label: 'Probation' },
  { value: 'contract', label: 'Contract' },
  { value: 'resigned', label: 'Resigned' },
  { value: 'terminated', label: 'Terminated' },
]

const toast = useToastStore()
const { canCreate, canEdit, canDestroy } = usePermissions()
const departments = ref<Lite[]>([])
const designations = ref<Lite[]>([])

const q = useListQuery<Employee>('/employees', { search: '', department_id: '', designation_id: '', employment_status: '', is_active: '' })
const filterFields = computed<FilterField[]>(() => [
  { key: 'search', type: 'search', placeholder: 'Name, email, phone, position…' },
  { key: 'department_id', type: 'select', label: 'Department', options: departments.value.map((d) => ({ value: String(d.id), label: d.name })) },
  { key: 'designation_id', type: 'select', label: 'Designation', options: designations.value.map((d) => ({ value: String(d.id), label: d.name })) },
  { key: 'employment_status', type: 'select', label: 'Employment', options: EMPLOYMENT },
  { key: 'is_active', type: 'select', label: 'Active', options: YES_NO },
])

const columns: DataTableColumn[] = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'department', label: 'Department' },
  { key: 'join_date', label: 'Joined' },
  { key: 'is_active', label: 'Status' },
]
const rows = computed(() => q.rows.value.map((e) => ({ ...e }) as ERow))

function deptName(e: ERow) {
  return departments.value.find((d) => d.id === e.department_id)?.name ?? e.department ?? '—'
}

onMounted(async () => {
  q.load()
  const [d, g] = await Promise.allSettled([
    unwrapData<Lite[]>(api.get('/hrm/departments')),
    unwrapData<Lite[]>(api.get('/hrm/designations')),
  ])
  if (d.status === 'fulfilled') departments.value = Array.isArray(d.value) ? d.value : []
  if (g.status === 'fulfilled') designations.value = Array.isArray(g.value) ? g.value : []
})

const modal = ref(false)
const saving = ref(false)
const error = ref('')
const editingId = ref<number | null>(null)
const blank = () => ({
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  department_id: null as number | null,
  designation_id: null as number | null,
  position: '',
  join_date: '',
  employment_status: 'active',
  pay_type: 'monthly',
  pay_rate: null as number | null,
  is_active: true,
})
const form = reactive(blank())

function openForm(e?: ERow) {
  editingId.value = e?.id ?? null
  error.value = ''
  Object.assign(form, blank())
  if (e) {
    Object.assign(form, {
      first_name: e.first_name ?? '',
      last_name: e.last_name ?? '',
      email: e.email ?? '',
      phone: e.phone ?? '',
      department_id: e.department_id ?? null,
      designation_id: e.designation_id ?? null,
      position: e.position ?? '',
      join_date: e.join_date ?? '',
      employment_status: e.employment_status ?? 'active',
      pay_type: e.pay_type ?? 'monthly',
      pay_rate: e.pay_rate ?? null,
      is_active: !!e.is_active,
    })
  }
  modal.value = true
}

async function save() {
  saving.value = true
  error.value = ''
  const dept = departments.value.find((d) => d.id === form.department_id)
  const payload = {
    ...form,
    email: form.email || null,
    phone: form.phone || null,
    join_date: form.join_date || null,
    department: dept?.name ?? null,
  }
  try {
    if (editingId.value) await api.put(`/employees/${editingId.value}`, payload)
    else await api.post('/employees', payload)
    toast.push('Employee saved', 'success')
    modal.value = false
    await q.load()
  } catch (e: unknown) {
    error.value = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Save failed'
  } finally {
    saving.value = false
  }
}

async function remove(e: ERow) {
  if (!confirm(`Delete employee ${e.name}?`)) return
  try {
    await api.delete(`/employees/${e.id}`)
    toast.push('Employee deleted', 'success')
    await q.load()
  } catch {
    toast.push('Delete failed', 'error')
  }
}
</script>

<style scoped>
.row-actions {
  display: flex;
  gap: 0.3rem;
  justify-content: flex-end;
}
.sub {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.modal-panel--wide {
  max-width: 620px;
}
.pay-row {
  display: flex;
  gap: 0.4rem;
}
.pay-row select {
  flex: 0 0 110px;
}
.form-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.25rem 0 1rem;
}
</style>
