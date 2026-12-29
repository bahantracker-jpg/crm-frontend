<template>
  <Teleport to="body">
    <div class="modal-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
      <form class="modal-panel modal-panel--wide" role="dialog" aria-modal="true" aria-labelledby="fix-title" @submit.prevent="save">
        <h2 id="fix-title">Make {{ invoice.invoice_number ?? 'invoice' }} unpaid</h2>

        <ul class="pays">
          <li v-for="p in invoice.payments ?? []" :key="p.payment_id">
            Payment #{{ p.payment_id }}<template v-if="p.paid_on">, {{ p.paid_on }}</template><template v-if="p.reference">, ref {{ p.reference }}</template>:
            <MoneyText :value="p.applied" /> applied here
          </li>
        </ul>

        <fieldset class="choices">
          <legend>What went wrong?</legend>
          <label class="choice">
            <input v-model="mode" type="radio" value="void_payment" />
            <span>
              <strong>No money was received</strong>
              <small>The payment was entered by mistake. It is voided and its reward points are removed.</small>
            </span>
          </label>
          <label class="choice">
            <input v-model="mode" type="radio" value="keep_credit" />
            <span>
              <strong>Money is real, but wrong invoice</strong>
              <small>The payment stays. Move it to the right invoice or keep it as client credit.</small>
            </span>
          </label>
        </fieldset>

        <p v-if="mode === 'void_payment' && otherInvoices.length" class="alert alert-error">
          The same payment also covers {{ otherInvoices.join(', ') }}. Voiding it makes those unpaid too.
        </p>

        <div v-if="mode === 'keep_credit'" class="form-field">
          <label for="fix-move">Move the money to</label>
          <select id="fix-move" v-model.number="moveTo">
            <option :value="0">Client credit</option>
            <option v-for="i in openInvoices" :key="i.id" :value="i.id">{{ i.invoice_number }} (due ৳{{ Number(i.amount_due).toLocaleString('en-US') }})</option>
          </select>
        </div>

        <div class="form-field">
          <label for="fix-reason">Reason</label>
          <input id="fix-reason" v-model.trim="reason" maxlength="255" required />
        </div>

        <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" @click="emit('close')">Cancel</button>
          <button type="submit" class="btn btn-danger" :disabled="busy || !mode || !reason">{{ busy ? 'Saving…' : 'Make unpaid' }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import api, { errorMessage, unwrapData } from '@/api/client'
import MoneyText from '@/components/MoneyText.vue'
import type { Invoice } from '@/types/invoice'

const props = defineProps<{ invoice: Invoice }>()
const emit = defineEmits<{ close: []; done: [] }>()

const mode = ref<'' | 'void_payment' | 'keep_credit'>('')
const moveTo = ref(0)
const reason = ref('')
const busy = ref(false)
const error = ref('')
const openInvoices = ref<Invoice[]>([])

const otherInvoices = computed(() => [...new Set((props.invoice.payments ?? []).flatMap((p) => p.other_invoices))])

onMounted(async () => {
  try {
    const list = await unwrapData<Invoice[]>(api.get('/invoices', { params: { client_id: props.invoice.client_id, per_page: 100 } }))
    openInvoices.value = list.filter(
      (i) => i.id !== props.invoice.id && ['sent', 'partial'].includes(i.status) && Number(i.amount_due) > 0,
    )
  } catch {
    error.value = 'Could not load the other invoices. You can still keep the money as credit.'
  }
})

async function save() {
  busy.value = true
  error.value = ''
  try {
    await api.post(`/invoices/${props.invoice.id}/mark-unpaid`, {
      mode: mode.value,
      reason: reason.value,
      ...(mode.value === 'keep_credit' && moveTo.value ? { move_to_invoice_id: moveTo.value } : {}),
    })
    emit('done')
  } catch (e) {
    error.value = errorMessage(e, 'Could not correct the payment.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.pays { margin: 0.5rem 0 1rem; padding-left: 1.1rem; font-size: 0.9rem; line-height: 1.6; }
.choices { border: 0; margin: 0 0 1rem; padding: 0; display: grid; gap: 0.5rem; }
.choices legend { font-weight: 600; margin-bottom: 0.5rem; }
.choice { display: flex; gap: 0.7rem; align-items: flex-start; padding: 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius-sm); cursor: pointer; }
.choice:has(input:checked) { border-color: var(--ink); }
.choice input { margin-top: 0.2rem; }
.choice small { display: block; margin-top: 0.15rem; color: var(--color-text-muted); }
</style>
