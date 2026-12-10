<template>
  <div class="page">
    <PageHeader title="Reports" subtitle="Filter a register, then export the full result as CSV">
      <template #actions>
        <button type="button" class="btn btn-primary" :disabled="exporting || !selected" @click="exportCsv">
          {{ exporting ? 'Exporting…' : 'Export CSV' }}
        </button>
      </template>
    </PageHeader>

    <form class="toolbar filters" @submit.prevent="run">
      <label>
        Report
        <select v-model="selected" required>
          <option v-for="item in catalog" :key="item.key" :value="item.key">{{ item.name }}</option>
        </select>
      </label>
      <label>
        From
        <input v-model="filters.date_from" type="date" />
      </label>
      <label>
        To
        <input v-model="filters.date_to" type="date" />
      </label>
      <label>
        Category
        <select v-model="filters.category">
          <option value="">Any</option>
          <option value="personal">Personal</option>
          <option value="corporate">Corporate</option>
          <option value="distributor">Distributor</option>
        </select>
      </label>
      <label>
        Billing
        <select v-model="filters.billing_mode">
          <option value="">Any</option>
          <option value="prepaid">Prepaid</option>
          <option value="postpaid">Postpaid</option>
        </select>
      </label>
      <label>
        Status
        <input v-model="filters.status" placeholder="paid, open, active…" />
      </label>
      <button class="btn btn-secondary" type="submit" :disabled="loading">{{ loading ? 'Loading…' : 'Run' }}</button>
    </form>

    <p v-if="description" class="hint">{{ description }}</p>
    <p v-if="error" class="alert alert-error">{{ error }}</p>

    <section v-if="report" class="card">
      <p class="totals">
        <span v-for="(value, label) in report.totals" :key="label">{{ label }}: {{ value }}</span>
        <span v-if="report.truncated">Showing 500 of {{ report.total_rows }}. Export includes every row.</span>
      </p>
      <div class="table-wrap table-wrap--inline">
        <table>
          <thead>
            <tr>
              <th v-for="column in report.columns" :key="column">{{ column }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, index) in report.rows" :key="index">
              <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td>
            </tr>
            <tr v-if="!report.rows.length">
              <td :colspan="report.columns.length">No rows for these filters.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import api, { unwrapData } from '@/api/client'
import { downloadCsv } from '@/api/download'
import PageHeader from '@/components/PageHeader.vue'

interface CatalogItem {
  key: string
  name: string
  description: string
}

interface ReportTable {
  key: string
  title: string
  columns: string[]
  rows: string[][]
  totals: Record<string, string | number>
  total_rows?: number
  truncated?: boolean
}

const catalog = ref<CatalogItem[]>([])
const selected = ref('')
const loading = ref(false)
const exporting = ref(false)
const error = ref('')
const report = ref<ReportTable | null>(null)
const filters = reactive({
  date_from: '',
  date_to: '',
  category: '',
  billing_mode: '',
  status: '',
})

const description = computed(() => catalog.value.find((item) => item.key === selected.value)?.description ?? '')

function queryString() {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value)
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

async function run() {
  if (!selected.value) return
  loading.value = true
  error.value = ''
  try {
    report.value = await unwrapData<ReportTable>(api.get(`/reports/${selected.value}${queryString()}`))
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Could not run the report'
  } finally {
    loading.value = false
  }
}

async function exportCsv() {
  if (!selected.value) return
  exporting.value = true
  error.value = ''
  try {
    await downloadCsv(`/reports/${selected.value}/export${queryString()}`, `mytrack-${selected.value}.csv`)
  } catch {
    error.value = 'Export failed'
  } finally {
    exporting.value = false
  }
}

watch(selected, () => {
  report.value = null
})

onMounted(async () => {
  catalog.value = await unwrapData<CatalogItem[]>(api.get('/reports'))
  selected.value = catalog.value[0]?.key ?? ''
  if (selected.value) await run()
})
</script>

<style scoped>
.hint { color: var(--color-text-muted); margin-bottom: 0.75rem; font-size: 0.92rem; }
.totals { display: flex; flex-wrap: wrap; gap: 1rem; margin-bottom: 0.75rem; font-size: 0.88rem; color: var(--color-text-muted); }
.totals span { font-weight: 600; color: var(--color-text); }
</style>
