<template>
  <div ref="root" class="omni" @focusin="open = true">
    <div class="omni__field">
      <svg class="omni__icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M8.5 14a5.5 5.5 0 1 1 0-11 5.5 5.5 0 0 1 0 11Zm7 3-3.2-3.2" /></svg>
      <input
        v-model="term"
        type="search"
        autocomplete="off"
        :disabled="!clientId"
        :placeholder="clientId ? 'Add item — product, IMEI, SIM or bundle' : 'Choose a client to start adding items'"
        aria-label="Search products, devices and bundles"
        @keydown.esc="open = false"
      />
    </div>

    <div v-if="open && clientId" class="omni__panel" role="listbox">
      <p v-if="loading" class="omni__note">Searching…</p>

      <section v-if="sellRows.length">
        <h4>Devices and bundles to sell</h4>
        <div v-for="d in sellRows" :key="`s${d.id}`" class="omni__row">
          <div class="omni__what">
            <span class="mono">{{ d.imei }}</span>
            <span class="muted">{{ d.model ?? 'Device' }}</span>
            <span v-if="d.sim_card" class="tag tag--bundle">Bundle · SIM {{ d.sim_card.msisdn }}</span>
            <span v-else class="tag">Device only</span>
            <span v-if="d.client_id === clientId" class="tag">Already assigned</span>
          </div>
          <div class="omni__acts">
            <button type="button" class="btn btn-secondary btn-sm" :aria-label="`Sell ${d.imei}`" @click="pick('sell', d)">Sell</button>
            <button type="button" class="btn btn-secondary btn-sm" :aria-label="`Monthly subscription only for ${d.imei}`" @click="pick('service', d)">Subscription only</button>
            <button type="button" class="btn btn-secondary btn-sm omni__strong" :aria-label="`Sell ${d.imei} with a monthly subscription`" @click="pick('sellAndSubscribe', d)">Sell + subscription</button>
          </div>
        </div>
      </section>

      <section v-if="serviceRows.length">
        <h4>This client's devices — add monthly service</h4>
        <button v-for="d in serviceRows" :key="`v${d.id}`" type="button" class="omni__row omni__row--btn" @click="pick('service', d)">
          <span class="omni__what">
            <span class="mono">{{ d.imei }}</span>
            <span class="muted">{{ d.model ?? 'Device' }}</span>
            <span v-if="d.sim_card" class="tag tag--bundle">Bundle · SIM {{ d.sim_card.msisdn }}</span>
            <span v-else class="tag">Device only</span>
          </span>
          <span class="omni__go" aria-hidden="true">Add service</span>
        </button>
      </section>

      <section v-if="productRows.length">
        <h4>Products and services</h4>
        <button v-for="p in productRows" :key="`p${p.id}`" type="button" class="omni__row omni__row--btn" @click="pickProduct(p)">
          <span class="omni__what">
            {{ p.name }}
            <span class="tag" :class="{ 'tag--service': p.is_recurring }">{{ p.is_recurring ? 'Monthly' : 'One-time' }}</span>
          </span>
          <MoneyText :value="p.unit_price" />
        </button>
      </section>

      <p v-if="!loading && !sellRows.length && !serviceRows.length && !productRows.length" class="omni__note">
        Nothing matches “{{ term }}”. Check the IMEI, or add a custom line below.
      </p>

      <footer>
        <button type="button" class="btn btn-ghost btn-sm" @click="emit('custom'); open = false">Add a custom line</button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MoneyText from '@/components/MoneyText.vue'
import type { DeviceLookup, ProductLite, TagDevice } from '@/types/invoiceBuilder'

const props = defineProps<{
  clientId: number
  products: ProductLite[]
  /** Device ids already sold on a line, so they are not offered twice. */
  soldIds: Set<number>
  /** Device ids already carrying a monthly service line. */
  serviceIds: Set<number>
  lookup: (term: string) => Promise<DeviceLookup>
}>()
const emit = defineEmits<{
  sell: [device: TagDevice]
  sellAndSubscribe: [device: TagDevice]
  service: [device: TagDevice]
  product: [product: ProductLite]
  custom: []
}>()

const root = ref<HTMLElement | null>(null)
const term = ref('')
const open = ref(false)
const loading = ref(false)
const found = ref<DeviceLookup>({ sell: [], service: [] })
let timer: ReturnType<typeof setTimeout> | undefined

const sellRows = computed(() => found.value.sell.filter((d) => !props.soldIds.has(d.id)))
const serviceRows = computed(() => found.value.service.filter((d) => !props.serviceIds.has(d.id)))
const productRows = computed(() => {
  const q = term.value.trim().toLowerCase()
  return props.products.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 8)
})

async function run() {
  if (!props.clientId) return
  loading.value = true
  try {
    found.value = await props.lookup(term.value)
  } catch {
    found.value = { sell: [], service: [] }
  } finally {
    loading.value = false
  }
}

function pick(action: 'sell' | 'sellAndSubscribe' | 'service', d: TagDevice) {
  if (action === 'sell') emit('sell', d)
  else if (action === 'sellAndSubscribe') emit('sellAndSubscribe', d)
  else emit('service', d)
  term.value = ''
  open.value = false
}
function pickProduct(p: ProductLite) {
  emit('product', p)
  term.value = ''
  open.value = false
}

watch(term, () => {
  clearTimeout(timer)
  timer = setTimeout(run, 250)
})
watch(() => props.clientId, () => {
  term.value = ''
  found.value = { sell: [], service: [] }
  void run()
})
watch(open, (v) => v && void run())

function outside(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('mousedown', outside))
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', outside)
  clearTimeout(timer)
})
</script>

<style scoped>
.omni {
  position: relative;
}
.omni__field {
  position: relative;
}
.omni__icon {
  position: absolute;
  left: 0.9rem;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  pointer-events: none;
}
.omni__field input {
  width: 100%;
  padding: 0.85rem 1rem 0.85rem 2.7rem;
  font-size: 1rem;
  border: 1.5px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
}
.omni__field input:focus-visible {
  outline: none;
  border-color: var(--brand);
  box-shadow: 0 0 0 3px var(--brand-soft);
}
.omni__panel {
  position: absolute;
  z-index: 20;
  left: 0;
  right: 0;
  margin-top: 0.35rem;
  max-height: 440px;
  overflow-y: auto;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-lg);
}
.omni__panel section {
  padding: 0.35rem 0.4rem 0.5rem;
  border-bottom: 1px solid var(--color-border-soft);
}
.omni__panel h4 {
  margin: 0;
  padding: 0.5rem 0.55rem 0.3rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
}
.omni__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  width: 100%;
  padding: 0.45rem 0.55rem;
  border-radius: var(--radius-sm);
}
.omni__row--btn {
  border: none;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.omni__row:hover {
  background: var(--color-bg);
}
.omni__what {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
  min-width: 0;
}
.omni__acts {
  display: flex;
  gap: 0.4rem;
}
.omni__strong {
  border-color: var(--ink);
  font-weight: 600;
}
.omni__go {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--brand);
}
.omni__note {
  margin: 0;
  padding: 0.8rem 1rem;
  font-size: 0.88rem;
  color: var(--color-text-muted);
}
.omni__panel footer {
  padding: 0.4rem 0.6rem;
}
.tag {
  font-size: 0.74rem;
  padding: 0.08rem 0.5rem;
  border-radius: 999px;
  background: var(--fb-gray);
  color: var(--color-text-muted);
}
.tag--bundle {
  background: var(--online-soft);
  color: #17703f;
}
.tag--service {
  background: var(--brand-soft);
  color: var(--brand-deep);
}
</style>
