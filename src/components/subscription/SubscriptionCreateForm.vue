<template>
  <form class="scf" @submit.prevent="create">
    <p class="help">Bills quantity × unit price × months in the cycle, plus product VAT, every cycle.</p>

    <div class="form-field">
      <label>Client</label>
      <p v-if="clientId" class="scf__client">{{ clientName }}</p>
      <select v-else v-model="form.client_id" required>
        <option value="" disabled>Select a client…</option>
        <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
      </select>
      <small v-if="clientMode" class="help">Billing mode: <strong>{{ clientMode }}</strong></small>
    </div>

    <div class="form-grid">
      <div class="form-field">
        <label>Product</label>
        <select v-model="form.product_id" required>
          <option value="" disabled>Select a product…</option>
          <optgroup v-if="recurringProducts.length" label="Recurring">
            <option v-for="p in recurringProducts" :key="p.id" :value="p.id">{{ p.name }}</option>
          </optgroup>
          <optgroup :label="recurringProducts.length ? 'Other products' : 'Products'">
            <option v-for="p in otherProducts" :key="p.id" :value="p.id">{{ p.name }}</option>
          </optgroup>
        </select>
      </div>
      <div class="form-field">
        <label>Device IMEI <span class="req">*</span></label>
        <DevicePicker v-model="form.device_id" :client-id="form.client_id" :disabled="!form.client_id" @select="onDevicePicked" />
        <small class="help">Search and select the tracker this subscription is for. It must be assigned to the client.</small>
      </div>
    </div>

    <div class="form-field">
      <label>Phone number (optional)</label>
      <input v-model="form.phone_number" type="tel" maxlength="32" placeholder="SIM / contact number, e.g. 01711000000" @input="phoneTouched = true" />
    </div>

    <div class="form-grid">
      <div class="form-field">
        <label>Quantity</label>
        <input v-model.number="form.quantity" type="number" min="0.01" step="0.01" required />
      </div>
      <div class="form-field">
        <label>Unit price override (per month)</label>
        <input
          v-model="form.unit_price"
          type="number"
          min="0"
          step="0.01"
          :placeholder="selectedProduct ? `Product price ${formatMoney(Number(selectedProduct.unit_price))}` : 'Product price'"
        />
        <small class="help">Leave empty to use the product price.</small>
      </div>
    </div>

    <div class="form-grid">
      <div class="form-field">
        <label>Billing cycle</label>
        <select v-model.number="form.interval_months" required>
          <option v-for="i in BILLING_INTERVALS" :key="i.value" :value="Number(i.value)">{{ i.label }}</option>
        </select>
      </div>
      <div class="form-field">
        <label>Bill timing</label>
        <select v-model="form.bill_timing">
          <option value="">Client default (prepaid → advance, postpaid → arrears)</option>
          <option v-for="t in BILL_TIMINGS" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <small class="help">Advance bills on the first day of the period; arrears the day after it ends.</small>
      </div>
    </div>

    <div class="form-field">
      <label class="check">
        <input v-model="form.auto_bill" type="checkbox" />
        Auto-settle from the client's credit balance
      </label>
      <small class="help">Prepaid clients always auto-settle; for postpaid clients this is opt-in.</small>
    </div>

    <div class="form-grid">
      <div class="form-field">
        <label>Start date</label>
        <input v-model="form.start_date" type="date" />
        <small class="help">Defaults to today.</small>
      </div>
      <div class="form-field">
        <label>End date (optional)</label>
        <input v-model="form.ends_on" type="date" :min="form.start_date || undefined" />
        <small class="help">Billing stops automatically after this date.</small>
      </div>
    </div>

    <div class="form-field">
      <label>Notes</label>
      <textarea v-model="form.notes" rows="2" maxlength="1000" />
    </div>

    <div class="preview">
      <span>Projected amount per invoice</span>
      <strong><MoneyText :value="preview" /></strong>
      <small v-if="selectedProduct" class="help">
        {{ Number(form.quantity) || 0 }} × {{ formatMoney(effectivePrice) }} × {{ form.interval_months }} mo
        + {{ Number(selectedProduct.vat_rate) || 0 }}% VAT
      </small>
    </div>

    <p v-if="error" class="alert alert-error">{{ error }}</p>
    <div class="confirm-actions">
      <button type="button" class="btn btn-secondary" @click="emit('cancel')">Cancel</button>
      <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Creating…' : 'Create subscription' }}</button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import api, { unwrapData } from '@/api/client'
import { useClientOptions } from '@/composables/useClientOptions'
import { formatMoney } from '@/composables/useMoney'
import { useToastStore } from '@/stores/toast'
import MoneyText from '@/components/MoneyText.vue'
import DevicePicker, { type PickerDevice } from '@/components/DevicePicker.vue'
import { BILLING_INTERVALS, BILL_TIMINGS } from '@/constants/options'
import type { Product } from '@/types/product'
import type { Subscription, SubscriptionCreateInput } from '@/types/subscription'

type Body<T> = { data: T[] | { data?: T[] } }
const rowsOf = <T,>(b: Body<T>): T[] => (Array.isArray(b.data) ? b.data : (b.data.data ?? []))

const props = defineProps<{ clientId?: number; clientName?: string }>()
const emit = defineEmits<{ created: [subscription: Subscription]; cancel: [] }>()

const toast = useToastStore()
const clientOptions = useClientOptions()
const today = new Date().toISOString().slice(0, 10)

const products = ref<Product[]>([])
const recurringIds = ref<Set<number>>(new Set())
const recurringProducts = computed(() => products.value.filter((p) => recurringIds.value.has(p.id)))
const otherProducts = computed(() => products.value.filter((p) => !recurringIds.value.has(p.id)))

const saving = ref(false)
const error = ref('')
const clientMode = ref('')
const phoneTouched = ref(false)

const form = reactive({
  client_id: (props.clientId ?? '') as number | '',
  product_id: '' as number | '',
  device_id: '' as number | '',
  phone_number: '',
  quantity: 1 as number,
  unit_price: '' as string | number,
  interval_months: 1,
  bill_timing: '' as '' | 'advance' | 'arrears',
  auto_bill: true,
  start_date: today,
  ends_on: '',
  notes: '',
})

const selectedProduct = computed(() => products.value.find((p) => p.id === form.product_id) ?? null)
const effectivePrice = computed(() =>
  form.unit_price !== '' && form.unit_price !== null ? Number(form.unit_price) || 0 : Number(selectedProduct.value?.unit_price ?? 0),
)
const preview = computed(() => {
  const net = (Number(form.quantity) || 0) * effectivePrice.value * Math.max(1, Number(form.interval_months) || 1)
  const vat = Number(selectedProduct.value?.vat_rate ?? 0)
  return Math.round(net * (1 + vat / 100) * 100) / 100
})

onMounted(async () => {
  const [all, rec] = await Promise.allSettled([
    api.get<Body<Product>>('/products', { params: { is_active: 1, per_page: 100 } }),
    api.get<Body<Product>>('/products', { params: { is_active: 1, is_recurring: 1, per_page: 100 } }),
  ])
  if (all.status === 'fulfilled') products.value = rowsOf(all.value.data)
  if (rec.status === 'fulfilled') recurringIds.value = new Set(rowsOf(rec.value.data).map((p) => p.id))
})

watch(
  () => form.client_id,
  async (id, old) => {
    if (old !== undefined && id !== old) form.device_id = ''
    clientMode.value = ''
    if (!id) return
    try {
      const c = await unwrapData<{ billing_mode?: string | null }>(api.get(`/clients/${id}`))
      if (form.client_id !== id) return
      const mode = c.billing_mode ?? 'prepaid'
      clientMode.value = mode === 'postpaid' ? 'Postpaid — default timing: arrears' : 'Prepaid — default timing: advance, always auto-settles'
      form.auto_bill = mode !== 'postpaid'
    } catch {
      /* billing mode is informational only */
    }
  },
  { immediate: true },
)

/** Prefill the optional phone number from the device's SIM until the user types their own. */
function onDevicePicked(d: PickerDevice | null) {
  if (!phoneTouched.value) form.phone_number = d?.sim_card?.msisdn ?? ''
}

async function create() {
  if (form.client_id === '' || form.product_id === '') return
  if (form.device_id === '') {
    error.value = 'Select the device (IMEI) for this subscription.'
    return
  }
  saving.value = true
  error.value = ''
  const payload: SubscriptionCreateInput = {
    client_id: form.client_id,
    product_id: form.product_id,
    device_id: form.device_id,
    phone_number: form.phone_number.trim() || null,
    quantity: Number(form.quantity) || 1,
    unit_price: form.unit_price === '' || form.unit_price === null ? null : Number(form.unit_price),
    interval_months: Number(form.interval_months),
    auto_bill: form.auto_bill,
    start_date: form.start_date || null,
    ends_on: form.ends_on || null,
    notes: form.notes.trim() || null,
  }
  if (form.bill_timing) payload.bill_timing = form.bill_timing
  try {
    const s = await unwrapData<Subscription>(api.post('/subscriptions', payload))
    toast.push(`Subscription created — first invoice ${s.next_issue_date ?? ''}`, 'success')
    emit('created', s)
  } catch (e) {
    error.value = (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? 'Could not create the subscription'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.scf__client {
  margin: 0;
  padding: 0.5rem 0;
  font-weight: 600;
}
.req {
  color: var(--color-danger);
}
</style>
