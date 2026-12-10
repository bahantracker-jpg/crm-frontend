<template>
  <section class="card delivery-history">
    <div class="dh-head">
      <h3 class="dh-title">Sent to client</h3>
      <button type="button" class="btn btn-ghost btn-sm" :disabled="loading" @click="load">Refresh</button>
    </div>
    <p v-if="loading && !rows.length" class="muted">Loading…</p>
    <p v-else-if="!rows.length" class="muted">Not sent yet. Use “Send” to e-mail or SMS it to the client.</p>
    <table v-else class="data-table dh-table">
      <thead>
        <tr>
          <th>When</th>
          <th>Channel</th>
          <th>To</th>
          <th>Status</th>
          <th>By</th>
          <th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in rows" :key="d.id">
          <td>{{ (d.sent_at ?? d.created_at)?.replace('T', ' ').slice(0, 16) }}</td>
          <td>{{ d.channel === 'email' ? 'E-mail' : 'SMS' }}</td>
          <td class="mono">{{ d.recipient }}</td>
          <td>
            <StatusBadge :status="d.status" />
            <div v-if="d.error" class="dh-error" :title="d.error">{{ d.error }}</div>
          </td>
          <td>{{ d.sent_by ?? '—' }}</td>
          <td class="align-right">
            <button v-if="d.status === 'failed'" type="button" class="btn btn-ghost btn-sm" :disabled="busyId === d.id" @click="retry(d.id)">Retry</button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import api, { unwrapData } from '@/api/client'
import StatusBadge from '@/components/StatusBadge.vue'
import { useToastStore } from '@/stores/toast'

interface Delivery {
  id: number
  channel: 'email' | 'sms'
  recipient: string
  status: 'queued' | 'sent' | 'failed'
  error: string | null
  sent_by: string | null
  sent_at: string | null
  created_at: string | null
}

const props = defineProps<{ kind: 'invoice' | 'quotation'; id: number; refreshKey?: number }>()
const toast = useToastStore()
const rows = ref<Delivery[]>([])
const loading = ref(false)
const busyId = ref<number | null>(null)
let timer: ReturnType<typeof setTimeout> | null = null

async function load() {
  loading.value = true
  try {
    rows.value = await unwrapData<Delivery[]>(api.get(`/${props.kind === 'invoice' ? 'invoices' : 'quotations'}/${props.id}/deliveries`))
    // Messages go out on the queue — poll briefly while any are still queued.
    if (timer) clearTimeout(timer)
    if (rows.value.some((r) => r.status === 'queued')) timer = setTimeout(load, 4000)
  } catch {
    rows.value = []
  } finally {
    loading.value = false
  }
}

async function retry(id: number) {
  busyId.value = id
  try {
    await api.post(`/deliveries/${id}/retry`)
    toast.push('Queued again', 'success')
    await load()
  } catch (e) {
    toast.push((e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Retry failed', 'error')
  } finally {
    busyId.value = null
  }
}

watch(() => props.refreshKey, load)
onMounted(load)
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})
</script>

<style scoped>
.delivery-history {
  margin-bottom: 1.25rem;
}
.dh-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
.dh-title {
  margin: 0;
  font-size: 1rem;
}
.dh-table {
  width: 100%;
}
.dh-error {
  color: #e1251b;
  font-size: 0.75rem;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
