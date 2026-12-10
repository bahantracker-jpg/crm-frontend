<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" @click.self="close">
      <form class="modal-panel send-modal" @submit.prevent="submit">
        <h2>{{ title }}</h2>
        <p class="muted">{{ intro }}</p>

        <template v-if="!result">
          <div class="form-field">
            <label>Send by</label>
            <div class="channel-row">
              <label v-for="c in DELIVERY_CHANNELS" :key="c.value" class="channel-chip" :class="{ 'channel-chip--on': channels.includes(c.value) }">
                <input v-model="channels" type="checkbox" :value="c.value" />
                {{ c.label }}
              </label>
            </div>
          </div>

          <template v-if="single">
            <div v-if="channels.includes('email')" class="form-field">
              <label>E-mail to</label>
              <input v-model.trim="email" type="email" maxlength="255" :placeholder="defaultEmail || 'client@example.com'" />
              <small class="muted">Leave empty to use the client's e-mail{{ defaultEmail ? ` (${defaultEmail})` : '' }}.</small>
            </div>
            <div v-if="channels.includes('sms')" class="form-field">
              <label>SMS to</label>
              <input v-model.trim="phone" inputmode="tel" maxlength="20" :placeholder="defaultPhone || '01XXXXXXXXX'" />
              <small class="muted">Leave empty to use the client's mobile{{ defaultPhone ? ` (${defaultPhone})` : '' }}.</small>
            </div>
          </template>

          <div class="form-field">
            <label>Message (optional)</label>
            <textarea v-model="message" rows="3" maxlength="1000" :placeholder="messageHint" />
            <small class="muted">
              Leave empty for the standard text. SMS always ends with a secure link to the PDF (valid 30 days).
            </small>
          </div>

          <p v-if="isDraftWarning" class="send-warn">{{ isDraftWarning }}</p>
          <p v-if="error" class="form-error">{{ error }}</p>

          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="close">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy || !channels.length">
              {{ busy ? 'Queuing…' : single ? 'Send' : `Send to ${ids.length}` }}
            </button>
          </div>
        </template>

        <template v-else>
          <p class="send-ok">{{ result.queued }} message(s) queued for delivery.</p>
          <div v-if="result.skipped.length" class="send-skipped">
            <p><strong>{{ result.skipped.length }} skipped</strong></p>
            <ul>
              <li v-for="(s, i) in result.skipped" :key="i">
                <span v-if="s.number" class="mono">{{ s.number }}</span>
                <span v-if="s.channel && s.channel !== '*'"> · {{ s.channel }}</span>
                — {{ s.reason }}
              </li>
            </ul>
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-primary" @click="close">Done</button>
          </div>
        </template>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import api from '@/api/client'
import { DELIVERY_CHANNELS } from '@/constants/options'

interface Skipped {
  id?: number
  number?: string
  channel: string
  reason: string
}

const props = withDefaults(
  defineProps<{
    open: boolean
    kind: 'invoice' | 'quotation'
    ids: number[]
    /** For single sends: shown as placeholder / fallback hint. */
    defaultEmail?: string | null
    defaultPhone?: string | null
    label?: string
    status?: string | null
  }>(),
  { defaultEmail: null, defaultPhone: null, label: '', status: null },
)

const emit = defineEmits<{ close: []; sent: [] }>()

const channels = ref<string[]>(['email'])
const email = ref('')
const phone = ref('')
const message = ref('')
const busy = ref(false)
const error = ref('')
const result = ref<{ queued: number; skipped: Skipped[] } | null>(null)

const single = computed(() => props.ids.length === 1)
const noun = computed(() => (props.kind === 'invoice' ? 'invoice' : 'quotation'))
const title = computed(() => (single.value ? `Send ${noun.value}${props.label ? ` ${props.label}` : ''}` : `Send ${props.ids.length} ${noun.value}s`))
const intro = computed(() =>
  single.value
    ? `The client receives the ${noun.value} as a PDF by e-mail and/or an SMS with a link.`
    : `Each client receives their own ${noun.value}. Clients without an e-mail / mobile number are skipped and listed.`,
)
const messageHint = computed(() =>
  props.kind === 'invoice' ? 'e.g. Please pay by bKash 01XXXXXXXXX before the due date.' : 'e.g. Looking forward to working with you.',
)
const isDraftWarning = computed(() =>
  props.status === 'draft'
    ? props.kind === 'invoice'
      ? 'This invoice is a draft — sending it will issue it (it becomes payable and prepaid balance is applied).'
      : 'This quotation is a draft — sending it marks it as sent.'
    : '',
)

watch(
  () => props.open,
  (v) => {
    if (v) {
      channels.value = ['email']
      email.value = ''
      phone.value = ''
      message.value = ''
      error.value = ''
      result.value = null
    }
  },
)

function close() {
  emit('close')
}

async function submit() {
  busy.value = true
  error.value = ''
  const base = props.kind === 'invoice' ? '/invoices' : '/quotations'
  try {
    if (single.value) {
      const { data } = await api.post(`${base}/${props.ids[0]}/deliveries`, {
        channels: channels.value,
        email: email.value || null,
        phone: phone.value || null,
        message: message.value || null,
      })
      result.value = { queued: data.data.queued.length, skipped: data.data.skipped }
    } else {
      const { data } = await api.post(`${base}/deliveries/bulk`, {
        ids: props.ids,
        channels: channels.value,
        message: message.value || null,
      })
      result.value = { queued: data.data.queued, skipped: data.data.skipped }
    }
    emit('sent')
  } catch (e) {
    const res = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
    const first = res?.errors ? Object.values(res.errors).flat().find((m) => typeof m === 'string') : undefined
    error.value = res?.message ?? first ?? 'Sending failed'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.send-modal {
  max-width: 520px;
}
.channel-row {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.channel-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.75rem;
  border: 1px solid #ddd;
  border-radius: 999px;
  cursor: pointer;
  font-size: 0.875rem;
}
.channel-chip input {
  accent-color: #e1251b;
}
.channel-chip--on {
  border-color: #e1251b;
  background: rgba(225, 37, 27, 0.06);
}
.send-warn {
  background: #fff7e6;
  border: 1px solid #f5d48a;
  padding: 0.5rem 0.75rem;
  border-radius: 6px;
  font-size: 0.85rem;
}
.send-ok {
  font-weight: 600;
  color: #157f3b;
}
.send-skipped ul {
  margin: 0.25rem 0 0;
  padding-left: 1.1rem;
  font-size: 0.85rem;
  max-height: 200px;
  overflow: auto;
}
.form-error {
  color: #e1251b;
  font-size: 0.875rem;
}
</style>
