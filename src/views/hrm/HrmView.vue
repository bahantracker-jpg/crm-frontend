<template>
  <div class="page">
    <PageHeader :title="title" :subtitle="subtitle" />

    <form v-if="kind === 'departments'" class="form-row" @submit.prevent="createDepartment">
      <input v-model="deptName" placeholder="Department name" required />
      <button class="btn btn-primary" type="submit">Add</button>
    </form>
    <form v-else-if="kind === 'attendance'" class="form-row" @submit.prevent="markAttendance">
      <input v-model.number="att.employee_id" type="number" min="1" placeholder="Employee ID" required />
      <input v-model="att.work_date" type="date" required />
      <input v-model="att.check_in" type="time" />
      <button class="btn btn-primary" type="submit">Save</button>
    </form>
    <form v-else-if="kind === 'leaves'" class="form-row" @submit.prevent="requestLeave">
      <input v-model.number="leave.employee_id" type="number" min="1" placeholder="Employee ID" required />
      <input v-model.number="leave.leave_type_id" type="number" min="1" placeholder="Leave type ID" required />
      <input v-model="leave.starts_on" type="date" required />
      <input v-model="leave.ends_on" type="date" required />
      <button class="btn btn-primary" type="submit">Request</button>
    </form>
    <form v-else class="form-row" @submit.prevent="generatePayslip">
      <input v-model.number="pay.employee_id" type="number" min="1" placeholder="Employee ID" required />
      <input v-model.number="pay.year" type="number" required />
      <input v-model.number="pay.month" type="number" min="1" max="12" required />
      <button class="btn btn-primary" type="submit">Generate</button>
    </form>

    <p v-if="error" class="alert alert-error">{{ error }}</p>
    <DataTable :columns="columns" :rows="rows" :loading="loading">
      <template v-if="kind === 'leaves'" #cell-actions="{ row }">
        <button v-if="row.status === 'pending'" class="btn btn-ghost" type="button" @click="review(row, 'approve')">Approve</button>
        <button v-if="row.status === 'pending'" class="btn btn-ghost" type="button" @click="review(row, 'reject')">Reject</button>
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import type { Paginated } from '@/types/api'

const route = useRoute()
const kind = computed(() => String(route.meta.hrm ?? 'departments'))
const title = computed(() => String(route.meta.title ?? 'HRM'))
const subtitle = computed(() => String(route.meta.subtitle ?? ''))
const loading = ref(true)
const error = ref('')
const rows = ref<Record<string, unknown>[]>([])
const deptName = ref('')
const att = ref({ employee_id: 1, work_date: new Date().toISOString().slice(0, 10), check_in: '09:10' })
const leave = ref({ employee_id: 1, leave_type_id: 1, starts_on: '', ends_on: '' })
const pay = ref({ employee_id: 1, year: new Date().getFullYear(), month: new Date().getMonth() + 1 })

const columns = computed<DataTableColumn[]>(() => {
  if (kind.value === 'departments') return [{ key: 'name', label: 'Department' }, { key: 'employees_count', label: 'People' }]
  if (kind.value === 'attendance') return [{ key: 'employee', label: 'Employee' }, { key: 'work_date', label: 'Date' }, { key: 'status', label: 'Status' }, { key: 'late_minutes', label: 'Late (min)' }]
  if (kind.value === 'leaves') return [{ key: 'employee', label: 'Employee' }, { key: 'days', label: 'Days' }, { key: 'status', label: 'Status' }, { key: 'actions', label: '' }]
  return [{ key: 'employee', label: 'Employee' }, { key: 'period', label: 'Period' }, { key: 'net', label: 'Net' }, { key: 'status', label: 'Status' }]
})

function listOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  const page = data as Paginated<Record<string, unknown>>
  return page.data ?? []
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const path = {
      departments: '/hrm/departments',
      attendance: '/hrm/attendances',
      leaves: '/hrm/leave-requests',
      payroll: '/hrm/payslips',
    }[kind.value] ?? '/hrm/departments'
    const data = await unwrapData<unknown>(api.get(path))
    rows.value = listOf(data).map((row) => ({
      ...row,
      employee: (row.employee as { first_name?: string; last_name?: string } | undefined)
        ? `${(row.employee as { first_name?: string }).first_name ?? ''} ${(row.employee as { last_name?: string }).last_name ?? ''}`.trim()
        : row.employee_id,
      period: row.year ? `${row.year}-${String(row.month).padStart(2, '0')}` : '',
      work_date: typeof row.work_date === 'string' ? row.work_date.slice(0, 10) : row.work_date,
    }))
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Failed to load'
  } finally {
    loading.value = false
  }
}

async function createDepartment() {
  await api.post('/hrm/departments', { name: deptName.value })
  deptName.value = ''
  await load()
}

async function markAttendance() {
  await api.post('/hrm/attendances', att.value)
  await load()
}

async function requestLeave() {
  await api.post('/hrm/leave-requests', leave.value)
  await load()
}

async function generatePayslip() {
  await api.post('/hrm/payslips', pay.value)
  await load()
}

async function review(row: Record<string, unknown>, action: 'approve' | 'reject') {
  await api.post(`/hrm/leave-requests/${row.id}/${action}`, {})
  await load()
}

onMounted(load)
</script>

