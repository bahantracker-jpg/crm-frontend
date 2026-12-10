<template>
  <div class="page">
    <PageHeader :title="`Purchase ${p?.purchase_number ?? ''}`" :subtitle="p ? `From ${p.vendor_name}` : 'Purchase'">
      <template #actions>
        <button v-if="p && canDestroy('inventory.stock')" type="button" class="btn btn-ghost btn-danger" :disabled="busy" @click="confirmOpen = true">Delete</button>
        <RouterLink class="btn btn-secondary" to="/inventory">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!p" class="card table-empty">Purchase not found.</div>

    <template v-else>
      <div v-if="deleteError" class="alert alert-error">{{ deleteError }}</div>

      <div class="card-grid pd-kpis">
        <div class="card kpi-card kpi-card--dark">
          <p class="kpi-label">Total cost</p>
          <p class="kpi-value"><MoneyText :value="p.total_cost" /></p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Devices received</p>
          <p class="kpi-value">{{ p.devices?.length ?? 0 }}</p>
          <p class="kpi-sub">{{ devicesInStock }} still in stock</p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">SIMs received</p>
          <p class="kpi-value">{{ p.sim_cards?.length ?? 0 }}</p>
          <p class="kpi-sub">{{ simsInStock }} still in stock</p>
        </div>
      </div>

      <section class="card form-grid" style="margin-bottom: 1.25rem">
        <div class="form-field"><label>PO #</label><p class="mono">{{ p.purchase_number }}</p></div>
        <div class="form-field"><label>Vendor</label><p>{{ p.vendor_name }}</p></div>
        <div class="form-field"><label>Reference</label><p>{{ p.reference || '—' }}</p></div>
        <div class="form-field"><label>Purchase date</label><p>{{ String(p.purchase_date ?? '').slice(0, 10) || '—' }}</p></div>
        <div class="form-field"><label>Warehouse</label><p>{{ p.warehouse?.name ?? '—' }}</p></div>
        <div class="form-field"><label>Received by</label><p>{{ p.creator?.name ?? '—' }}</p></div>
        <div v-if="p.notes" class="form-field" style="grid-column: 1 / -1"><label>Notes</label><p>{{ p.notes }}</p></div>
      </section>

      <h3 class="pd-h">Lines</h3>
      <section class="table-wrap" style="margin-bottom: 1.25rem">
        <table class="data-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Description</th>
              <th>Model / operator</th>
              <th class="align-right">Qty</th>
              <th class="align-right">Unit cost</th>
              <th class="align-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in p.lines ?? []" :key="l.id">
              <td><StatusBadge :status="l.item_type" /></td>
              <td>{{ l.description ?? '—' }}</td>
              <td>{{ l.item_type === 'sim' ? operatorLabel(l.model) : (l.model ?? '—') }}</td>
              <td class="align-right">{{ l.quantity }}</td>
              <td class="align-right"><MoneyText :value="l.unit_cost" /></td>
              <td class="align-right"><MoneyText :value="l.line_total" /></td>
            </tr>
            <tr v-if="!(p.lines ?? []).length"><td colspan="6" class="table-empty">No lines.</td></tr>
          </tbody>
        </table>
      </section>

      <div class="pd-split">
        <section>
          <h3 class="pd-h">Devices ({{ p.devices?.length ?? 0 }})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>IMEI</th><th>Model</th><th>Status</th><th>Client</th></tr>
              </thead>
              <tbody>
                <tr v-for="d in p.devices ?? []" :key="d.id">
                  <td><RouterLink class="doc-link" :to="`/devices/${d.id}`">{{ d.imei }}</RouterLink></td>
                  <td>{{ d.model ?? '—' }}</td>
                  <td>
                    <StatusBadge :status="d.status" />
                    <span v-if="d.is_demo" class="tag">demo</span>
                  </td>
                  <td>
                    <RouterLink v-if="d.client" class="link" :to="`/clients/${d.client.id}`">{{ d.client.name }}</RouterLink>
                    <span v-else>—</span>
                  </td>
                </tr>
                <tr v-if="!(p.devices ?? []).length"><td colspan="4" class="table-empty">No devices on this purchase.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h3 class="pd-h">SIM cards ({{ p.sim_cards?.length ?? 0 }})</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Mobile number</th><th>Operator</th><th>Status</th><th>Device</th></tr>
              </thead>
              <tbody>
                <tr v-for="s in p.sim_cards ?? []" :key="s.id">
                  <td><RouterLink class="doc-link" :to="`/inventory/sims/${s.id}`">{{ s.msisdn }}</RouterLink></td>
                  <td>{{ operatorLabel(s.operator) }}</td>
                  <td><StatusBadge :status="s.status" /></td>
                  <td>
                    <RouterLink v-if="s.device_id" class="link" :to="`/devices/${s.device_id}`">Device #{{ s.device_id }}</RouterLink>
                    <span v-else>—</span>
                  </td>
                </tr>
                <tr v-if="!(p.sim_cards ?? []).length"><td colspan="4" class="table-empty">No SIMs on this purchase.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>

    <ConfirmDialog
      :open="confirmOpen"
      title="Delete this purchase?"
      message="All devices and SIMs received on it will be removed from stock. This is only possible while none of them have been used."
      confirm-label="Delete purchase"
      cancel-label="Cancel"
      @confirm="remove"
      @cancel="confirmOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { SIM_OPERATORS } from '@/constants/options'
import type { Purchase } from '@/types/inventory'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canDestroy } = usePermissions()

const id = Number(route.params.id)
const p = ref<Purchase | null>(null)
const loading = ref(true)
const busy = ref(false)
const confirmOpen = ref(false)
const deleteError = ref('')

const devicesInStock = computed(() => (p.value?.devices ?? []).filter((d) => d.status === 'in_stock' && !d.client_id).length)
const simsInStock = computed(() => (p.value?.sim_cards ?? []).filter((s) => s.status === 'in_stock' && !s.device_id).length)

function operatorLabel(v: string | null | undefined) {
  return SIM_OPERATORS.find((o) => o.value === v)?.label ?? (v || '—')
}

function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

async function load() {
  loading.value = true
  try {
    p.value = await unwrapData<Purchase>(api.get(`/purchases/${id}`))
  } catch {
    p.value = null
  } finally {
    loading.value = false
  }
}

async function remove() {
  confirmOpen.value = false
  busy.value = true
  deleteError.value = ''
  try {
    await api.delete(`/purchases/${id}`)
    toast.push('Purchase deleted', 'success')
    router.push('/inventory')
  } catch (e) {
    deleteError.value = errMsg(e, 'Delete failed')
    toast.push(deleteError.value, 'error')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.pd-kpis {
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  margin-bottom: 1.25rem;
}
.kpi-sub {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}
.pd-h {
  font-size: 0.95rem;
  margin-bottom: 0.5rem;
}
.pd-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  align-items: start;
}
.doc-link {
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--brand-deep);
  text-decoration: none;
}
.doc-link:hover {
  text-decoration: underline;
}
.tag {
  margin-left: 0.35rem;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #E1251B;
}
@media (max-width: 960px) {
  .pd-split {
    grid-template-columns: 1fr;
  }
}
</style>
