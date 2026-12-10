<template>
  <div class="page">
    <PageHeader :title="editId ? `Edit ${loadedNumber}` : 'New quotation'" subtitle="Pre-sales proposal — live totals">
      <template #actions>
        <RouterLink class="btn btn-secondary" :to="editId ? `/quotations/${editId}` : '/quotations'">Back</RouterLink>
      </template>
    </PageHeader>

    <form class="card" @submit.prevent="save">
      <div class="form-grid">
        <div class="form-field">
          <label>Client</label>
          <select v-model.number="header.client_id" required>
            <option :value="0" disabled>Select a client…</option>
            <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div class="form-field">
          <label>Issue date</label>
          <input v-model="header.issue_date" type="date" required />
        </div>
        <div class="form-field">
          <label>Valid until</label>
          <input v-model="header.valid_until" type="date" />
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

      <div class="form-field">
        <label>Notes</label>
        <textarea v-model="header.notes" rows="2" />
      </div>

      <div class="invoice-totals">
        <dl>
          <dt>Subtotal (incl. VAT lines)</dt>
          <dd><MoneyText :value="totals.subtotal" /></dd>
          <dt>After header discount</dt>
          <dd><MoneyText :value="totals.afterDiscount" /></dd>
          <dt>Fee</dt>
          <dd><MoneyText :value="totals.feeTotal" /></dd>
          <dt class="total-row">Quotation total</dt>
          <dd class="total-row"><MoneyText :value="totals.invoiceTotal" /></dd>
        </dl>
      </div>

      <div v-if="error" class="alert alert-error" style="margin-top: 1rem">{{ error }}</div>

      <div class="confirm-actions" style="margin-top: 1.5rem">
        <button type="submit" class="btn btn-primary" :disabled="saving || !header.client_id">
          {{ saving ? 'Saving…' : editId ? 'Update quotation' : 'Save quotation' }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import { useInvoiceCalculator } from '@/composables/useInvoiceCalculator'
import type { FeeType, InvoiceLineInput } from '@/types/invoice'
import type { Client } from '@/types/client'
import type { Paginated } from '@/types/api'
import type { Quotation } from '@/types/quotation'

const router = useRouter()
const route = useRoute()
const editId = route.params.id ? Number(route.params.id) : null
const loadedNumber = ref('')
const toast = useToastStore()

const saving = ref(false)
const error = ref('')
const clients = ref<Client[]>([])

const header = reactive({
  client_id: 0,
  issue_date: new Date().toISOString().slice(0, 10),
  valid_until: '',
  notes: '',
})

const lines = ref<InvoiceLineInput[]>([
  { description: 'GPS subscription', quantity: 1, unit_price: 1500, months: 12, row_discount: 0, vat_rate: 0 },
])

const calcHeader = reactive({
  header_discount: 0,
  fee_type: 'none' as FeeType,
  fee_amount: 0,
})

const { computedLines, totals } = useInvoiceCalculator(lines, calcHeader)

function addLine() {
  lines.value.push({ description: '', quantity: 1, unit_price: 0, months: 1, row_discount: 0, vat_rate: 0 })
}
function removeLine(idx: number) {
  lines.value.splice(idx, 1)
}

async function save() {
  if (!header.client_id) {
    error.value = 'Select a client first.'
    return
  }
  saving.value = true
  error.value = ''
  const payload = {
    client_id: header.client_id,
    issue_date: header.issue_date,
    valid_until: header.valid_until || null,
    header_discount: calcHeader.header_discount,
    fee_type: calcHeader.fee_type,
    fee_amount: calcHeader.fee_amount,
    notes: header.notes || null,
    items: computedLines.value.map((l) => ({
      description: l.description,
      quantity: l.quantity,
      unit_price: l.unit_price,
      months: l.months,
      row_discount: l.row_discount,
      vat_rate: l.vat_rate,
    })),
  }
  try {
    if (editId) {
      await api.put(`/quotations/${editId}`, payload)
      toast.push('Quotation updated', 'success')
      router.push(`/quotations/${editId}`)
    } else {
      const created = await unwrapData<Quotation>(api.post('/quotations', payload))
      toast.push('Quotation created', 'success')
      router.push(`/quotations/${created.id}`)
    }
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message ?? 'Save failed'
    toast.push('Save failed', 'error')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  try {
    const data = await unwrapData<Client[] | Paginated<Client>>(api.get('/clients', { params: { per_page: 500 } }))
    clients.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    /* clients optional — user can still type via fallback */
  }
  if (editId) await loadExisting(editId)
})

async function loadExisting(id: number) {
  try {
    const qt = await unwrapData<Quotation>(api.get(`/quotations/${id}`))
    if (qt.converted_at || !['draft', 'sent'].includes(qt.status)) {
      toast.push('This quotation can no longer be edited', 'error')
      router.replace(`/quotations/${id}`)
      return
    }
    loadedNumber.value = qt.quotation_number ?? `#${id}`
    header.client_id = qt.client_id
    header.issue_date = qt.issue_date ?? header.issue_date
    header.valid_until = qt.valid_until ?? ''
    header.notes = qt.notes ?? ''
    calcHeader.header_discount = Number(qt.header_discount ?? 0)
    calcHeader.fee_type = (qt.fee_type ?? 'none') as FeeType
    calcHeader.fee_amount = Number(qt.fee_amount ?? 0)
    lines.value = (qt.items ?? []).map((l) => ({
      description: l.description,
      quantity: Number(l.quantity),
      unit_price: Number(l.unit_price),
      months: Number(l.months),
      row_discount: Number(l.row_discount),
      vat_rate: Number(l.vat_rate),
    }))
  } catch {
    error.value = 'Could not load quotation'
  }
}
</script>
