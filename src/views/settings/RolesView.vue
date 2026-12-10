<template>
  <div class="page">
    <PageHeader title="Roles" subtitle="Create roles and assign grouped permissions">
      <template #actions>
        <button class="btn btn-primary" type="button" @click="openCreate">New role</button>
      </template>
    </PageHeader>

    <DataTable :columns="columns" :rows="rows" :loading="loading">
      <template #cell-actions="{ row }">
        <button class="btn btn-ghost" type="button" @click="openEdit(row)">Edit</button>
      </template>
    </DataTable>

    <div v-if="editor" class="modal-backdrop" @click.self="editor = null">
      <form class="card modal" @submit.prevent="save">
        <h2>{{ editor.id ? 'Edit role' : 'Create role' }}</h2>
        <div class="form-field">
          <label>Name</label>
          <input v-model="editor.name" required :disabled="editor.name === 'super-admin'" />
        </div>
        <div v-for="group in groups" :key="group.slug" class="perm-group">
          <h3>{{ group.name }} <small>{{ group.type }}</small></h3>
          <label v-for="perm in group.permissions" :key="perm.slug" class="check">
            <input v-model="editor.permissions" type="checkbox" :value="perm.slug" />
            {{ perm.display_name }}
          </label>
        </div>
        <div class="row-actions">
          <button class="btn btn-ghost" type="button" @click="editor = null">Cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="saving">Save role</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'

interface PermissionGroup {
  slug: string
  name: string
  type?: string
  permissions?: { slug: string; display_name?: string }[]
}

interface RoleRow {
  id: number
  name: string
  permissions: string[]
}

const roles = ref<RoleRow[]>([])
const groups = ref<PermissionGroup[]>([])
const loading = ref(true)
const saving = ref(false)
const editor = ref<{ id?: number; name: string; permissions: string[] } | null>(null)

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Role' },
  { key: 'count', label: 'Permissions' },
  { key: 'actions', label: '' },
]

const rows = computed(() =>
  roles.value.map((r) => ({
    id: r.id,
    name: r.name,
    count: r.permissions?.length ?? 0,
    permissions: r.permissions,
  })),
)

function openCreate() {
  editor.value = { name: '', permissions: [] }
}

function openEdit(row: Record<string, unknown>) {
  editor.value = {
    id: Number(row.id),
    name: String(row.name),
    permissions: [...((row.permissions as string[]) ?? [])],
  }
}

async function load() {
  loading.value = true
  try {
    roles.value = await unwrapData<RoleRow[]>(api.get('/roles'))
    groups.value = await unwrapData<PermissionGroup[]>(api.get('/roles/permissions'))
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!editor.value) return
  saving.value = true
  try {
    const payload = { name: editor.value.name, permissions: editor.value.permissions }
    if (editor.value.id) {
      await api.put(`/roles/${editor.value.id}`, payload)
    } else {
      await api.post('/roles', payload)
    }
    editor.value = null
    await load()
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 32, 0.45);
  display: grid;
  place-items: center;
  z-index: 40;
  padding: 1rem;
}
.modal {
  width: min(720px, 100%);
  max-height: 85vh;
  overflow: auto;
}
.perm-group {
  margin: 0.75rem 0;
  padding-top: 0.5rem;
  border-top: 1px solid var(--color-border);
}
.perm-group h3 { font-size: 0.95rem; margin: 0 0 0.4rem; }
.check { display: flex; gap: 0.4rem; font-size: 0.85rem; margin: 0.2rem 0; }
.row-actions { display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 1rem; }
</style>
