<template>
  <div class="page">
    <PageHeader
      :title="`Quotation ${qt?.quotation_number ?? ''}`"
      :subtitle="qt?.client?.name ? `Prepared for ${qt.client.name}` : 'Quotation'"
    >
      <template #actions>
        <button type="button" class="btn btn-secondary" :disabled="!qt || pdfBusy" @click="pdf">
          {{ pdfBusy ? 'Preparing…' : 'Download PDF' }}
        </button>
        <button
          v-if="qt && canEdit('sales.quotations') && !['rejected', 'expired'].includes(qt.status)"
          type="button"
          class="btn btn-secondary"
          @click="sendOpen = true"
        >
          Send to client
        </button>
        <RouterLink v-if="qt && editable && canEdit('sales.quotations')" class="btn btn-secondary" :to="`/quotations/${qt.id}/edit`">Edit</RouterLink>
        <button v-if="qt && open && qt.status === 'draft' && canEdit('sales.quotations')" type="button" class="btn btn-secondary" :disabled="busy" @click="setStatus('sent')">
          Mark sent
        </button>
        <button v-if="qt && convertible && canCreate('sales.invoices')" type="button" class="btn btn-primary" :disabled="busy" @click="convert">
          Convert to invoice
        </button>
        <button v-if="qt && canCreate('sales.quotations')" type="button" class="btn btn-secondary" :disabled="busy" @click="duplicate">Duplicate</button>
        <RouterLink class="btn btn-secondary" to="/quotations">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!qt" class="card table-empty">Quotation not found.</div>

    <template v-else>
      <div class="card-grid qt-summary">
        <div class="card kpi-card">
          <p class="kpi-label">Quotation total</p>
          <p class="kpi-value"><MoneyText :value="qt.quotation_total ?? qt.total" /></p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Status</p>
          <p style="margin-top: 0.35rem"><StatusBadge :status="qt.converted_at ? 'converted' : qt.status" /></p>
        </div>
        <div class="card kpi-card" :class="{ 'kpi-card--red': expired }">
          <p class="kpi-label">Valid until</p>
          <p class="kpi-value kpi-value--sm">{{ qt.valid_until ?? 'Open' }}</p>
          <p v-if="expired" class="kpi-sub">Validity passed</p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Invoice</p>
          <p class="kpi-value kpi-value--sm">
            <RouterLink v-if="qt.invoice_id" class="link" :to="`/invoices/${qt.invoice_id}`">View invoice →</RouterLink>
            <span v-else>Not converted</span>
          </p>
        </div>
      </div>

      <section class="card form-grid" style="margin-bottom: 1.25rem">
        <div class="form-field">
          <label>Client</label>
          <p><RouterLink v-if="qt.client" class="link" :to="`/clients/${qt.client_id}`">{{ qt.client.name }}</RouterLink></p>
        </div>
        <div class="form-field"><label>Quotation #</label><p class="mono">{{ qt.quotation_number }}</p></div>
        <div class="form-field"><label>Issue date</label><p>{{ qt.issue_date ?? '—' }}</p></div>
        <div v-if="open && canEdit('sales.quotations')" class="form-field">
          <label>Change status</label>
          <select class="status-select" :value="qt.status" :disabled="busy" @change="setStatus(($event.target as HTMLSelectElement).value)">
            <option value="draft" disabled>Draft</option>
            <option value="sent">Sent</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </section>

      <section class="table-wrap" style="margin-bottom: 1.25rem">
        <table class="data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th class="align-right">Qty</th>
              <th class="align-right">Months</th>
              <th class="align-right">Unit price</th>
              <th class="align-right">Discount</th>
              <th class="align-right">VAT %</th>
              <th class="align-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(line, i) in qt.items ?? []" :key="line.id ?? i">
              <td>{{ line.description }}</td>
              <td class="align-right">{{ Number(line.quantity) }}</td>
              <td class="align-right">{{ line.months }}</td>
              <td class="align-right"><MoneyText :value="Number(line.unit_price)" /></td>
              <td class="align-right"><MoneyText :value="Number(line.row_discount)" /></td>
              <td class="align-right">{{ Number(line.vat_rate) }}</td>
              <td class="align-right"><MoneyText :value="Number(line.line_total)" /></td>
            </tr>
            <tr v-if="!(qt.items ?? []).length"><td colspan="7" class="table-empty">No line items.</td></tr>
          </tbody>
        </table>
      </section>

      <div class="qt-bottom">
        <section class="card">
          <h3 class="qt-h">Notes</h3>
          <p>{{ qt.notes || '—' }}</p>
          <div v-if="open && canDestroy('sales.quotations')" class="danger-zone">
            <button type="button" class="btn btn-ghost btn-sm btn-danger" :disabled="busy" @click="remove">Delete quotation</button>
          </div>
        </section>
        <section class="card invoice-totals">
          <dl>
            <dt>Subtotal</dt>
            <dd><MoneyText :value="qt.subtotal" /></dd>
            <template v-if="Number(qt.header_discount) > 0">
              <dt>Discount</dt>
              <dd>− <MoneyText :value="qt.header_discount" /></dd>
            </template>
            <template v-if="Number(qt.fee_total) > 0">
              <dt>Fee{{ qt.fee_type === 'percentage' ? ` (${qt.fee_amount}%)` : '' }}</dt>
              <dd><MoneyText :value="qt.fee_total" /></dd>
            </template>
            <dt class="total-row">Total</dt>
            <dd class="total-row"><MoneyText :value="qt.quotation_total ?? qt.total" /></dd>
          </dl>
        </section>
      </div>
      <DeliveryHistory kind="quotation" :id="qt.id" :refresh-key="sentKey" style="margin-top: 1.25rem" />
    </template>

    <SendDocumentModal
      :open="sendOpen"
      kind="quotation"
      :ids="qt ? [qt.id] : []"
      :label="qt?.quotation_number ?? ''"
      :status="qt?.status ?? null"
      :default-email="qt?.client?.email ?? null"
      :default-phone="qt?.client?.work_phone ?? null"
      @close="sendOpen = false"
      @sent="onSent"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import SendDocumentModal from '@/components/SendDocumentModal.vue'
import DeliveryHistory from '@/components/DeliveryHistory.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { downloadFile } from '@/api/download'
import type { Quotation } from '@/types/quotation'
import type { Invoice } from '@/types/invoice'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canEdit, canCreate, canDestroy } = usePermissions()

const id = Number(route.params.id)
const qt = ref<Quotation | null>(null)
const loading = ref(true)
const busy = ref(false)
const pdfBusy = ref(false)
const sendOpen = ref(false)
const sentKey = ref(0)

async function onSent() {
  sentKey.value++
  await load() // a draft becomes "sent"
}

const open = computed(() => !!qt.value && !qt.value.converted_at)
const editable = computed(() => open.value && ['draft', 'sent'].includes(qt.value!.status))
const expired = computed(() => !!qt.value?.valid_until && qt.value.valid_until < new Date().toISOString().slice(0, 10))
const convertible = computed(() => open.value && !expired.value && !['rejected', 'expired'].includes(qt.value!.status))

function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

async function load() {
  loading.value = true
  try {
    qt.value = await unwrapData<Quotation>(api.get(`/quotations/${id}`))
  } catch {
    qt.value = null
  } finally {
    loading.value = false
  }
}

async function setStatus(status: string) {
  busy.value = true
  try {
    await api.patch(`/quotations/${id}/status`, { status })
    toast.push(`Marked ${status}`, 'success')
    await load()
  } catch (e) {
    toast.push(errMsg(e, 'Status update failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function convert() {
  if (!confirm('Create an invoice from this quotation?')) return
  busy.value = true
  try {
    const inv = await unwrapData<Invoice>(api.post(`/quotations/${id}/convert`))
    toast.push('Invoice created', 'success')
    router.push(`/invoices/${inv.id}`)
  } catch (e) {
    toast.push(errMsg(e, 'Convert failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function duplicate() {
  busy.value = true
  try {
    const copy = await unwrapData<Quotation>(api.post(`/quotations/${id}/duplicate`))
    toast.push(`Duplicated as ${copy.quotation_number}`, 'success')
    router.push(`/quotations/${copy.id}/edit`)
  } catch (e) {
    toast.push(errMsg(e, 'Duplicate failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (!confirm('Delete this quotation?')) return
  busy.value = true
  try {
    await api.delete(`/quotations/${id}`)
    toast.push('Quotation deleted', 'success')
    router.push('/quotations')
  } catch (e) {
    toast.push(errMsg(e, 'Delete failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function pdf() {
  if (!qt.value) return
  pdfBusy.value = true
  try {
    await downloadFile(`/quotations/${id}/pdf`, `${qt.value.quotation_number ?? 'quotation-' + id}.pdf`)
  } catch {
    toast.push('PDF download failed', 'error')
  } finally {
    pdfBusy.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.qt-summary {
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  margin-bottom: 1.25rem;
}
.kpi-value--sm {
  font-size: 1.05rem;
}
.kpi-sub {
  font-size: 0.78rem;
  color: var(--brand-deep);
  margin-top: 0.2rem;
}
.qt-bottom {
  display: grid;
  grid-template-columns: 1fr minmax(280px, 380px);
  gap: 1.25rem;
  align-items: start;
}
.qt-h {
  font-size: 0.95rem;
  margin-bottom: 0.5rem;
}
.danger-zone {
  margin-top: 1.25rem;
  padding-top: 0.75rem;
  border-top: 1px dashed var(--color-border);
}
.status-select {
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font: inherit;
  background: #fff;
}
@media (max-width: 860px) {
  .qt-bottom {
    grid-template-columns: 1fr;
  }
}
</style>
