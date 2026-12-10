<template>
  <div class="page">
    <PageHeader :title="`SIM ${sim?.msisdn ?? ''}`" :subtitle="sim ? `${operatorLabel(sim.operator)}${sim.plan ? ' · ' + sim.plan : ''}` : 'SIM card'">
      <template #actions>
        <button v-if="sim && canEdit('inventory.stock')" type="button" class="btn btn-primary" @click="openRecharge">Recharge</button>
        <button v-if="sim && canEdit('inventory.stock')" type="button" class="btn btn-secondary" @click="openEdit">Edit</button>
        <button v-if="sim && deletable && canDestroy('inventory.stock')" type="button" class="btn btn-ghost btn-danger" :disabled="busy" @click="confirmDelete = true">Delete</button>
        <RouterLink class="btn btn-secondary" to="/inventory?tab=sims">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>
    <div v-else-if="!sim" class="card table-empty">SIM card not found.</div>

    <template v-else>
      <div class="card-grid sd-kpis">
        <div class="card kpi-card">
          <p class="kpi-label">Status</p>
          <p style="margin-top: 0.35rem"><StatusBadge :status="sim.status" /></p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Monthly cost</p>
          <p class="kpi-value"><MoneyText :value="sim.monthly_cost ?? 0" /></p>
        </div>
        <div class="card kpi-card kpi-card--dark">
          <p class="kpi-label">Total recharged</p>
          <p class="kpi-value"><MoneyText :value="sim.total_recharged" /></p>
        </div>
        <div class="card kpi-card">
          <p class="kpi-label">Last recharge</p>
          <p class="kpi-value kpi-value--sm">{{ dateOnly(sim.last_recharged_at) }}</p>
        </div>
      </div>

      <section class="card form-grid" style="margin-bottom: 1.25rem">
        <div class="form-field"><label>Mobile number</label><p class="mono">{{ sim.msisdn }}</p></div>
        <div class="form-field"><label>ICCID</label><p class="mono">{{ sim.iccid || '—' }}</p></div>
        <div class="form-field"><label>Operator</label><p>{{ operatorLabel(sim.operator) }}</p></div>
        <div class="form-field"><label>Plan</label><p>{{ sim.plan || '—' }}</p></div>
        <div class="form-field"><label>Unit cost</label><p><MoneyText :value="sim.unit_cost ?? 0" /></p></div>
        <div class="form-field"><label>Activated</label><p>{{ dateOnly(sim.activated_at) }}</p></div>
        <div class="form-field">
          <label>Current device</label>
          <p>
            <RouterLink v-if="sim.device" class="doc-link" :to="`/devices/${sim.device.id}`">{{ sim.device.imei }}</RouterLink>
            <span v-else>Not in a device</span>
            <span v-if="sim.device?.client" class="sub">{{ sim.device.client.name }}</span>
          </p>
        </div>
        <div class="form-field">
          <label>Purchase</label>
          <p>
            <RouterLink v-if="sim.purchase" class="link" :to="`/inventory/purchases/${sim.purchase.id}`">{{ sim.purchase.purchase_number }}</RouterLink>
            <span v-else>Added manually</span>
          </p>
        </div>
        <div v-if="canEdit('inventory.stock')" class="form-field">
          <label>Change status</label>
          <select
            class="status-select"
            :value="sim.status"
            :disabled="busy || !!sim.device_id"
            :title="sim.device_id ? 'Remove the SIM from its device first' : ''"
            @change="setStatus(($event.target as HTMLSelectElement).value)"
          >
            <option value="in_use" disabled>In use</option>
            <option value="in_stock">In stock</option>
            <option value="suspended">Suspended</option>
            <option value="retired">Retired</option>
          </select>
          <small v-if="sim.device_id" class="muted">Remove it from the device to change status.</small>
        </div>
        <div v-if="sim.notes" class="form-field" style="grid-column: 1 / -1"><label>Notes</label><p>{{ sim.notes }}</p></div>
      </section>

      <div class="sd-split">
        <section>
          <h3 class="sd-h">Recharges</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Date</th><th class="align-right">Amount</th><th>Reference</th><th>Note</th><th>By</th></tr>
              </thead>
              <tbody>
                <tr v-for="r in sim.recharges" :key="r.id">
                  <td>{{ dateOnly(r.recharged_on) }}</td>
                  <td class="align-right"><MoneyText :value="r.amount" /></td>
                  <td>{{ r.reference || '—' }}</td>
                  <td>{{ r.note || '—' }}</td>
                  <td>{{ r.creator?.name ?? '—' }}</td>
                </tr>
                <tr v-if="!sim.recharges.length"><td colspan="5" class="table-empty">No recharges recorded.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h3 class="sd-h">Device history</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Device</th><th>Attached</th><th>Removed</th><th>Reason</th></tr>
              </thead>
              <tbody>
                <tr v-for="a in sim.assignments" :key="a.id">
                  <td>
                    <RouterLink v-if="a.device" class="doc-link" :to="`/devices/${a.device.id}`">{{ a.device.imei }}</RouterLink>
                    <span v-else>#{{ a.device_id }}</span>
                  </td>
                  <td>{{ dateTime(a.attached_at) }}</td>
                  <td>{{ a.detached_at ? dateTime(a.detached_at) : 'Current' }}</td>
                  <td>{{ a.detach_reason ?? '—' }}</td>
                </tr>
                <tr v-if="!sim.assignments.length"><td colspan="4" class="table-empty">Never used in a device.</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>

    <Teleport to="body">
      <div v-if="editModal" class="modal-backdrop" @click.self="editModal = false">
        <form class="modal-panel" @submit.prevent="saveEdit">
          <h2>Edit SIM</h2>
          <div class="form-field">
            <label>ICCID</label>
            <input v-model="editForm.iccid" maxlength="32" />
          </div>
          <div class="form-field">
            <label>Plan</label>
            <input v-model="editForm.plan" maxlength="100" />
          </div>
          <div class="form-field">
            <label>Monthly cost</label>
            <input v-model.number="editForm.monthly_cost" type="number" min="0" step="0.01" />
          </div>
          <div class="form-field">
            <label>Notes</label>
            <textarea v-model="editForm.notes" rows="3" />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="editModal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Save</button>
          </div>
        </form>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="rechargeModal" class="modal-backdrop" @click.self="rechargeModal = false">
        <form class="modal-panel" @submit.prevent="saveRecharge">
          <h2>Record recharge</h2>
          <p class="muted">{{ sim?.msisdn }} — {{ operatorLabel(sim?.operator) }}</p>
          <div class="form-field">
            <label>Amount *</label>
            <input v-model.number="rechargeForm.amount" type="number" min="1" max="100000" step="0.01" required />
          </div>
          <div class="form-field">
            <label>Date *</label>
            <input v-model="rechargeForm.recharged_on" type="date" :max="today" required />
          </div>
          <div class="form-field">
            <label>Reference</label>
            <input v-model="rechargeForm.reference" maxlength="100" placeholder="Transaction ID" />
          </div>
          <div class="form-field">
            <label>Note</label>
            <input v-model="rechargeForm.note" maxlength="255" />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="rechargeModal = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Save</button>
          </div>
        </form>
      </div>
    </Teleport>

    <ConfirmDialog
      :open="confirmDelete"
      title="Delete this SIM?"
      message="Only SIMs that were never used in a device can be deleted."
      confirm-label="Delete SIM"
      cancel-label="Cancel"
      @confirm="remove"
      @cancel="confirmDelete = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'
import { SIM_OPERATORS } from '@/constants/options'
import type { SimCardDetail } from '@/types/inventory'

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canEdit, canDestroy } = usePermissions()

const id = Number(route.params.id)
const sim = ref<SimCardDetail | null>(null)
const loading = ref(true)
const busy = ref(false)
const today = new Date().toISOString().slice(0, 10)

const deletable = computed(() => !!sim.value && !sim.value.device_id && !sim.value.assignments.length)

function operatorLabel(v: string | null | undefined) {
  return SIM_OPERATORS.find((o) => o.value === v)?.label ?? (v || '—')
}
function dateOnly(v?: string | null) {
  return v ? v.slice(0, 10) : '—'
}
function dateTime(v?: string | null) {
  return v ? v.replace('T', ' ').slice(0, 16) : '—'
}
function errMsg(e: unknown, fallback: string) {
  return (e as { response?: { data?: { message?: string } } }).response?.data?.message ?? fallback
}

async function load() {
  loading.value = true
  try {
    sim.value = await unwrapData<SimCardDetail>(api.get(`/sim-cards/${id}`))
  } catch {
    sim.value = null
  } finally {
    loading.value = false
  }
}

async function setStatus(status: string) {
  if (!sim.value || status === sim.value.status) return
  if (status === 'retired' && !confirm('Retire this SIM? It will no longer be offered for pairing.')) {
    await load()
    return
  }
  busy.value = true
  try {
    await api.post(`/sim-cards/${id}/status`, { status })
    toast.push(`SIM marked ${status.replace('_', ' ')}`, 'success')
  } catch (e) {
    toast.push(errMsg(e, 'Status update failed'), 'error')
  } finally {
    busy.value = false
    await load()
  }
}

// ── Edit ──
const editModal = ref(false)
const editForm = reactive({ iccid: '', plan: '', monthly_cost: null as number | null, notes: '' })
function openEdit() {
  if (!sim.value) return
  editForm.iccid = sim.value.iccid ?? ''
  editForm.plan = sim.value.plan ?? ''
  editForm.monthly_cost = sim.value.monthly_cost !== null && sim.value.monthly_cost !== undefined ? Number(sim.value.monthly_cost) : null
  editForm.notes = sim.value.notes ?? ''
  editModal.value = true
}
async function saveEdit() {
  busy.value = true
  try {
    const mc = editForm.monthly_cost as unknown
    await api.patch(`/sim-cards/${id}`, {
      iccid: editForm.iccid.trim() || null,
      plan: editForm.plan.trim() || null,
      monthly_cost: mc === null || mc === '' ? null : Number(mc),
      notes: editForm.notes.trim() || null,
    })
    toast.push('SIM updated', 'success')
    editModal.value = false
    await load()
  } catch (e) {
    toast.push(errMsg(e, 'Update failed'), 'error')
  } finally {
    busy.value = false
  }
}

// ── Recharge ──
const rechargeModal = ref(false)
const rechargeForm = reactive({ amount: null as number | null, recharged_on: today, reference: '', note: '' })
function openRecharge() {
  Object.assign(rechargeForm, { amount: null, recharged_on: today, reference: '', note: '' })
  rechargeModal.value = true
}
async function saveRecharge() {
  busy.value = true
  try {
    await api.post(`/sim-cards/${id}/recharge`, {
      amount: Number(rechargeForm.amount),
      recharged_on: rechargeForm.recharged_on,
      reference: rechargeForm.reference.trim() || null,
      note: rechargeForm.note.trim() || null,
    })
    toast.push('Recharge recorded', 'success')
    rechargeModal.value = false
    await load()
  } catch (e) {
    toast.push(errMsg(e, 'Recharge failed'), 'error')
  } finally {
    busy.value = false
  }
}

// ── Delete ──
const confirmDelete = ref(false)
async function remove() {
  confirmDelete.value = false
  busy.value = true
  try {
    await api.delete(`/sim-cards/${id}`)
    toast.push('SIM deleted', 'success')
    router.push('/inventory?tab=sims')
  } catch (e) {
    toast.push(errMsg(e, 'Delete failed'), 'error')
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.sd-kpis {
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  margin-bottom: 1.25rem;
}
.kpi-value--sm {
  font-size: 1.05rem;
}
.sd-h {
  font-size: 0.95rem;
  margin-bottom: 0.5rem;
}
.sd-split {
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
.sub {
  display: block;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
.muted {
  color: var(--color-text-muted);
  font-size: 0.82rem;
}
.status-select {
  padding: 0.4rem 0.55rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font: inherit;
  background: #fff;
}
.modal-panel textarea {
  width: 100%;
  font: inherit;
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}
@media (max-width: 960px) {
  .sd-split {
    grid-template-columns: 1fr;
  }
}
</style>
