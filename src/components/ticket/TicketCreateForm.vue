<template>
  <form class="tcf" @submit.prevent="create">
    <div class="form-field">
      <label>Client</label>
      <p v-if="clientId" class="tcf__client">{{ clientName }}</p>
      <select v-else v-model="form.client_id" required>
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
      <textarea v-model="form.description" rows="4" />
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
      <button type="button" class="btn btn-secondary" @click="emit('cancel')">Cancel</button>
      <button type="submit" class="btn btn-primary" :disabled="saving || !form.client_id">{{ saving ? 'Opening…' : 'Open ticket' }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import { useClientOptions } from '@/composables/useClientOptions'
import { useToastStore } from '@/stores/toast'
import { TICKET_PRIORITIES } from '@/constants/options'
import type { Paginated } from '@/types/api'
import type { Ticket } from '@/types/ticket'

type Lite = { id: number; name: string }

const props = defineProps<{ clientId?: number; clientName?: string }>()
const emit = defineEmits<{ created: [ticket: Ticket]; cancel: [] }>()

const toast = useToastStore()
const clientOptions = useClientOptions()
const types = ref<Lite[]>([])
const users = ref<Lite[]>([])
const saving = ref(false)
const error = ref('')
const form = reactive({
  client_id: (props.clientId ?? '') as number | '',
  ticket_type_id: '' as number | '',
  priority: 'normal',
  subject: '',
  description: '',
  assigned_to: '' as number | '',
})

onMounted(async () => {
  const [t, u] = await Promise.allSettled([
    unwrapData<Lite[]>(api.get('/ticket-types')),
    unwrapData<Lite[] | Paginated<Lite>>(api.get('/users', { params: { per_page: 200 } })),
  ])
  if (t.status === 'fulfilled') types.value = t.value
  if (u.status === 'fulfilled') users.value = Array.isArray(u.value) ? u.value : (u.value.data ?? [])
})

async function create() {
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
    emit('created', t)
  } catch (e: unknown) {
    error.value = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not open the ticket'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.tcf__client {
  margin: 0;
  padding: 0.5rem 0;
  font-weight: 600;
}
</style>
