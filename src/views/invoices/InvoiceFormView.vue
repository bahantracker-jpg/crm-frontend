<template>
  <div class="page">
    <PageHeader :title="isEdit ? 'Edit invoice' : 'New invoice'" subtitle="Live totals match server calculator">
      <template #actions>
        <RouterLink class="btn btn-secondary" to="/invoices">Back</RouterLink>
      </template>
    </PageHeader>

    <form class="card" @submit.prevent="save">
      <div class="form-grid">
        <div class="form-field">
          <label>Client ID</label>
          <input v-model.number="header.client_id" type="number" min="1" required />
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

      <div class="table-wrap invoice-lines-table" style="margin: 1rem 0">
        <table class="data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Qty</th>
              <th>Price</th>
              <th>Months</th>
              <th>Row disc.</th>
              <th>VAT %</th>
              <th>Line total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, idx) in lines" :key="idx">
              <td><input v-model="line.description" required /></td>
              <td><input v-model.number="line.quantity" type="number" min="0" step="0.01" /></td>
              <td><input v-model.number="line.unit_price" type="number" min="0" step="0.01" /></td>
              <td><input v-model.number="line.months" type="number" min="1" /></td>
              <td><input v-model.number="line.row_discount" type="number" min="0" step="0.01" /></td>
              <td><input v-model.number="line.vat_rate" type="number" min="0" step="0.01" /></td>
              <td class="align-right"><MoneyText :value="computedLines[idx]?.line_total" /></td>
              <td><button type="button" class="btn btn-secondary btn-sm" @click="removeLine(idx)">×</button></td>
            </tr>
          </tbody>
        </table>
      </div>
      <button type="button" class="btn btn-secondary" @click="addLine">Add line</button>

      <div v-if="eligibleDevices.length" class="card device-pick" style="margin-top: 1.25rem">
        <h3 class="device-pick__title">Devices (optional)</h3>
        <p class="device-pick__hint">In-stock units or devices assigned to this client. Service months follow invoice lines.</p>
        <ul class="device-pick__list">
          <li v-for="d in eligibleDevices" :key="d.id">
            <label>
              <input v-model="selectedDeviceIds" type="checkbox" :value="d.id" />
              <span class="device-pick__label">{{ d.imei }} — {{ d.model ?? 'Device' }} ({{ d.status.replace(/_/g, ' ') }})</span>
            </label>
          </li>
        </ul>
      </div>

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
        <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save invoice' }}</button>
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
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useInvoiceCalculator } from '@/composables/useInvoiceCalculator'
import type { FeeType, InvoiceLineInput } from '@/types/invoice'
import type { Device } from '@/types/device'
import type { Paginated } from '@/types/api'

const route = useRoute()
const router = useRouter()
const store = useInvoicesStore()
const toast = useToastStore()

const isEdit = computed(() => !!route.params.id)
const saving = ref(false)

const header = reactive({
  client_id: 1,
  issue_date: new Date().toISOString().slice(0, 10),
  due_date: '',
})

const lines = ref<InvoiceLineInput[]>([
  {
    description: 'GPS subscription',
    quantity: 1,
    unit_price: 1500,
    months: 12,
    row_discount: 0,
    vat_rate: 0,
  },
])

const calcHeader = reactive({
  header_discount: 0,
  fee_type: 'none' as FeeType,
  fee_amount: 0,
})

const { computedLines, totals } = useInvoiceCalculator(lines, calcHeader)

const eligibleDevices = ref<Device[]>([])
const selectedDeviceIds = ref<number[]>([])

function unwrapDeviceList(data: Device[] | Paginated<Device>): Device[] {
  return Array.isArray(data) ? data : (data.data ?? [])
}

function serviceMonthsFromLines(): number {
  const months = lines.value.map((l) => l.months).filter((m) => m > 0)
  return months.length ? Math.max(...months) : 1
}

async function loadEligibleDevices() {
  const clientId = header.client_id
  if (!clientId || clientId < 1) {
    eligibleDevices.value = []
    selectedDeviceIds.value = []
    return
  }
  try {
    const [inStock, assigned] = await Promise.all([
      unwrapData<Device[] | Paginated<Device>>(api.get('/devices', { params: { status: 'in_stock' } })),
      unwrapData<Device[] | Paginated<Device>>(
        api.get('/devices', { params: { client_id: clientId, status: 'assigned' } }),
      ),
    ])
    const byId = new Map<number, Device>()
    for (const d of [...unwrapDeviceList(inStock), ...unwrapDeviceList(assigned)]) {
      byId.set(d.id, d)
    }
    eligibleDevices.value = [...byId.values()]
    selectedDeviceIds.value = selectedDeviceIds.value.filter((id) => byId.has(id))
  } catch {
    eligibleDevices.value = []
  }
}

watch(() => header.client_id, () => {
  void loadEligibleDevices()
})

function addLine() {
  lines.value.push({
    description: '',
    quantity: 1,
    unit_price: 0,
    months: 1,
    row_discount: 0,
    vat_rate: 0,
  })
}

function removeLine(idx: number) {
  lines.value.splice(idx, 1)
}

async function save() {
  saving.value = true
  const months = serviceMonthsFromLines()
  const payload = {
    ...header,
    ...calcHeader,
    issue: true,
    items: computedLines.value.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      months: l.months,
      row_discount: l.row_discount,
      vat_rate: l.vat_rate,
    })),
    devices: selectedDeviceIds.value.map((device_id) => ({
      device_id,
      service_months: months,
    })),
  }
  try {
    if (isEdit.value) await store.update(Number(route.params.id), payload)
    else await store.create(payload)
    toast.push('Invoice saved', 'success')
    router.push('/invoices')
  } catch {
    toast.push('Save failed', 'error')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  if (!isEdit.value) return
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
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      months: l.months,
      row_discount: l.row_discount,
      vat_rate: l.vat_rate,
    }))
  }
  await loadEligibleDevices()
})
</script>

<style scoped>
.device-pick__title {
  margin: 0 0 0.35rem;
  font-size: 1rem;
  color: var(--color-primary);
}
.device-pick__hint {
  margin: 0 0 0.75rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.device-pick__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.device-pick__list label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
.device-pick__label {
  font-size: 0.9rem;
}
</style>
