<template>
  <div class="page">
    <PageHeader title="Record payment" subtitle="Record payment (applies immediately)">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/payments">Back</RouterLink>
      </template>
    </PageHeader>

    <form class="card" style="max-width: 520px" @submit.prevent="save">
      <p class="form-hint">Payment is approved and allocated to invoices as soon as you save.</p>
      <div class="form-field">
        <label>Client ID</label>
        <input v-model.number="form.client_id" type="number" min="1" required />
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
      <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Record payment' }}</button>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePaymentsStore } from '@/stores/payments'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'

const store = usePaymentsStore()
const toast = useToastStore()
const router = useRouter()
const saving = ref(false)

const form = reactive({
  client_id: 1,
  amount: 0,
  reference: '',
  transaction_id: '',
  payment_method: 'bank',
})

async function save() {
  saving.value = true
  try {
    await store.create(form)
    toast.push('Payment recorded and applied', 'success')
    router.push('/payments')
  } catch {
    toast.push('Save failed', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.form-hint {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}
</style>
