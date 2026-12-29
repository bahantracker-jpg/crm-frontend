<template>
  <div class="page">
    <PageHeader title="CRM tasks" subtitle="Follow-ups and installation work">
      <template #actions>
        <button type="button" class="btn primary" @click="showForm = true">New task</button>
      </template>
    </PageHeader>

    <DataTable :columns="columns" :rows="rows" :loading="loading">
      <template #cell-client.name="{ row }">{{ (row as TaskRow).client?.name ?? '—' }}</template>
      <template #cell-due_at="{ value }">{{ value ? String(value).slice(0, 16).replace('T', ' ') : '—' }}</template>
      <template #cell-status="{ value }"><StatusBadge :status="String(value)" /></template>
      <template #cell-actions="{ row }">
        <button
          v-if="(row as TaskRow).status !== 'done'"
          type="button"
          class="btn ghost sm"
          @click="complete((row as TaskRow).id)"
        >
          Done
        </button>
      </template>
    </DataTable>

    <dialog v-if="showForm" class="modal" open @click.self="showForm = false">
      <form class="card modal-body" @submit.prevent="create">
        <h3>New task</h3>
        <label>Client
          <select v-model.number="form.client_id" required>
            <option :value="0" disabled>Select a client…</option>
            <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
          </select>
        </label>
        <label>Title <input v-model="form.title" required /></label>
        <label>Type
          <select v-model="form.type">
            <option value="follow_up">Follow up</option>
            <option value="call">Call</option>
            <option value="installation">Installation</option>
            <option value="visit">Visit</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>Due <input v-model="form.due_at" type="datetime-local" /></label>
        <label>Notes <textarea v-model="form.notes" rows="2" /></label>
        <div class="modal-actions">
          <button type="button" class="btn ghost" @click="showForm = false">Cancel</button>
          <button type="submit" class="btn primary">Save</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import { useClientOptions } from '@/composables/useClientOptions'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { Paginated } from '@/types/api'

type TaskRow = {
  id: number
  title: string
  type: string
  status: string
  due_at?: string | null
  client?: { name: string }
} & Record<string, unknown>

const clientOptions = useClientOptions()
const list = ref<TaskRow[]>([])
const loading = ref(true)
const showForm = ref(false)
const form = reactive({
  client_id: 0,
  title: '',
  type: 'follow_up',
  due_at: '',
  notes: '',
})

const columns: DataTableColumn[] = [
  { key: 'title', label: 'Task' },
  { key: 'type', label: 'Type' },
  { key: 'client.name', label: 'Client' },
  { key: 'due_at', label: 'Due' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: '' },
]

const rows = computed(() => list.value.map((t) => ({ ...t }) as TaskRow))

async function load() {
  loading.value = true
  try {
    const data = await unwrapData<TaskRow[] | Paginated<TaskRow>>(api.get('/crm/tasks'))
    list.value = Array.isArray(data) ? data : (data.data ?? [])
  } finally {
    loading.value = false
  }
}

async function create() {
  await api.post('/crm/tasks', {
    ...form,
    due_at: form.due_at || null,
  })
  showForm.value = false
  form.title = ''
  await load()
}

async function complete(id: number) {
  await api.post(`/crm/tasks/${id}/complete`)
  await load()
}

onMounted(load)
</script>
