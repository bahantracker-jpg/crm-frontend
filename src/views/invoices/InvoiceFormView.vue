<template>
  <div class="page">
    <PageHeader v-if="!embedded" :title="isEdit ? 'Edit invoice' : 'New invoice'" subtitle="Sell devices once, bill service monthly — each tied to its IMEI">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/invoices">Cancel</RouterLink>
      </template>
    </PageHeader>

    <form class="ib" @submit.prevent="save">
      <div class="ib__main">
        <section class="ib__head card">
          <div class="form-field ib__client">
            <label for="ib-client">Client</label>
            <p v-if="lockedClientId" class="ib__locked">{{ clientName }}</p>
            <select v-else id="ib-client" v-model.number="header.client_id" required :disabled="isEdit">
              <option :value="0" disabled>Select a client…</option>
              <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
            </select>
          </div>
          <div class="form-field">
            <label for="ib-issue">Issue date</label>
            <input id="ib-issue" v-model="header.issue_date" type="date" required />
          </div>
          <div class="form-field">
            <label for="ib-due">Due date</label>
            <input id="ib-due" v-model="header.due_date" type="date" />
          </div>
        </section>

        <InvoiceOmnibox
          :client-id="header.client_id"
          :products="products"
          :sold-ids="soldIds"
          :service-ids="serviceIds"
          :lookup="lookup"
          @sell="sellDevice"
          @sell-and-subscribe="sellAndSubscribe"
          @service="addService"
          @product="addProduct"
          @custom="addCustom"
        />

        <TransitionGroup v-if="lines.length" name="lines" tag="div" class="ib__lines">
          <InvoiceLineCard
            v-for="(line, idx) in lines"
            :key="line.key"
            :line="line"
            :index="idx"
            :total="computedLines[idx]?.line_total ?? 0"
            :lookup="lookup"
            :pool="soldDevices"
            @remove="removeLine(idx)"
          />
        </TransitionGroup>

        <div v-else class="ib__empty">
          <p class="ib__empty-title">{{ header.client_id ? 'Nothing on this invoice yet' : 'Start by choosing a client' }}</p>
          <p v-if="header.client_id">
            Search above for a device or bundle to sell, a client device to bill monthly, or a product. “Sell + subscription” adds the
            device and its first monthly service together.
          </p>
          <p v-else>Devices, bundles and subscriptions are matched to the client you pick.</p>
        </div>
      </div>

      <aside class="ib__side">
        <div class="card ib__sum">
          <h3>Summary</h3>
          <p class="ib__who">{{ clientName || 'No client selected' }}</p>

          <dl class="ib__rows">
            <dt>Subtotal</dt>
            <dd><MoneyText :value="totals.subtotal" /></dd>
            <dt>Discount</dt>
            <dd class="ib__in"><input v-model.number="calcHeader.header_discount" type="number" min="0" step="0.01" aria-label="Invoice discount" /></dd>
            <dt>
              <select v-model="calcHeader.fee_type" aria-label="Processing fee type">
                <option value="none">No fee</option>
                <option value="percentage">Fee %</option>
                <option value="fixed">Fee fixed</option>
              </select>
            </dt>
            <dd class="ib__in">
              <input v-if="calcHeader.fee_type !== 'none'" v-model.number="calcHeader.fee_amount" type="number" min="0" step="0.01" aria-label="Processing fee" />
              <MoneyText v-if="calcHeader.fee_type !== 'none'" :value="totals.feeTotal" class="ib__fee" />
            </dd>
          </dl>

          <div class="ib__total">
            <span>Total</span>
            <strong><MoneyText :value="totals.invoiceTotal" /></strong>
          </div>

          <ul v-if="showProblems && problems.length" class="ib__problems" role="alert">
            <li v-for="p in problems" :key="p">{{ p }}</li>
          </ul>

          <button type="submit" class="btn btn-primary ib__save" :disabled="saving">
            {{ saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create invoice' }}
          </button>
          <button v-if="embedded" type="button" class="btn btn-secondary ib__cancel" @click="emit('cancel')">Cancel</button>
        </div>
      </aside>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { useInvoicesStore } from '@/stores/invoices'
import { useToastStore } from '@/stores/toast'
import { useClientOptions } from '@/composables/useClientOptions'
import { useDeviceLookup } from '@/composables/useDeviceLookup'
import { useInvoiceCalculator } from '@/composables/useInvoiceCalculator'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import InvoiceOmnibox from '@/components/invoice/InvoiceOmnibox.vue'
import InvoiceLineCard from '@/components/invoice/InvoiceLineCard.vue'
import type { FeeType, InvoiceLineInput } from '@/types/invoice'
import type { Paginated } from '@/types/api'
import type { BuilderLine, LineKind, ProductLite, TagDevice } from '@/types/invoiceBuilder'

const props = defineProps<{
  /** Client is fixed (opened from the client dashboard). */
  clientId?: number
  clientName?: string
  /** Edit this invoice instead of the route's :id. */
  invoiceId?: number
  /** Rendered inside a side panel on the client dashboard. */
  embedded?: boolean
}>()
const emit = defineEmits<{ saved: []; cancel: [] }>()

const route = useRoute()
const router = useRouter()
const store = useInvoicesStore()
const toast = useToastStore()
const clientOptions = useClientOptions()

// Inside the client dashboard the route's :id is the *client*, so only an explicit invoiceId means edit.
const editId = computed(() => (props.embedded ? (props.invoiceId ?? null) : route.params.id ? Number(route.params.id) : null))
const isEdit = computed(() => !!editId.value)
/** A client chosen on the client dashboard stays fixed; the name is shown instead of a dropdown. */
const lockedClientId = computed(() => props.clientId || (isEdit.value ? header.client_id : 0) || Number(route.query.client_id) || 0)
const saving = ref(false)
const showProblems = ref(false)

const header = reactive({
  client_id: props.clientId ?? (Number(route.query.client_id) || 0),
  issue_date: new Date().toISOString().slice(0, 10),
  due_date: '',
})
const calcHeader = reactive({ header_discount: 0, fee_type: 'none' as FeeType, fee_amount: 0 })
const clientName = computed(() => props.clientName || (clientOptions.value.find((c) => Number(c.value) === header.client_id)?.label ?? ''))

const clientIdRef = computed(() => header.client_id)
const { lookup } = useDeviceLookup(clientIdRef)

// ── lines ──
let keySeq = 0
const lines = ref<BuilderLine[]>([])

function blank(kind: LineKind, over: Partial<BuilderLine> = {}): BuilderLine {
  return { key: ++keySeq, kind, product_id: null, description: '', quantity: 1, unit_price: 0, months: 1, row_discount: 0, vat_rate: 0, devices: [], ...over }
}

const effective = computed<InvoiceLineInput[]>(() =>
  lines.value.map((l) => ({
    description: l.description,
    quantity: Number(l.quantity) || 0,
    unit_price: Number(l.unit_price) || 0,
    months: l.kind === 'service' ? Math.max(Number(l.months) || 1, 1) : 1,
    row_discount: Number(l.row_discount) || 0,
    vat_rate: Number(l.vat_rate) || 0,
  })),
)
const { computedLines, totals } = useInvoiceCalculator(effective, calcHeader)

const soldIds = computed(() => new Set(lines.value.filter((l) => l.kind === 'device').flatMap((l) => l.devices.map((d) => d.id))))
const serviceIds = computed(() => new Set(lines.value.filter((l) => l.kind === 'service').flatMap((l) => l.devices.map((d) => d.id))))
const soldDevices = computed(() => lines.value.filter((l) => l.kind === 'device').flatMap((l) => l.devices))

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
const deviceProduct = computed(() => products.value.find((p) => p.type === 'device' && !p.is_recurring))
const serviceProduct = computed(() => products.value.find((p) => p.is_recurring && p.activates_device) ?? products.value.find((p) => p.is_recurring))

function fromProduct(kind: LineKind, p: ProductLite | undefined, fallback: string, devices: TagDevice[] = []): BuilderLine {
  return blank(kind, {
    product_id: p?.id ?? null,
    description: p?.name ?? fallback,
    unit_price: Number(p?.unit_price ?? 0),
    vat_rate: Number(p?.vat_rate ?? 0),
    devices,
    quantity: devices.length || 1,
  })
}

function sellDevice(d: TagDevice) {
  const line = fromProduct('device', deviceProduct.value, d.model ? `${d.model} tracker` : 'GPS tracking device', [d])
  if (!deviceProduct.value && d.sim_card) line.description += ' with SIM'
  lines.value.push(line)
}
function addService(d: TagDevice) {
  lines.value.push(fromProduct('service', serviceProduct.value, 'Monthly subscription', [d]))
}
function sellAndSubscribe(d: TagDevice) {
  sellDevice(d)
  addService(d)
}
function addProduct(p: ProductLite) {
  lines.value.push(fromProduct(p.is_recurring ? 'service' : 'custom', p, p.name))
}
function addCustom() {
  lines.value.push(blank('custom'))
}
function removeLine(idx: number) {
  lines.value.splice(idx, 1)
}

// ── validation ──
const problems = computed(() => {
  const out: string[] = []
  if (!header.client_id) out.push('Choose a client.')
  if (!lines.value.length) out.push('Add at least one item.')
  lines.value.forEach((l, i) => {
    const name = l.description.trim() || `Line ${i + 1}`
    if (!l.description.trim()) out.push(`Line ${i + 1} needs a description.`)
    if (l.kind === 'service' && !l.devices.length) out.push(`Tag the IMEI for “${name}”.`)
  })
  return out
})

async function save() {
  showProblems.value = true
  if (problems.value.length) return
  saving.value = true
  const payload = {
    ...header,
    ...calcHeader,
    issue: true,
    items: lines.value.map((l, i) => ({
      product_id: l.product_id,
      description: l.description.trim(),
      quantity: effective.value[i]!.quantity,
      unit_price: effective.value[i]!.unit_price,
      months: effective.value[i]!.months,
      row_discount: effective.value[i]!.row_discount,
      vat_rate: effective.value[i]!.vat_rate,
    })),
    devices: lines.value.flatMap((l, i) =>
      l.kind === 'custom'
        ? []
        : l.devices.map((d) => ({
            device_id: d.id,
            line: i,
            purpose: l.kind === 'device' ? 'sale' : 'service',
            service_months: l.kind === 'service' ? Math.max(Number(l.months) || 1, 1) : 1,
          })),
    ),
  }
  try {
    if (editId.value) await store.update(editId.value, payload)
    else await store.create(payload)
    toast.push('Invoice saved', 'success')
    if (props.embedded) emit('saved')
    // Started from a client's page? Go back there.
    else router.push(route.query.client_id ? `/clients/${route.query.client_id}` : '/invoices')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : undefined
    toast.push(first ?? err.response?.data?.message ?? 'Could not save the invoice', 'error')
  } finally {
    saving.value = false
  }
}

// ── edit: rebuild lines (and their IMEI tags) from the saved invoice ──
type SavedDevice = TagDevice & { invoice_item_id?: number | null; invoice_purpose?: string }
type SavedItem = { id?: number; product_id?: number | null; description: string; quantity: number; unit_price: number; months?: number; row_discount: number; vat_rate: number }

onMounted(async () => {
  void loadProducts()
  if (!isEdit.value) return
  await store.fetchOne(editId.value!)
  const inv = store.current
  if (!inv) return
  header.client_id = inv.client_id
  header.issue_date = inv.issue_date
  header.due_date = inv.due_date ?? ''
  calcHeader.header_discount = inv.header_discount
  calcHeader.fee_type = inv.fee_type
  calcHeader.fee_amount = inv.fee_amount

  const items = ((inv as unknown as { items?: SavedItem[] }).items ?? (inv.lines as unknown as SavedItem[] | undefined) ?? [])
  const saved = ((inv as unknown as { devices?: SavedDevice[] }).devices ?? [])
  const built = items.map((it) => {
    const tagged = saved.filter((d) => d.invoice_item_id && d.invoice_item_id === it.id)
    const kind: LineKind = tagged.some((d) => d.invoice_purpose === 'service') || (!tagged.length && (it.months ?? 1) > 1)
      ? 'service'
      : tagged.length ? 'device' : 'custom'
    return blank(kind, {
      product_id: it.product_id ?? null,
      description: it.description,
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
      months: it.months ?? 1,
      row_discount: Number(it.row_discount),
      vat_rate: Number(it.vat_rate),
      devices: tagged,
    })
  })
  // Older invoices tagged devices without a line: keep them by attaching to a matching line.
  for (const d of saved.filter((x) => !x.invoice_item_id)) {
    const want: LineKind = d.invoice_purpose === 'sale' ? 'device' : 'service'
    let target = built.find((l) => l.kind === want) ?? built.find((l) => l.kind === 'custom')
    if (!target) {
      target = blank(want, { description: want === 'device' ? 'Tagged devices' : 'Tagged service', unit_price: 0 })
      built.push(target)
    }
    target.kind = want
    target.devices.push(d)
  }
  lines.value = built
})
</script>

<style scoped>
.ib {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 1.25rem;
  align-items: start;
}
.ib__main {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}
.ib__head {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 1rem;
}
.ib__head .form-field {
  margin: 0;
}
.ib__locked {
  margin: 0;
  padding: 0.55rem 0;
  font-family: var(--font-display);
  font-size: 1.1rem;
  font-weight: 600;
}
.ib__cancel {
  width: 100%;
  margin-top: 0.5rem;
}
.ib__lines {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.ib__empty {
  padding: 2rem 1.5rem;
  border: 1.5px dashed var(--color-border);
  border-radius: var(--radius);
  color: var(--color-text-muted);
  max-width: 60ch;
}
.ib__empty p {
  margin: 0.3rem 0 0;
}
.ib__empty-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--color-text);
}
.ib__side {
  position: sticky;
  top: 1rem;
}
.ib__sum h3 {
  margin: 0;
  font-size: 1rem;
}
.ib__who {
  margin: 0.15rem 0 1rem;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}
.ib__rows {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.6rem 0.75rem;
  align-items: center;
  margin: 0;
}
.ib__rows dt {
  color: var(--color-text-muted);
  font-size: 0.9rem;
}
.ib__rows dd {
  margin: 0;
  text-align: right;
  font-family: var(--font-mono);
}
.ib__rows select {
  max-width: 8.5rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
  font: inherit;
  font-size: 0.88rem;
}
.ib__in {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
}
.ib__in input {
  width: 7rem;
  text-align: right;
  font-family: var(--font-mono);
}
.ib__fee {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}
.ib__total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 1.1rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--color-border);
}
.ib__total span {
  font-weight: 600;
}
.ib__total strong {
  font-family: var(--font-display);
  font-size: 1.7rem;
  letter-spacing: -0.02em;
}
.ib__problems {
  margin: 1rem 0 0;
  padding: 0.7rem 0.9rem 0.7rem 1.6rem;
  border-radius: var(--radius-sm);
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 0.86rem;
}
.ib__save {
  width: 100%;
  margin-top: 1rem;
  padding-block: 0.7rem;
}
.lines-enter-active {
  transition: opacity 180ms ease, transform 180ms ease;
}
.lines-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}
@media (prefers-reduced-motion: reduce) {
  .lines-enter-active {
    transition: none;
  }
}
@media (max-width: 980px) {
  .ib {
    grid-template-columns: minmax(0, 1fr);
  }
  .ib__side {
    position: static;
  }
  .ib__head {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
