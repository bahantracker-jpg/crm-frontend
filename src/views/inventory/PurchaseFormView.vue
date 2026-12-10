<template>
  <div class="page">
    <PageHeader title="Receive stock" subtitle="Record a vendor purchase — devices and SIMs are added to stock by IMEI / mobile number">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/inventory">Cancel</RouterLink>
      </template>
    </PageHeader>

    <form @submit.prevent="submit">
      <div v-if="generalErrors.length" class="alert alert-error">
        <p v-for="(m, i) in generalErrors" :key="i">{{ m }}</p>
      </div>

      <section class="card form-grid" style="margin-bottom: 1.25rem">
        <div class="form-field">
          <label>Vendor *</label>
          <input v-model="header.vendor_name" required maxlength="255" />
          <small v-if="err('vendor_name')" class="field-error">{{ err('vendor_name') }}</small>
        </div>
        <div class="form-field">
          <label>Reference / bill #</label>
          <input v-model="header.reference" maxlength="100" />
          <small v-if="err('reference')" class="field-error">{{ err('reference') }}</small>
        </div>
        <div class="form-field">
          <label>Purchase date *</label>
          <input v-model="header.purchase_date" type="date" required :max="today" />
          <small v-if="err('purchase_date')" class="field-error">{{ err('purchase_date') }}</small>
        </div>
        <div v-if="warehouses.length" class="form-field">
          <label>Warehouse</label>
          <select v-model="header.warehouse_id">
            <option :value="null">— None —</option>
            <option v-for="w in warehouses" :key="w.id" :value="w.id">{{ w.name }}</option>
          </select>
          <small v-if="err('warehouse_id')" class="field-error">{{ err('warehouse_id') }}</small>
        </div>
        <div class="form-field notes-field">
          <label>Notes</label>
          <textarea v-model="header.notes" rows="2" />
        </div>
      </section>

      <section v-for="(line, i) in lines" :key="line.key" class="card line-card" :class="{ 'line-card--error': lineHasError(i) }">
        <div class="line-head">
          <h3>Line {{ i + 1 }}</h3>
          <button v-if="lines.length > 1" type="button" class="btn btn-ghost btn-sm btn-danger" @click="removeLine(i)">Remove</button>
        </div>
        <div class="form-grid">
          <div class="form-field">
            <label>Item type</label>
            <select v-model="line.item_type" @change="onTypeChange(line)">
              <option value="device">GPS device</option>
              <option value="sim">SIM card</option>
              <option value="other">Other</option>
            </select>
            <small v-if="err(`lines.${i}.item_type`)" class="field-error">{{ err(`lines.${i}.item_type`) }}</small>
          </div>
          <div class="form-field">
            <label>{{ line.item_type === 'sim' ? 'Operator *' : 'Model' }}</label>
            <select v-if="line.item_type === 'sim'" v-model="line.model" required>
              <option v-for="o in SIM_OPERATORS" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <input v-else v-model="line.model" maxlength="100" :placeholder="line.item_type === 'device' ? 'e.g. Concox GT06N' : ''" />
            <small v-if="err(`lines.${i}.model`)" class="field-error">{{ err(`lines.${i}.model`) }}</small>
          </div>
          <div class="form-field">
            <label>Description</label>
            <input v-model="line.description" maxlength="255" :placeholder="defaultDescription(line.item_type)" />
            <small v-if="err(`lines.${i}.description`)" class="field-error">{{ err(`lines.${i}.description`) }}</small>
          </div>
          <div class="form-field">
            <label>Unit cost *</label>
            <input v-model.number="line.unit_cost" type="number" min="0" step="0.01" required />
            <small v-if="err(`lines.${i}.unit_cost`)" class="field-error">{{ err(`lines.${i}.unit_cost`) }}</small>
          </div>
          <div v-if="line.item_type === 'other'" class="form-field">
            <label>Quantity *</label>
            <input v-model.number="line.quantity" type="number" min="1" max="100000" step="1" required />
            <small v-if="err(`lines.${i}.quantity`)" class="field-error">{{ err(`lines.${i}.quantity`) }}</small>
          </div>
        </div>

        <div v-if="line.item_type !== 'other'" class="form-field ids-field">
          <label>
            Paste {{ line.item_type === 'device' ? 'IMEIs' : 'mobile numbers' }}, one per line (or comma separated)
          </label>
          <textarea v-model="line.raw" rows="5" class="mono" :placeholder="line.item_type === 'device' ? '864893030000001\n864893030000002' : '01711000001\n01711000002'" />
          <div class="ids-meta">
            <span><strong>{{ parsed(line).ids.length }}</strong> {{ line.item_type === 'device' ? 'IMEI' : 'number' }}{{ parsed(line).ids.length === 1 ? '' : 's' }}</span>
            <span v-if="parsed(line).dupes.length" class="warn">
              {{ parsed(line).dupes.length }} duplicate{{ parsed(line).dupes.length === 1 ? '' : 's' }} removed: {{ parsed(line).dupes.slice(0, 5).join(', ') }}{{ parsed(line).dupes.length > 5 ? '…' : '' }}
            </span>
            <span v-if="parsed(line).tooLong.length" class="warn">Over 32 characters: {{ parsed(line).tooLong.slice(0, 3).join(', ') }}</span>
            <span v-if="crossDupes(i).length" class="warn">Also on another line: {{ crossDupes(i).slice(0, 5).join(', ') }}</span>
            <span v-if="parsed(line).ids.length > 2000" class="warn">Max 2000 per line</span>
          </div>
          <small v-for="m in idErrors(i)" :key="m" class="field-error">{{ m }}</small>
        </div>

        <p class="line-total">
          {{ lineQty(line) }} × <MoneyText :value="Number(line.unit_cost) || 0" /> =
          <strong><MoneyText :value="lineTotal(line)" /></strong>
        </p>
      </section>

      <div class="form-foot">
        <button type="button" class="btn btn-secondary" :disabled="lines.length >= 50" @click="addLine">+ Add line</button>
        <span v-if="lines.length >= 50" class="muted">Maximum 50 lines per purchase.</span>
        <div class="grand">
          <span>Grand total</span>
          <strong><MoneyText :value="grandTotal" /></strong>
        </div>
      </div>

      <div class="confirm-actions" style="margin-top: 1rem">
        <RouterLink class="btn btn-secondary" to="/inventory">Cancel</RouterLink>
        <button type="submit" class="btn btn-primary" :disabled="busy">{{ busy ? 'Saving…' : 'Receive into stock' }}</button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useToastStore } from '@/stores/toast'
import { SIM_OPERATORS } from '@/constants/options'
import type { Purchase, PurchaseInput, PurchaseItemType, Warehouse } from '@/types/inventory'

interface LineState {
  key: number
  item_type: PurchaseItemType
  model: string
  description: string
  unit_cost: number | null
  quantity: number | null
  raw: string
}

const router = useRouter()
const toast = useToastStore()

const today = new Date().toISOString().slice(0, 10)
const busy = ref(false)
const warehouses = ref<Warehouse[]>([])
const errors = ref<Record<string, string[]>>({})
const generalMessage = ref('')

const header = reactive({
  vendor_name: '',
  reference: '',
  purchase_date: today,
  warehouse_id: null as number | null,
  notes: '',
})

let keySeq = 0
function blankLine(type: PurchaseItemType = 'device'): LineState {
  return { key: ++keySeq, item_type: type, model: type === 'sim' ? 'gp' : '', description: '', unit_cost: null, quantity: 1, raw: '' }
}
const lines = ref<LineState[]>([blankLine('device')])

function addLine() {
  if (lines.value.length < 50) lines.value.push(blankLine('device'))
}
function removeLine(i: number) {
  lines.value.splice(i, 1)
  errors.value = {}
}
function onTypeChange(line: LineState) {
  if (line.item_type === 'sim') {
    if (!SIM_OPERATORS.some((o) => o.value === line.model)) line.model = 'gp'
  } else if (SIM_OPERATORS.some((o) => o.value === line.model)) {
    line.model = ''
  }
}
function defaultDescription(t: PurchaseItemType) {
  return t === 'device' ? 'GPS device' : t === 'sim' ? 'SIM card' : 'Item'
}

function parsed(line: LineState) {
  const all = line.raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const seen = new Set<string>()
  const dupes = new Set<string>()
  for (const id of all) {
    if (seen.has(id)) dupes.add(id)
    seen.add(id)
  }
  const ids = [...seen]
  return { ids, dupes: [...dupes], tooLong: ids.filter((s) => s.length > 32) }
}

/** Identifiers that also appear on another line of the same type (backend rejects those). */
function crossDupes(i: number) {
  const line = lines.value[i]
  if (!line || line.item_type === 'other') return []
  const mine = new Set(parsed(line).ids)
  const out = new Set<string>()
  lines.value.forEach((other, j) => {
    if (j === i || other.item_type !== line.item_type) return
    for (const id of parsed(other).ids) if (mine.has(id)) out.add(id)
  })
  return [...out]
}

function lineQty(line: LineState) {
  return line.item_type === 'other' ? Math.max(Number(line.quantity) || 1, 1) : parsed(line).ids.length
}
function lineTotal(line: LineState) {
  return Math.round(lineQty(line) * (Number(line.unit_cost) || 0) * 100) / 100
}
const grandTotal = computed(() => Math.round(lines.value.reduce((s, l) => s + lineTotal(l), 0) * 100) / 100)

// ── validation errors ────────────────────────────────────────────────
function err(key: string) {
  return errors.value[key]?.[0] ?? ''
}
function idErrors(i: number) {
  const prefix = `lines.${i}.identifiers`
  return Object.entries(errors.value)
    .filter(([k]) => k === prefix || k.startsWith(prefix + '.'))
    .flatMap(([k, msgs]) => {
      const m = k.match(/identifiers\.(\d+)$/)
      const line = lines.value[i]
      const id = m && line ? parsed(line).ids[Number(m[1])] : null
      return msgs.map((msg) => (id ? `${id}: ${msg}` : msg))
    })
}
function lineHasError(i: number) {
  return Object.keys(errors.value).some((k) => k.startsWith(`lines.${i}.`))
}
const fieldKeys = ['vendor_name', 'reference', 'purchase_date', 'warehouse_id']
/** Errors not shown next to a specific field (e.g. "lines" duplicates / already-registered). */
const generalErrors = computed(() => {
  const out: string[] = []
  for (const [k, msgs] of Object.entries(errors.value)) {
    if (fieldKeys.includes(k)) continue
    const m = k.match(/^lines\.(\d+)\./)
    if (m && Number(m[1]) < lines.value.length) continue
    out.push(...msgs)
  }
  if (!out.length && generalMessage.value) out.push(generalMessage.value)
  return out
})

async function loadWarehouses() {
  try {
    warehouses.value = await unwrapData<Warehouse[]>(api.get('/inventory/warehouses'))
  } catch {
    warehouses.value = []
  }
}

function validateLocally(): string | null {
  for (const [i, line] of lines.value.entries()) {
    if (line.item_type !== 'other' && !parsed(line).ids.length) {
      return `Line ${i + 1}: enter at least one ${line.item_type === 'device' ? 'IMEI' : 'mobile number'}.`
    }
    if (crossDupes(i).length) return `Line ${i + 1}: ${crossDupes(i)[0]} appears on more than one line.`
  }
  return null
}

async function submit() {
  errors.value = {}
  generalMessage.value = ''
  const local = validateLocally()
  if (local) {
    generalMessage.value = local
    toast.push(local, 'error')
    return
  }
  const payload: PurchaseInput = {
    vendor_name: header.vendor_name.trim(),
    reference: header.reference.trim() || null,
    purchase_date: header.purchase_date,
    warehouse_id: header.warehouse_id,
    notes: header.notes.trim() || null,
    lines: lines.value.map((l) => ({
      item_type: l.item_type,
      model: l.model.trim() || null,
      description: l.description.trim() || null,
      unit_cost: Number(l.unit_cost) || 0,
      ...(l.item_type === 'other' ? { quantity: Math.max(Number(l.quantity) || 1, 1) } : { identifiers: parsed(l).ids }),
    })),
  }
  busy.value = true
  try {
    const p = await unwrapData<Purchase>(api.post('/purchases', payload))
    toast.push(`Purchase ${p.purchase_number} received into stock`, 'success')
    router.push(`/inventory/purchases/${p.id}`)
  } catch (e) {
    const data = (e as { response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
    errors.value = data?.errors ?? {}
    generalMessage.value = data?.message ?? 'Could not save the purchase'
    toast.push(data?.message ?? 'Could not save the purchase', 'error')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } finally {
    busy.value = false
  }
}

onMounted(loadWarehouses)
</script>

<style scoped>
.notes-field {
  grid-column: 1 / -1;
}
.notes-field textarea,
.ids-field textarea {
  width: 100%;
  font: inherit;
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  resize: vertical;
}
.ids-field textarea {
  font-family: var(--font-mono);
  font-size: 0.85rem;
}
.line-card {
  margin-bottom: 1rem;
}
.line-card--error {
  border-color: #E1251B;
}
.line-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
}
.line-head h3 {
  font-size: 0.95rem;
}
.ids-field {
  margin-top: 1rem;
}
.ids-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
  margin-top: 0.3rem;
}
.warn {
  color: #b45309;
}
.field-error {
  display: block;
  color: #a8071a;
  font-size: 0.78rem;
}
.line-total {
  margin-top: 0.75rem;
  text-align: right;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}
.line-total strong {
  color: #1a1a1a;
}
.form-foot {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}
.grand {
  margin-left: auto;
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
  font-size: 1.05rem;
}
.grand strong {
  font-size: 1.3rem;
  color: #1a1a1a;
}
.muted {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}
</style>
