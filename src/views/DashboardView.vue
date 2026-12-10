<template>
  <div class="page">
    <PageHeader title="Dashboard" subtitle="Fleet, billing, and support at a glance" />

    <div v-if="store.loading" class="card">Loading dashboard…</div>

    <template v-else-if="store.summary">
      <section class="card-grid">
        <article class="card kpi-card">
          <p class="kpi-label">Clients</p>
          <p class="kpi-value">{{ store.summary.kpis.clients_total }}</p>
        </article>
        <article class="card kpi-card kpi-card--green">
          <p class="kpi-label">Active customers</p>
          <p class="kpi-value">{{ store.summary.kpis.active_customers }}</p>
        </article>
        <article class="card kpi-card">
          <p class="kpi-label">Revenue (MTD)</p>
          <p class="kpi-value"><MoneyText :value="store.summary.kpis.revenue_mtd" /></p>
        </article>
        <article class="card kpi-card kpi-card--red">
          <p class="kpi-label">Overdue invoices</p>
          <p class="kpi-value">{{ store.summary.kpis.overdue_invoices }}</p>
        </article>
        <article class="card kpi-card kpi-card--dark">
          <p class="kpi-label">Open tickets</p>
          <p class="kpi-value">{{ store.summary.kpis.open_tickets }}</p>
        </article>
      </section>

      <section class="card" style="margin-bottom: 1.25rem">
        <h2>Pipeline</h2>
        <div class="pipeline-board" style="margin-top: 1rem">
          <article v-for="col in store.summary.pipeline" :key="col.life_stage" class="pipeline-column">
            <h3>{{ col.label }} <small>({{ col.count }})</small></h3>
            <RouterLink
              v-for="c in col.clients ?? []"
              :key="c.id"
              :to="`/clients/${c.id}`"
              class="pipeline-card"
            >
              {{ c.name }}
            </RouterLink>
          </article>
        </div>
      </section>

      <section class="card">
        <h2>Overdue invoices</h2>
        <DataTable :columns="overdueCols" :rows="overdueRows" empty-text="No overdue invoices.">
          <template #cell-amount_due="{ value }">
            <MoneyText :value="value as number" />
          </template>
        </DataTable>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useDashboardStore } from '@/stores/dashboard'
import PageHeader from '@/components/PageHeader.vue'
import MoneyText from '@/components/MoneyText.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
const store = useDashboardStore()

const overdueCols: DataTableColumn[] = [
  { key: 'invoice_number', label: 'Invoice' },
  { key: 'client_name', label: 'Client' },
  { key: 'due_date', label: 'Due' },
  { key: 'amount_due', label: 'Due amount', align: 'right' },
]

const overdueRows = computed(() =>
  (store.summary?.overdue ?? []).map((row) => ({ ...row }) as Record<string, unknown>),
)

onMounted(() => {
  store.fetchSummary().catch(() => {
    store.summary = {
      kpis: {
        clients_total: 0,
        active_customers: 0,
        revenue_mtd: 0,
        pipeline_value: 0,
        overdue_invoices: 0,
        open_tickets: 0,
      },
      pipeline: [],
      overdue: [],
    }
  })
})
</script>
