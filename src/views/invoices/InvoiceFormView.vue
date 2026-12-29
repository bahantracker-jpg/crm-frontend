<template>
  <div class="page">
    <PageHeader :title="isEdit ? 'Edit invoice' : 'New invoice'" subtitle="Sell devices (one-time) and bill subscriptions (monthly) on the same invoice">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/invoices">Back</RouterLink>
      </template>
    </PageHeader>

    <form class="card" @submit.prevent="save">
      <div class="form-grid">
        <div class="form-field">
          <label>Client</label>
          <select v-model.number="header.client_id" required :disabled="isEdit">
            <option :value="0" disabled>Select a client…</option>
            <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
          </select>
        </div>
        <div class="form-field">
          <label>Issue date</label>
          <input v-model="header.issue_date" type="date" required />
        </div>
        <div class="form-field">
          <label>Due date</label>
          <input v-model="header.due_date" type="date" />
        </div>
      </div>

      <h3 class="sec-title">Invoice lines</h3>
      <p class="sec-hint">
        <strong>One-time</strong> lines (device, installation) are charged once — no months.
        <strong>Monthly</strong> lines (subscription) are charged per month × months.
      </p>
      <div class="table-wrap invoice-lines-table">
        <table class="data-table">
          <thead>
            <tr>
              <th style="min-width: 160px">Product</th>
              <th style="min-width: 200px">Description</th>
              <th>Billing</th>
              <th style="width: 70px">Qty</th>
              <th>Price</th>
              <th style="width: 90px">Months</th>
              <th>Disc.</th>
              <th style="width: 70px">VAT %</th>
              <th class="align-right">Line total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, idx) in lines" :key="idx">
              <td>
                <select :value="line.product_id ?? ''" @change="pickProduct(line, ($event.target as HTMLSelectElement).value)">
                  <option value="">Custom…</option>
                  <option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
              </td>
              <td><input v-model="line.description" required /></td>
              <td>
                <select v-model="line.billing" @change="onBillingChange(line)">
                  <option value="once">One-time</option>
                  <option value="monthly">Monthly</option>
                </select>
              </td>
              <td><input v-model.number="line.quantity" type="number" min="0" step="0.01" /></td>
              <td><input v-model.number="line.unit_price" type="number" min="0" step="0.01" /></td>
              <td>
                <input v-if="line.billing === 'monthly'" v-model.number="line.months" type="number" min="1" />
                <span v-else class="muted" title="One-time charge — no months">—</span>
              </td>
              <td><input v-model.number="line.row_discount" type="number" min="0" step="0.01" /></td>
              <td><input v-model.number="line.vat_rate" type="number" min="0" step="0.01" /></td>
              <td class="align-right"><MoneyText :value="computedLines[idx]?.line_total" /></td>
              <td><button type="button" class="btn btn-secondary btn-sm" aria-label="Remove line" @click="removeLine(idx)">×</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="add-row">
        <button type="button" class="btn btn-secondary btn-sm" @click="addLine('once', 'GPS Tracking Device')">+ Device (one-time)</button>
        <button type="button" class="btn btn-secondary btn-sm" @click="addLine('monthly', 'Monthly subscription')">+ Subscription (monthly)</button>
        <button type="button" class="btn btn-secondary btn-sm" @click="addLine('once', '')">+ Other line</button>
      </div>

      <section class="card device-pick">
        <h3 class="sec-title" style="margin-top: 0">Devices on this invoice</h3>
        <p class="sec-hint">
          Tag which device (or bundle = device + SIM) this invoice is for.
          <strong>Sold</strong> = one-time hardware sale, the device becomes the client's when paid (no months).
          <strong>Service</strong> = the device gets the subscription months when paid.
        </p>

        <ul v-if="tagged.length" class="tag-list">
          <li v-for="t in tagged" :key="t.device.id" class="tag-row">
            <div class="tag-row__main">
              <span class="mono">{{ t.device.imei }}</span>
              <span class="muted"> · {{ t.device.model ?? 'Device' }}</span>
              <span v-if="t.device.sim_card" class="chip chip--bundle">Bundle · SIM {{ t.device.sim_card.msisdn }}</span>
              <span v-else class="chip">Device only · no SIM</span>
            </div>
            <select v-model="t.purpose" class="tag-row__purpose">
              <option value="sale">Sold (one-time)</option>
              <option value="service">Service (months)</option>
            </select>
            <label v-if="t.purpose === 'service'" class="tag-row__months">
              <input v-model.number="t.months" type="number" min="1" /> months
            </label>
            <button type="button" class="btn btn-secondary btn-sm" aria-label="Untag device" @click="untag(t.device.id)">×</button>
          </li>
        </ul>
        <p v-else class="muted">No device tagged. Optional — only needed when this invoice sells a device or renews one.</p>

        <div class="picker">
          <input v-model="deviceSearch" type="search" placeholder="Search IMEI, model, SIM number…" :disabled="!header.client_id" />
          <p v-if="!header.client_id" class="muted">Select a client first.</p>
          <p v-else-if="pickerLoading" class="muted">Searching…</p>
          <template v-else>
            <div v-if="stockOptions.length" class="picker__group">
              <p class="picker__title">In stock — can be sold</p>
              <button v-for="d in stockOptions" :key="d.id" type="button" class="picker__opt" @click="tag(d, 'sale')">
                <span class="mono">{{ d.imei }}</span> · {{ d.model ?? 'Device' }}
                <span v-if="d.sim_card" class="chip chip--bundle">Bundle · {{ d.sim_card.msisdn }}</span>
                <span v-else class="chip">No SIM</span>
              </button>
            </div>
            <div v-if="clientOptionsDevices.length" class="picker__group">
              <p class="picker__title">Client's devices — renew service</p>
              <button v-for="d in clientOptionsDevices" :key="d.id" type="button" class="picker__opt" @click="tag(d, 'service')">
                <span class="mono">{{ d.imei }}</span> · {{ d.model ?? 'Device' }}
                <span v-if="d.sim_card" class="chip chip--bundle">Bundle · {{ d.sim_card.msisdn }}</span>
                <span v-else class="chip">No SIM</span>
              </button>
            </div>
            <p v-if="!stockOptions.length && !clientOptionsDevices.length" class="muted">No matching devices.</p>
          </template>
        </div>
      </section>

      <div class="form-grid" style="margin-top: 1.5rem">
        <div class="form-field">
          <label>Header discount (fixed)</label>
          <input v-model.number="calcHeader.header_discount" type="number" min="0" step="0.01" />
        </div>
        <div class="form-field">
          <label>Fee type</label>
          <select v-model="calcHeader.fee_type">
            <option value="none">None</option>
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed</option>
          </select>
        </div>
        <div class="form-field">
          <label>Fee amount</label>
          <input v-model.number="calcHeader.fee_amount" type="number" min="0" step="0.01" />
        </div>
      </div>

      <div class="invoice-totals">
        <dl>
          <dt>Subtotal (incl. VAT lines)</dt>
          <dd><MoneyText :value="totals.subtotal" /></dd>
          <dt>After header discount</dt>
          <dd><MoneyText :value="totals.afterDiscount" /></dd>
          <dt>Fee</dt>
          <dd><MoneyText :value="totals.feeTotal" /></dd>
          <dt class="total-row">Invoice total</dt>
          <dd class="total-row"><MoneyText :value="totals.invoiceTotal" /></dd>
        </dl>
      </div>

      <div class="confirm-actions" style="margin-top: 1.5rem">
        <button type="submit" class="btn btn-primary" :disabled="saving || !header.client_id || !lines.length">{{ saving ? 'Saving…' : 'Save invoice' }}</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { useInvoicesStore } from '@/stores/invoices'
import { useToastStore } from '@/stores/toast'
import { useClientOptions } from '@/composables/useClientOptions'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useInvoiceCalculator } from '@/composables/useInvoiceCalculator'
import type { FeeType, InvoiceLineInput } from '@/types/invoice'
import type { Paginated } from '@/types/api'

type Billing = 'once' | 'monthly'
type FormLine = InvoiceLineInput & { billing: Billing }
type DeviceLite = {
  id: number
  imei: string
  model?: string | null
  status?: string
  ownership?: string
  client_id?: number | null
  sim_card?: { id: number; msisdn: string } | null
}
type Tagged = { device: DeviceLite; purpose: 'sale' | 'service'; months: number }
type ProductLite = { id: number; name: string; unit_price: number; vat_rate: number; is_recurring?: boolean }

const route = useRoute()
const router = useRouter()
const store = useInvoicesStore()
const toast = useToastStore()
const clientOptions = useClientOptions()

const isEdit = computed(() => !!route.params.id)
const saving = ref(false)

const header = reactive({
  client_id: Number(route.query.client_id) || 0,
  issue_date: new Date().toISOString().slice(0, 10),
  due_date: '',
})

function newLine(billing: Billing, description = ''): FormLine {
  return { description, quantity: 1, unit_price: 0, months: 1, row_discount: 0, vat_rate: 0, billing, product_id: null }
}

const lines = ref<FormLine[]>([newLine('monthly', 'Monthly subscription')])

const calcHeader = reactive({
  header_discount: 0,
  fee_type: 'none' as FeeType,
  fee_amount: 0,
})

/** One-time lines never multiply by months, whatever the months field holds. */
const effectiveLines = computed<InvoiceLineInput[]>(() =>
  lines.value.map((l) => ({ ...l, months: l.billing === 'monthly' ? Math.max(Number(l.months) || 1, 1) : 1 })),
)
const { computedLines, totals } = useInvoiceCalculator(effectiveLines, calcHeader)

function addLine(billing: Billing, description: string) {
  const line = newLine(billing, description)
  if (billing === 'monthly') line.months = 1
  lines.value.push(line)
}
function removeLine(idx: number) {
  lines.value.splice(idx, 1)
}
function onBillingChange(line: FormLine) {
  if (line.billing === 'once') line.months = 1
}

// ── products ──
const products = ref<ProductLite[]>([])
async function loadProducts() {
  try {
    const data = await unwrapData<ProductLite[] | Paginated<ProductLite>>(api.get('/products', { params: { is_active: 1, per_page: 100 } }))
    products.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    products.value = [] // no products access — custom lines still work
  }
}
function pickProduct(line: FormLine, value: string) {
  const p = products.value.find((x) => String(x.id) === value)
  if (!p) {
    line.product_id = null
    return
  }
  line.product_id = p.id
  line.description = p.name
  line.unit_price = Number(p.unit_price)
  line.vat_rate = Number(p.vat_rate)
  line.billing = p.is_recurring ? 'monthly' : 'once'
  onBillingChange(line)
}

// ── tagged devices / bundles ──
const tagged = ref<Tagged[]>([])
const deviceSearch = ref('')
const pickerLoading = ref(false)
const stockDevices = ref<DeviceLite[]>([])
const clientDevices = ref<DeviceLite[]>([])
let searchTimer: ReturnType<typeof setTimeout> | undefined
let searchSeq = 0

const taggedIds = computed(() => new Set(tagged.value.map((t) => t.device.id)))
const stockOptions = computed(() => stockDevices.value.filter((d) => !taggedIds.value.has(d.id)))
const clientOptionsDevices = computed(() => clientDevices.value.filter((d) => !taggedIds.value.has(d.id)))

function monthsDefault(): number {
  const m = lines.value.filter((l) => l.billing === 'monthly').map((l) => Number(l.months) || 1)
  return m.length ? Math.max(...m) : 1
}
function tag(d: DeviceLite, purpose: 'sale' | 'service') {
  tagged.value.push({ device: d, purpose, months: monthsDefault() })
}
function untag(id: number) {
  tagged.value = tagged.value.filter((t) => t.device.id !== id)
}

function list(data: DeviceLite[] | Paginated<DeviceLite>): DeviceLite[] {
  return Array.isArray(data) ? data : (data.data ?? [])
}
async function loadPicker() {
  const mine = ++searchSeq
  if (!header.client_id) {
    stockDevices.value = []
    clientDevices.value = []
    return
  }
  pickerLoading.value = true
  const search = deviceSearch.value.trim()
  const base = { per_page: 50, ...(search ? { search } : {}) }
  try {
    const [stock, mineDevices] = await Promise.all([
      unwrapData<DeviceLite[] | Paginated<DeviceLite>>(api.get('/devices', { params: { ...base, status: 'in_stock', ownership: 'company' } })),
      unwrapData<DeviceLite[] | Paginated<DeviceLite>>(api.get('/devices', { params: { ...base, client_id: header.client_id } })),
    ])
    if (mine !== searchSeq) return
    stockDevices.value = list(stock)
    clientDevices.value = list(mineDevices).filter((d) => d.status !== 'in_stock')
  } catch {
    if (mine === searchSeq) {
      stockDevices.value = []
      clientDevices.value = []
    }
  } finally {
    if (mine === searchSeq) pickerLoading.value = false
  }
}

watch(() => header.client_id, () => {
  if (!isEdit.value) tagged.value = []
  void loadPicker()
})
watch(deviceSearch, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(loadPicker, 300)
})

async function save() {
  saving.value = true
  const payload = {
    ...header,
    ...calcHeader,
    issue: true,
    items: effectiveLines.value.map((l) => ({
      product_id: l.product_id ?? null,
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      months: l.months,
      row_discount: l.row_discount,
      vat_rate: l.vat_rate,
    })),
    devices: tagged.value.map((t) => ({
      device_id: t.device.id,
      purpose: t.purpose,
      service_months: t.purpose === 'service' ? Math.max(Number(t.months) || 1, 1) : 1,
    })),
  }
  try {
    if (isEdit.value) await store.update(Number(route.params.id), payload)
    else await store.create(payload)
    toast.push('Invoice saved', 'success')
    router.push('/invoices')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : undefined
    toast.push(first ?? err.response?.data?.message ?? 'Save failed', 'error')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  void loadProducts()
  if (!isEdit.value) {
    void loadPicker()
    return
  }
  await store.fetchOne(Number(route.params.id))
  const inv = store.current
  if (!inv) return
  header.client_id = inv.client_id
  header.issue_date = inv.issue_date
  header.due_date = inv.due_date ?? ''
  calcHeader.header_discount = inv.header_discount
  calcHeader.fee_type = inv.fee_type
  calcHeader.fee_amount = inv.fee_amount
  const invLines = inv.lines ?? (inv as { items?: typeof inv.lines }).items
  if (invLines?.length) {
    lines.value = invLines.map((l) => ({
      product_id: l.product_id ?? null,
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      months: l.months ?? 1,
      row_discount: l.row_discount,
      vat_rate: l.vat_rate,
      billing: (l.months ?? 1) > 1 ? 'monthly' : 'once',
    }))
  }
  const invDevices = (inv as unknown as { devices?: (DeviceLite & { invoice_purpose?: string; invoice_service_months?: number })[] }).devices ?? []
  tagged.value = invDevices.map((d) => ({
    device: d,
    purpose: d.invoice_purpose === 'sale' ? 'sale' : 'service',
    months: d.invoice_service_months ?? 1,
  }))
  await loadPicker()
})
</script>

<style scoped>
.sec-title {
  margin: 1.4rem 0 0.35rem;
  font-size: 1rem;
}
.sec-hint {
  margin: 0 0 0.75rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.device-pick {
  margin-top: 1.5rem;
}
.tag-list {
  list-style: none;
  margin: 0 0 0.9rem;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.tag-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.5rem 0.7rem;
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius-sm);
}
.tag-row__main {
  flex: 1 1 260px;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
}
.tag-row__months input {
  width: 64px;
}
.chip {
  font-size: 0.72rem;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: var(--color-surface-alt, #eee);
  color: var(--color-text-muted);
}
.chip--bundle {
  background: #e6f4ea;
  color: #1b6b32;
}
.picker input[type='search'] {
  width: 100%;
  max-width: 420px;
  margin-bottom: 0.6rem;
}
.picker__group {
  margin-bottom: 0.6rem;
}
.picker__title {
  margin: 0.2rem 0;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.picker__opt {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  flex-wrap: wrap;
  width: 100%;
  text-align: left;
  padding: 0.4rem 0.6rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.picker__opt:hover {
  background: var(--color-surface-alt, #f4f4f5);
  border-color: var(--color-border-soft);
}
</style>
