<template>
  <div class="page">
    <PageHeader title="Users" subtitle="Who can access MyTrack">
      <template #actions>
        <button v-if="canCreate('settings.users')" type="button" class="btn btn-primary" @click="openCreate">New user</button>
      </template>
    </PageHeader>

    <DataTable :columns="columns" :rows="rows" :loading="loading">
      <template #cell-roles="{ row }">{{ roleNames(row as UserRow) }}</template>
      <template #cell-is_active="{ value }"><StatusBadge :status="value ? 'active' : 'inactive'" /></template>
      <template #actions="{ row }">
        <button v-if="canEdit('settings.users')" type="button" class="btn btn-secondary btn-sm" @click="openEdit(row as UserRow)">Edit</button>
        <button
          v-if="canImpersonate(row as UserRow)"
          type="button"
          class="btn btn-ghost btn-sm"
          title="Open the app exactly as this user sees it (1 hour, logged)"
          @click="signInAs(row as UserRow)"
        >
          Sign in as
        </button>
        <button
          v-if="canDestroy('settings.users') && (row as UserRow).id !== auth.user?.id"
          type="button"
          class="btn btn-ghost btn-sm btn-danger"
          @click="remove(row as UserRow)"
        >
          Delete
        </button>
      </template>
    </DataTable>

    <Teleport to="body">
      <div v-if="modal" class="modal-backdrop" @click.self="modal = false">
        <form class="modal-panel" @submit.prevent="save">
          <h2>{{ editingId ? 'Edit user' : 'New user' }}</h2>
          <div class="form-field"><label>Name</label><input v-model="form.name" required /></div>
          <div class="form-field">
            <label>Email</label>
            <input v-model="form.email" type="email" required :disabled="!!editingId" />
            <small v-if="editingId" class="field-hint">Email can't be changed after creation.</small>
          </div>
          <div class="form-field">
            <label>{{ editingId ? 'Reset password (optional)' : 'Password' }}</label>
            <input v-model="form.password" type="password" :required="!editingId" minlength="8" autocomplete="new-password" />
          </div>
          <div v-if="roles.length" class="form-field">
            <label>Roles</label>
            <div class="role-list">
              <label v-for="r in roles" :key="r.name" class="role-chip" :class="{ 'role-chip--on': form.roles.includes(r.name) }">
                <input type="checkbox" :value="r.name" v-model="form.roles" />
                {{ r.display_name || r.name }}
              </label>
            </div>
          </div>
          <label class="form-check"><input v-model="form.is_active" type="checkbox" /> Active</label>
          <div v-if="error" class="alert alert-error">{{ error }}</div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="modal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Save</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { useAuthStore } from '@/stores/auth'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { AuthRole, AuthUser } from '@/types/auth'

interface UserRow extends AuthUser {
  [key: string]: unknown
}

const toast = useToastStore()
const auth = useAuthStore()
const { canCreate, canEdit, canDestroy } = usePermissions()

function canImpersonate(u: UserRow): boolean {
  const me = auth.user
  if (!me || auth.impersonator || u.id === me.id || !u.is_active) return false
  if (!me.is_super_admin && !me.permissions?.includes('settings.users.impersonate')) return false
  const names = (u.roles ?? []).map((r) => (typeof r === 'string' ? r : r.name))
  if (names.includes('super-admin')) return false
  return me.is_super_admin || !names.includes('admin')
}

async function signInAs(u: UserRow) {
  if (!confirm(`Sign in as ${u.name}? You will see exactly what they see for up to 1 hour. Everything is logged.`)) return
  try {
    await auth.impersonate(u.id)
  } catch (e) {
    toast.push((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not sign in as this user', 'error')
  }
}
const users = ref<UserRow[]>([])
const roles = ref<AuthRole[]>([])
const loading = ref(true)
const busy = ref(false)
const modal = ref(false)
const editingId = ref<number | null>(null)
const error = ref('')

const form = reactive({
  name: '',
  email: '',
  password: '',
  is_active: true,
  roles: [] as string[],
})

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'roles', label: 'Roles' },
  { key: 'is_active', label: 'Status' },
]

const rows = computed(() => users.value.map((u) => ({ ...u }) as Record<string, unknown>))

function roleNames(u: UserRow) {
  return (u.roles ?? []).map((r) => r.display_name || r.name).join(', ') || '—'
}

onMounted(async () => {
  await load()
  try {
    roles.value = await unwrapData<AuthRole[]>(api.get('/roles'))
  } catch {
    /* no roles.access — role editing hidden, rest still works */
  }
})

async function load() {
  loading.value = true
  try {
    users.value = await unwrapData<UserRow[]>(api.get('/users'))
  } finally {
    loading.value = false
  }
}

async function remove(u: UserRow) {
  if (!confirm(`Delete user ${u.name} (${u.email})? This cannot be undone.`)) return
  try {
    await api.delete(`/users/${u.id}`)
    toast.push('User deleted', 'success')
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.push(err.response?.data?.message ?? 'Delete failed', 'error')
  }
}

function openCreate() {
  editingId.value = null
  error.value = ''
  form.name = ''
  form.email = ''
  form.password = ''
  form.is_active = true
  form.roles = []
  modal.value = true
}

function openEdit(u: UserRow) {
  editingId.value = u.id
  error.value = ''
  form.name = u.name
  form.email = u.email
  form.password = ''
  form.is_active = u.is_active
  form.roles = (u.roles ?? []).map((r) => r.name)
  modal.value = true
}

async function save() {
  busy.value = true
  error.value = ''
  try {
    if (editingId.value) {
      const payload: Record<string, unknown> = {
        name: form.name,
        is_active: form.is_active,
        roles: form.roles,
      }
      if (form.password) payload.password = form.password
      await api.put(`/users/${editingId.value}`, payload)
    } else {
      await api.post('/users', { ...form })
    }
    toast.push('User saved', 'success')
    modal.value = false
    await load()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message ?? 'Save failed'
    toast.push('Save failed', 'error')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.field-hint {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.form-check {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  font-size: 0.9rem;
}
.role-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.role-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.7rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: 0.82rem;
  cursor: pointer;
  user-select: none;
}
.role-chip--on {
  border-color: var(--brand);
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-weight: 600;
}
.role-chip input {
  margin: 0;
}
</style>
