<template>
  <div class="page">
    <PageHeader
      :title="`Invoice ${invoice?.invoice_number ?? '#' + (invoice?.id ?? '')}`"
      :subtitle="invoice?.client?.name ? `Billed to ${invoice.client.name}` : 'Invoice'"
    >
      <template #actions>
        <button type="button" class="btn btn-secondary" :disabled="!invoice" @click="downloadPdf">Download PDF</button>
        <button
          v-if="canEdit('sales.invoices') && invoice && invoice.status !== 'void'"
          type="button"
          class="btn btn-secondary"
          @click="sendOpen = true"
        >
          Send to client
        </button>
        <button type="button" class="btn btn-secondary" @click="printInvoice">Print</button>
        <RouterLink
          v-if="canEdit('sales.invoices') && invoice && isEditable"
          class="btn btn-secondary"
          :to="`/invoices/${invoice.id}/edit`"
          >Edit</RouterLink
        >
        <button
          v-if="canEdit('sales.invoices') && invoice && invoice.status === 'draft'"
          type="button"
          class="btn btn-primary"
          :disabled="busy"
          @click="sendInvoice"
        >
          Issue invoice
        </button>
        <button
          v-if="hasPermission('sales.payments.correct') && invoice?.payments?.length && invoice.status !== 'void'"
          type="button"
          class="btn btn-secondary"
          :disabled="busy"
          @click="correcting = true"
        >
          Make unpaid
        </button>
        <button
          v-if="hasPermission('sales.invoices.void') && invoice && invoice.status !== 'void'"
          type="button"
          class="btn btn-danger"
          :disabled="busy"
          @click="voiding = true"
        >
          Void
        </button>
        <button
          v-if="canDestroy('sales.invoices') && invoice && isDeletable"
          type="button"
          class="btn btn-danger"
          :disabled="busy"
          @click="deleteInvoice"
        >
          Delete
        </button>
        <BackButton fallback="/invoices" />
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!invoice" class="card table-empty">Invoice not found.</div>

    <template v-else>
      <!-- summary strip -->
      <div class="card-grid inv-summary">
        <div class="card kpi-card">
          <p class="kpi-label">Invoice total</p>
          <p class="kpi-value"><MoneyText :value="invoice.invoice_total" /></p>
        </div>
        <div class="card kpi-card" :class="invoice.amount_due > 0 ? 'kpi-card--red' : 'kpi-card--green'">
          <p class="kpi-label">Amount due</p>
          <p class="kpi-value"><MoneyText :value="invoice.amount_due" /></p>
        </div>
        <div class="card kpi-card kpi-card--green">
          <p class="kpi-label">Paid</p>
          <p class="kpi-value"><MoneyText :value="paidAmount" /></p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Status</p>
          <p style="margin-top: 0.35rem"><InvoiceStatusBadge :status="invoice.status" /></p>
        </div>
      </div>

      <!-- meta -->
      <section class="card form-grid" style="margin-bottom: 1.25rem">
        <div class="form-field">
          <label>Client</label>
          <p>
            <RouterLink v-if="invoice.client" class="link" :to="`/clients/${invoice.client_id}`">{{
              invoice.client.name
            }}</RouterLink>
            <span v-else>—</span>
          </p>
        </div>
        <div class="form-field"><label>Invoice #</label><p class="mono">{{ invoice.invoice_number ?? '—' }}</p></div>
        <div class="form-field"><label>Issue date</label><p>{{ invoice.issue_date ?? '—' }}</p></div>
        <div class="form-field"><label>Due date</label><p>{{ invoice.due_date ?? '—' }}</p></div>
        <div v-if="invoice.auto_paid_from_balance" class="form-field">
          <label>Settlement</label><p><StatusBadge status="auto_applied" label="Auto-paid from balance" /></p>
        </div>
      </section>

      <!-- line items -->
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
            <tr v-for="(line, i) in lines" :key="line.id ?? i">
              <td>{{ line.description }}</td>
              <td class="align-right">{{ line.quantity }}</td>
              <td class="align-right">{{ line.months ?? 1 }}</td>
              <td class="align-right"><MoneyText :value="line.unit_price" /></td>
              <td class="align-right"><MoneyText :value="line.row_discount" /></td>
              <td class="align-right">{{ line.vat_rate }}</td>
              <td class="align-right"><MoneyText :value="line.line_total" /></td>
            </tr>
            <tr v-if="lines.length === 0">
              <td colspan="7" class="table-empty">No line items.</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div class="inv-bottom">
        <section v-if="invoice.notes || devices.length" class="card inv-notes">
          <h3>Details</h3>
          <div v-if="devices.length" class="form-field">
            <label>Devices covered</label>
            <ul class="device-list">
              <li v-for="d in devices" :key="d.id">
                <span class="mono">{{ d.imei }}</span> · {{ d.model ?? '—' }}
                <StatusBadge
                  v-if="(d as DeviceTag).invoice_purpose"
                  :status="(d as DeviceTag).invoice_purpose === 'sale' ? 'sold' : 'active'"
                  :label="(d as DeviceTag).invoice_purpose === 'sale' ? 'Sold (one-time)' : `Service · ${(d as DeviceTag).invoice_service_months ?? 1} mo`"
                />
              </li>
            </ul>
          </div>
          <div v-if="invoice.notes" class="form-field"><label>Notes</label><p>{{ invoice.notes }}</p></div>
        </section>

        <section class="card inv-totals-card">
          <dl class="invoice-totals" style="max-width: none; margin: 0">
            <dt>Subtotal</dt>
            <dd><MoneyText :value="invoice.subtotal" /></dd>
            <dt>Header discount</dt>
            <dd>− <MoneyText :value="invoice.header_discount" /></dd>
            <dt>After discount</dt>
            <dd><MoneyText :value="invoice.after_discount" /></dd>
            <dt>Processing fee<span v-if="invoice.fee_type !== 'none'"> ({{ invoice.fee_type }})</span></dt>
            <dd><MoneyText :value="invoice.fee_total" /></dd>
            <dt class="total-row">Invoice total</dt>
            <dd class="total-row"><MoneyText :value="invoice.invoice_total" /></dd>
            <dt>Amount due</dt>
            <dd :class="{ 'due-hot': invoice.amount_due > 0 }"><MoneyText :value="invoice.amount_due" /></dd>
          </dl>
        </section>
      </div>

      <RouterLink v-if="invoice.subscription_id" class="link recurring-note" :to="`/subscriptions/${invoice.subscription_id}`">
        Recurring invoice{{ invoice.period_start ? ` · period ${invoice.period_start} → ${invoice.period_end}` : '' }} — view subscription →
      </RouterLink>

      <DeliveryHistory kind="invoice" :id="invoice.id" :refresh-key="sentKey" style="margin-top: 1.25rem" />
    </template>

    <VoidInvoiceModal v-if="voiding && invoice" :invoice="invoice" :paid="paidAmount" @close="voiding = false" @done="onCorrected('Invoice voided')" />
    <CorrectPaymentModal v-if="correcting && invoice" :invoice="invoice" @close="correcting = false" @done="onCorrected('Invoice is unpaid again')" />

    <SendDocumentModal
      :open="sendOpen"
      kind="invoice"
      :ids="invoice ? [invoice.id] : []"
      :label="invoice?.invoice_number ?? ''"
      :status="invoice?.status ?? null"
      :default-email="invoice?.client?.email ?? null"
      :default-phone="invoice?.client?.work_phone ?? null"
      @close="sendOpen = false"
      @sent="onSent"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '@/api/client'
import { downloadFile } from '@/api/download'
import { useInvoicesStore } from '@/stores/invoices'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'
import BackButton from '@/components/BackButton.vue'
import SendDocumentModal from '@/components/SendDocumentModal.vue'
import DeliveryHistory from '@/components/DeliveryHistory.vue'
import MoneyText from '@/components/MoneyText.vue'
import InvoiceStatusBadge from '@/components/InvoiceStatusBadge.vue'
import VoidInvoiceModal from '@/components/invoice/VoidInvoiceModal.vue'
import CorrectPaymentModal from '@/components/invoice/CorrectPaymentModal.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { Device } from '@/types/device'
import type { InvoiceLineComputed } from '@/types/invoice'

type DeviceTag = Device & { invoice_purpose?: string; invoice_service_months?: number }

const route = useRoute()
const router = useRouter()
const store = useInvoicesStore()
const toast = useToastStore()
const { canEdit, canDestroy, hasPermission } = usePermissions()

const loading = ref(true)
const busy = ref(false)
const voiding = ref(false)
const correcting = ref(false)
const invoiceId = computed(() => Number(route.params.id))
const invoice = computed(() => store.current)
const sendOpen = ref(false)
const sentKey = ref(0)

async function onSent() {
  sentKey.value++
  await store.fetchOne(invoiceId.value) // a draft becomes issued when sent
}

const lines = computed<InvoiceLineComputed[]>(
  () => invoice.value?.items ?? invoice.value?.lines ?? [],
)
const devices = computed<Device[]>(
  () => ((invoice.value as unknown as { devices?: Device[] })?.devices) ?? [],
)
const paidAmount = computed(() =>
  invoice.value && invoice.value.status !== 'void' ? Math.max(0, invoice.value.invoice_total - invoice.value.amount_due) : 0,
)

/** Paid and void invoices are locked; everything else can still be corrected. */
const isEditable = computed(() => !!invoice.value && !['paid', 'void'].includes(invoice.value.status))
/** Only invoices with no payment applied can be deleted (otherwise void them). */
const isDeletable = computed(() => !!invoice.value && invoice.value.status !== 'paid' && paidAmount.value <= 0)

async function load() {
  loading.value = true
  try {
    await store.fetchOne(invoiceId.value)
  } finally {
    loading.value = false
  }
}

async function sendInvoice() {
  busy.value = true
  try {
    await api.post(`/invoices/${invoiceId.value}/send`)
    toast.push('Invoice issued', 'success')
    await load()
  } catch {
    toast.push('Could not issue invoice', 'error')
  } finally {
    busy.value = false
  }
}

async function deleteInvoice() {
  if (!invoice.value) return
  if (!confirm(`Delete invoice ${invoice.value.invoice_number ?? '#' + invoice.value.id}? This cannot be undone.`)) return
  busy.value = true
  try {
    await store.destroy(invoiceId.value)
    toast.push('Invoice deleted', 'success')
    await router.replace('/invoices')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.push(err.response?.data?.message ?? 'Could not delete invoice', 'error')
  } finally {
    busy.value = false
  }
}

async function onCorrected(message: string) {
  voiding.value = false
  correcting.value = false
  toast.push(message, 'success')
  await load()
}

async function downloadPdf() {
  if (!invoice.value) return
  try {
    await downloadFile(`/invoices/${invoice.value.id}/pdf`, `${invoice.value.invoice_number ?? 'invoice-' + invoice.value.id}.pdf`)
  } catch {
    toast.push('PDF download failed', 'error')
  }
}

function printInvoice() {
  window.print()
}

onMounted(load)
</script>

<style scoped>
.link {
  color: var(--brand);
  font-weight: 600;
}
.link:hover {
  text-decoration: underline;
}
.inv-bottom {
  display: grid;
  grid-template-columns: 1fr 360px;
  gap: 1.25rem;
  align-items: start;
}
.inv-totals-card {
  position: sticky;
  top: 5rem;
}
.device-list {
  margin: 0;
  padding-left: 1rem;
  font-size: 0.88rem;
  line-height: 1.7;
}
.due-hot {
  color: var(--color-danger);
  font-weight: 700;
}
@media (max-width: 820px) {
  .inv-bottom {
    grid-template-columns: 1fr;
  }
}
@media print {
  .btn,
  .kpi-card--green {
    display: revert;
  }
}
</style>
