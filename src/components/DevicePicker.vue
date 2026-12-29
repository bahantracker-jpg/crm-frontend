<template>
  <div class="dpick">
    <div v-if="selected" class="dpick__chosen">
      <div>
        <span class="mono">{{ selected.imei }}</span>
        <span v-if="selected.model" class="muted"> · {{ selected.model }}</span>
        <span v-if="selected.sim_card" class="dpick__sim"> · SIM {{ selected.sim_card.msisdn }}</span>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" :disabled="disabled" @click="clear">Change</button>
    </div>

    <template v-else>
      <input
        v-model="term"
        type="search"
        autocomplete="off"
        :placeholder="disabled ? 'Select a client first' : 'Search IMEI, model or SIM number…'"
        :disabled="disabled"
        @focus="open = true"
      />
      <div v-if="open && !disabled" class="dpick__list">
        <p v-if="loading" class="dpick__note">Searching…</p>
        <p v-else-if="!options.length" class="dpick__note">No device found for this client.</p>
        <button v-for="d in options" v-else :key="d.id" type="button" class="dpick__opt" @click="choose(d)">
          <span class="mono">{{ d.imei }}</span>
          <span class="muted">{{ d.model ?? 'Device' }}</span>
          <span v-if="d.sim_card" class="dpick__sim">SIM {{ d.sim_card.msisdn }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import api from '@/api/client'

export type PickerDevice = {
  id: number
  imei: string
  model?: string | null
  sim_card?: { id: number; msisdn: string } | null
}

const props = defineProps<{
  modelValue: number | ''
  clientId: number | ''
  /** Device already chosen elsewhere (edit form) so it can be shown before any search. */
  initial?: PickerDevice | null
  disabled?: boolean
}>()
const emit = defineEmits<{
  'update:modelValue': [value: number | '']
  select: [device: PickerDevice | null]
}>()

const term = ref('')
const open = ref(false)
const loading = ref(false)
const options = ref<PickerDevice[]>([])
const selected = ref<PickerDevice | null>(props.initial ?? null)
let timer: ReturnType<typeof setTimeout> | undefined
let seq = 0

async function search() {
  if (!props.clientId) {
    options.value = []
    return
  }
  const mine = ++seq
  loading.value = true
  try {
    const q = term.value.trim()
    const res = await api.get<{ data: PickerDevice[] | { data?: PickerDevice[] } }>('/devices', {
      params: { client_id: props.clientId, per_page: 20, ...(q ? { search: q } : {}) },
    })
    if (mine !== seq) return
    const d = res.data.data
    options.value = Array.isArray(d) ? d : (d.data ?? [])
  } catch {
    if (mine === seq) options.value = []
  } finally {
    if (mine === seq) loading.value = false
  }
}

function choose(d: PickerDevice) {
  selected.value = d
  open.value = false
  term.value = ''
  emit('update:modelValue', d.id)
  emit('select', d)
}
function clear() {
  selected.value = null
  emit('update:modelValue', '')
  emit('select', null)
  void search()
}

watch(term, () => {
  clearTimeout(timer)
  timer = setTimeout(search, 250)
})
watch(
  () => props.clientId,
  () => {
    selected.value = null
    term.value = ''
    options.value = []
    if (props.clientId) void search()
  },
)
watch(
  () => props.modelValue,
  (v) => {
    if (v === '' && selected.value) selected.value = null
  },
)
watch(
  () => props.initial,
  (d) => {
    if (d && !selected.value) selected.value = d
  },
)
if (props.clientId && !selected.value) void search()
onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.dpick {
  position: relative;
}
.dpick input[type='search'] {
  width: 100%;
}
.dpick__chosen {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.4rem 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}
.dpick__list {
  margin-top: 0.3rem;
  max-height: 220px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface);
}
.dpick__opt {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  width: 100%;
  text-align: left;
  padding: 0.45rem 0.65rem;
  border: none;
  background: transparent;
  font: inherit;
  cursor: pointer;
}
.dpick__opt:hover {
  background: var(--color-surface-alt, #f4f4f5);
}
.dpick__note {
  margin: 0;
  padding: 0.55rem 0.65rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.dpick__sim {
  font-size: 0.8rem;
  color: #1b6b32;
}
</style>
