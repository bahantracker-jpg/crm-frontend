<template>
  <Teleport to="body">
    <div class="modal-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
      <form class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="void-title" @submit.prevent="save">
        <h2 id="void-title">Void {{ invoice.invoice_number ?? 'invoice' }}?</h2>
        <p class="note">
          The invoice is cancelled for good and any device sale or service it gave is taken back.
          <template v-if="paid > 0"> The <MoneyText :value="paid" /> already paid goes back to the client as credit.</template>
        </p>
        <div class="form-field">
          <label for="void-reason">Reason</label>
          <input id="void-reason" v-model.trim="reason" maxlength="255" required />
        </div>
        <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-secondary" @click="emit('close')">Keep invoice</button>
          <button type="submit" class="btn btn-danger" :disabled="busy || !reason">{{ busy ? 'Voiding…' : 'Void invoice' }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import api, { errorMessage } from '@/api/client'
import MoneyText from '@/components/MoneyText.vue'
import type { Invoice } from '@/types/invoice'

const props = defineProps<{ invoice: Invoice; paid: number }>()
const emit = defineEmits<{ close: []; done: [] }>()

const reason = ref('')
const busy = ref(false)
const error = ref('')

async function save() {
  busy.value = true
  error.value = ''
  try {
    await api.post(`/invoices/${props.invoice.id}/void`, { reason: reason.value })
    emit('done')
  } catch (e) {
    error.value = errorMessage(e, 'Could not void the invoice.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.note { margin: 0.5rem 0 1rem; color: var(--color-text-muted); line-height: 1.5; }
</style>
