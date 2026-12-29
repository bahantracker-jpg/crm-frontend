<template>
  <article class="lc" :class="`lc--${line.kind}`">
    <header class="lc__head">
      <span class="lc__kind">{{ kindLabel }}</span>
      <input v-model="line.description" class="lc__desc" required placeholder="Description" :aria-label="`Description, line ${index + 1}`" />
      <button type="button" class="lc__x" :aria-label="`Remove line ${index + 1}`" @click="emit('remove')">×</button>
    </header>

    <div v-if="line.kind !== 'custom'" class="lc__tags">
      <span v-for="d in line.devices" :key="d.id" class="chip">
        <span class="mono">{{ d.imei }}</span>
        <span class="chip__sub">{{ d.sim_card ? `Bundle · SIM ${d.sim_card.msisdn}` : (d.model ?? 'Device only') }}</span>
        <button type="button" :aria-label="`Untag ${d.imei}`" @click="untag(d.id)">×</button>
      </span>

      <div class="lc__add">
        <button v-if="!adding" type="button" class="btn btn-ghost btn-sm" @click="startAdding">
          {{ line.devices.length ? '+ Another IMEI' : '+ Tag IMEI / bundle' }}
        </button>
        <div v-else class="lc__find">
          <input ref="findInput" v-model="term" type="search" placeholder="IMEI, model or SIM number" @keydown.esc="adding = false" />
          <div class="lc__results">
            <p v-if="finding" class="note">Searching…</p>
            <p v-else-if="!options.length" class="note">No device found.</p>
            <button v-for="d in options" v-else :key="d.id" type="button" class="lc__opt" @click="tag(d)">
              <span class="mono">{{ d.imei }}</span>
              <span class="muted">{{ d.model ?? 'Device' }}</span>
              <span v-if="d.sim_card" class="chip__sub">Bundle · SIM {{ d.sim_card.msisdn }}</span>
            </button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="adding = false">Close</button>
        </div>
      </div>

      <p v-if="line.kind === 'service' && !line.devices.length" class="warn">Tag the IMEI — a monthly service is always tied to a device.</p>
    </div>

    <div class="lc__nums">
      <label class="num">
        <span>{{ line.kind === 'service' ? 'Price / month' : 'Price' }}</span>
        <input v-model.number="line.unit_price" type="number" min="0" step="0.01" />
      </label>
      <label class="num num--s">
        <span>Qty</span>
        <input v-if="!qtyLocked" v-model.number="line.quantity" type="number" min="0" step="0.01" />
        <b v-else class="num__fixed" :title="'One per tagged IMEI'">{{ line.devices.length }}</b>
      </label>
      <label v-if="line.kind === 'service'" class="num num--s">
        <span>Months</span>
        <input v-model.number="line.months" type="number" min="1" />
      </label>
      <button type="button" class="lc__more" :aria-expanded="extras" @click="extras = !extras">
        {{ extras || line.row_discount || line.vat_rate ? 'Hide' : 'Discount & VAT' }}
      </button>
      <div class="lc__total"><MoneyText :value="total" /></div>
    </div>

    <div v-if="extras || line.row_discount || line.vat_rate" class="lc__nums lc__nums--extra">
      <label class="num"><span>Discount</span><input v-model.number="line.row_discount" type="number" min="0" step="0.01" /></label>
      <label class="num num--s"><span>VAT %</span><input v-model.number="line.vat_rate" type="number" min="0" step="0.01" /></label>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import MoneyText from '@/components/MoneyText.vue'
import type { BuilderLine, DeviceLookup, TagDevice } from '@/types/invoiceBuilder'

const props = defineProps<{
  line: BuilderLine
  index: number
  total: number
  lookup: (term: string) => Promise<DeviceLookup>
  /** Devices sold on other lines of this invoice — they can get a service line before they are paid for. */
  pool: TagDevice[]
}>()
const emit = defineEmits<{ remove: [] }>()

const extras = ref(false)
const adding = ref(false)
const term = ref('')
const finding = ref(false)
const found = ref<TagDevice[]>([])
const findInput = ref<HTMLInputElement | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

const kindLabel = computed(() =>
  props.line.kind === 'device' ? 'Device sale · one-time' : props.line.kind === 'service' ? 'Monthly service' : 'Other charge · one-time',
)
const qtyLocked = computed(() => props.line.kind !== 'custom' && props.line.devices.length > 0)
const options = computed(() => {
  const have = new Set(props.line.devices.map((d) => d.id))
  return found.value.filter((d) => !have.has(d.id))
})

watch(
  () => props.line.devices.length,
  (n) => {
    if (props.line.kind !== 'custom' && n > 0) props.line.quantity = n
  },
)

function tag(d: TagDevice) {
  props.line.devices.push(d)
  adding.value = false
  term.value = ''
}
function untag(id: number) {
  props.line.devices = props.line.devices.filter((d) => d.id !== id)
}

async function search() {
  finding.value = true
  try {
    const r = await props.lookup(term.value)
    if (props.line.kind === 'device') {
      found.value = r.sell
    } else {
      const q = term.value.trim().toLowerCase()
      const extra = props.pool.filter((d) => !q || d.imei.includes(q) || (d.model ?? '').toLowerCase().includes(q))
      const map = new Map<number, TagDevice>()
      for (const d of [...r.service, ...extra]) map.set(d.id, d)
      found.value = [...map.values()]
    }
  } catch {
    found.value = []
  } finally {
    finding.value = false
  }
}
async function startAdding() {
  adding.value = true
  void search()
  await nextTick()
  findInput.value?.focus()
}
watch(term, () => {
  clearTimeout(timer)
  timer = setTimeout(search, 250)
})
</script>

<style scoped>
.lc {
  position: relative;
  padding: 0.85rem 1rem 0.9rem 1.15rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
}
.lc::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.6rem;
  bottom: 0.6rem;
  width: 3px;
  border-radius: 3px;
  background: var(--color-border);
}
.lc--device::before {
  background: var(--ink);
}
.lc--service::before {
  background: var(--brand);
}
.lc__head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.lc__kind {
  flex: none;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  min-width: 9.5rem;
}
.lc__desc {
  flex: 1;
  min-width: 0;
  font-family: var(--font-display);
  font-weight: 500;
  font-size: 1rem;
  border-color: transparent;
  background: transparent;
  padding-inline: 0.35rem;
}
.lc__desc:hover,
.lc__desc:focus-visible {
  border-color: var(--color-border);
  background: var(--color-surface);
}
.lc__x {
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted);
  font-size: 1.2rem;
  line-height: 1;
  cursor: pointer;
}
.lc__x:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.lc__tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  margin: 0.55rem 0 0.2rem 9.5rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.2rem 0.3rem 0.2rem 0.65rem;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  font-size: 0.85rem;
  background: var(--color-bg);
}
.chip__sub {
  font-size: 0.78rem;
  color: #17703f;
}
.chip button {
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
  color: var(--color-text-muted);
}
.chip button:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.lc__find {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.lc__results {
  min-width: 280px;
  max-height: 180px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}
.lc__opt {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  flex-wrap: wrap;
  width: 100%;
  padding: 0.4rem 0.6rem;
  border: none;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.lc__opt:hover {
  background: var(--color-bg);
}
.note {
  margin: 0;
  padding: 0.5rem 0.65rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.warn {
  flex-basis: 100%;
  margin: 0;
  font-size: 0.84rem;
  color: var(--brand-deep);
}
.lc__nums {
  display: flex;
  align-items: flex-end;
  gap: 0.85rem;
  margin: 0.6rem 0 0 9.5rem;
}
.lc__nums--extra {
  margin-top: 0.5rem;
}
.num {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}
.num input {
  height: 2.4rem;
  width: 8rem;
  font-family: var(--font-mono);
  text-align: right;
}
.num--s input,
.num--s .num__fixed {
  width: 4.5rem;
}
.num__fixed {
  box-sizing: border-box;
  height: 2.4rem;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 0 0.6rem;
  border: 1px solid transparent;
  font-family: var(--font-mono);
  font-size: 1rem;
  color: var(--color-text);
}
.lc__more {
  border: none;
  background: transparent;
  height: 2.4rem;
  padding: 0;
  font: inherit;
  font-size: 0.82rem;
  color: var(--color-text-muted);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.lc__more:hover {
  color: var(--brand);
}
.lc__total {
  margin-left: auto;
  display: flex;
  align-items: center;
  height: 2.4rem;
  font-family: var(--font-mono);
  font-size: 1.1rem;
  font-weight: 600;
}
@media (max-width: 720px) {
  .lc__kind {
    min-width: 0;
  }
  .lc__tags,
  .lc__nums {
    margin-left: 0;
  }
  .lc__nums {
    flex-wrap: wrap;
  }
}
</style>
