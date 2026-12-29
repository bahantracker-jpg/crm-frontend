<template>
  <div class="page">
    <PageHeader v-if="!embedded" title="Record payment" subtitle="Record payment (applies immediately)">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/payments">Back</RouterLink>
      </template>
    </PageHeader>

    <form class="card" :style="embedded ? '' : 'max-width: 520px'" @submit.prevent="save">
      <p class="form-hint">Payment is approved and allocated to invoices as soon as you save.</p>
      <div class="form-field">
        <label for="pay-client">Client</label>
        <p v-if="lockedClientId" class="pay-client">{{ clientName }}</p>
        <select v-else id="pay-client" v-model.number="form.client_id" required>
          <option :value="0" disabled>Select a client…</option>
          <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
        </select>
      </div>
      <div class="form-field">
        <label for="pay-invoice">Invoice <span class="opt">(optional)</span></label>
        <select id="pay-invoice" v-model.number="form.invoice_id" :disabled="!form.client_id" @change="onInvoicePicked">
          <option :value="0">Auto: oldest due first</option>
          <option v-for="i in openInvoices" :key="i.id" :value="i.id">
            {{ i.invoice_number }} · due ৳{{ fmt(i.amount_due) }}
          </option>
        </select>
        <small class="form-hint">
          {{ form.invoice_id ? 'Only this invoice is paid. Any extra stays as client credit.' : 'Payment goes to the oldest unpaid invoice first, then the next.' }}
        </small>
      </div>
      <div class="form-field">
        <label>Amount</label>
        <input v-model.number="form.amount" type="number" step="0.01" min="0.01" required />
      </div>
      <div class="form-field">
        <label>Reference</label>
        <input v-model="form.reference" />
      </div>
      <div class="form-field">
        <label>Transaction ID</label>
        <input v-model="form.transaction_id" />
      </div>
      <div class="form-field">
        <label>Payment method</label>
        <select v-model="form.payment_method">
          <option value="bank">Bank transfer</option>
          <option value="cash">Cash</option>
          <option value="bkash">bKash</option>
          <option value="mobile">Mobile wallet</option>
        </select>
      </div>
      <div class="pay-actions">
        <button v-if="embedded" type="button" class="btn btn-secondary" @click="emit('cancel')">Cancel</button>
        <button type="submit" class="btn btn-primary" :disabled="saving || !form.client_id">{{ saving ? 'Saving…' : 'Record payment' }}</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useClientOptions } from '@/composables/useClientOptions'
import { usePaymentsStore } from '@/stores/payments'
import { useToastStore } from '@/stores/toast'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'

const props = defineProps<{
  clientId?: number
  clientName?: string
  /** Rendered inside a side panel on the client dashboard. */
  embedded?: boolean
}>()
const emit = defineEmits<{ saved: []; cancel: [] }>()

const store = usePaymentsStore()
const toast = useToastStore()
const router = useRouter()
const route = useRoute()
const clientOptions = useClientOptions()
const saving = ref(false)

const lockedClientId = computed(() => props.clientId || Number(route.query.client_id) || 0)
const clientName = computed(() => props.clientName || (clientOptions.value.find((c) => Number(c.value) === form.client_id)?.label ?? ''))

const form = reactive({
  client_id: props.clientId ?? (Number(route.query.client_id) || 0),
  invoice_id: 0,
  amount: 0,
  reference: '',
  transaction_id: '',
  payment_method: 'bank',
})

interface OpenInvoice { id: number; invoice_number: string; amount_due: number; status: string }
const openInvoices = ref<OpenInvoice[]>([])
const fmt = (n: number) => Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })

async function loadInvoices() {
  form.invoice_id = 0
  openInvoices.value = []
  if (!form.client_id) return
  const data = await unwrapData<{ data?: OpenInvoice[] } | OpenInvoice[]>(
    api.get('/invoices', { params: { client_id: form.client_id, per_page: 100 } }),
  )
  const list = Array.isArray(data) ? data : (data.data ?? [])
  openInvoices.value = list
    .filter((i) => ['sent', 'partial'].includes(i.status) && Number(i.amount_due) > 0)
    .sort((a, b) => a.id - b.id)
}
watch(() => form.client_id, () => void loadInvoices(), { immediate: true })

function onInvoicePicked() {
  const inv = openInvoices.value.find((i) => i.id === form.invoice_id)
  if (inv) form.amount = Number(inv.amount_due)
}

async function save() {
  saving.value = true
  try {
    const { invoice_id, ...rest } = form
    await store.create({ ...rest, ...(invoice_id ? { invoice_ids: [invoice_id] } : {}) })
    toast.push('Payment recorded and applied', 'success')
    if (props.embedded) emit('saved')
    else router.push(route.query.client_id ? `/clients/${route.query.client_id}` : '/payments')
  } catch {
    toast.push('Save failed', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.opt { color: var(--color-text-muted); font-weight: 400; }
.form-hint {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}
</style>
