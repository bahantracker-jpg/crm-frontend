<template>
  <div class="page">
    <PageHeader title="Campaigns" subtitle="Bulk SMS and e-mail to client segments">
      <template #actions>
        <RouterLink v-if="canCreate('campaign.campaigns')" class="btn btn-primary" to="/campaigns/new">New campaign</RouterLink>
      </template>
    </PageHeader>

    <div class="card-grid cmp-kpis">
      <div class="card kpi-card kpi-card--dark">
        <p class="kpi-label">Campaigns</p>
        <p class="kpi-value">{{ q.meta.value.total }}</p>
        <p class="kpi-sub">matching filters</p>
      </div>
      <div class="card kpi-card">
        <p class="kpi-label">Drafts / scheduled</p>
        <p class="kpi-value">{{ kpi.drafts }} / {{ kpi.scheduled }}</p>
        <p class="kpi-sub">on this page</p>
      </div>
      <div class="card kpi-card kpi-card--green">
        <p class="kpi-label">Messages sent</p>
        <p class="kpi-value">{{ kpi.sent.toLocaleString() }}</p>
        <p class="kpi-sub">on this page</p>
      </div>
      <div class="card kpi-card kpi-card--red">
        <p class="kpi-label">Failed</p>
        <p class="kpi-value">{{ kpi.failed.toLocaleString() }}</p>
        <p class="kpi-sub">on this page</p>
      </div>
    </div>

    <FilterBar :fields="filterFields" :model="q.filters" :active="q.hasActiveFilters()" :total="q.meta.value.total" @reset="q.reset()" />

    <DataTable :columns="columns" :rows="rows" :loading="q.loading.value" empty-text="No campaigns yet.">
      <template #cell-name="{ row }">
        <RouterLink class="cmp-link" :to="`/campaigns/${r(row).id}`">{{ r(row).name }}</RouterLink>
        <span v-if="r(row).channel === 'email' && r(row).subject" class="cmp-sub">{{ r(row).subject }}</span>
      </template>
      <template #cell-channel="{ row }">
        <span class="chan-badge" :class="`chan-badge--${r(row).channel}`">{{ r(row).channel === 'sms' ? 'SMS' : 'E-mail' }}</span>
      </template>
      <template #cell-audience="{ row }">
        <span class="cmp-aud">{{ r(row).audience || 'All clients' }}</span>
      </template>
      <template #cell-status="{ row }">
        <StatusBadge :status="badge(r(row).status)" :label="r(row).status" />
        <span v-if="r(row).status === 'scheduled' && r(row).scheduled_at" class="cmp-sub">{{ fmt(r(row).scheduled_at) }}</span>
      </template>
      <template #cell-progress="{ row }">
        <template v-if="r(row).recipient_count">
          <span class="mono">{{ r(row).sent_count }}/{{ r(row).recipient_count }}</span>
          <span v-if="r(row).failed_count" class="cmp-failed">{{ r(row).failed_count }} failed</span>
        </template>
        <span v-else class="cmp-muted">—</span>
      </template>
      <template #cell-created_at="{ row }">
        <span>{{ fmt(r(row).created_at) }}</span>
        <span v-if="r(row).created_by" class="cmp-sub">{{ r(row).created_by }}</span>
      </template>
      <template #actions="{ row }">
        <div class="row-actions">
          <RouterLink class="btn btn-secondary btn-sm" :to="`/campaigns/${r(row).id}`">View</RouterLink>
          <RouterLink v-if="r(row).editable && canCreate('campaign.campaigns')" class="btn btn-secondary btn-sm" :to="`/campaigns/${r(row).id}/edit`">Edit</RouterLink>
          <button v-if="canCreate('campaign.campaigns')" type="button" class="btn btn-ghost btn-sm" :disabled="busy === r(row).id" @click="duplicate(r(row))">Duplicate</button>
          <button
            v-if="canCreate('campaign.campaigns') && ['draft', 'cancelled'].includes(r(row).status)"
            type="button"
            class="btn btn-ghost btn-sm cmp-del"
            :disabled="busy === r(row).id"
            @click="toDelete = r(row)"
          >
            Delete
          </button>
        </div>
      </template>
    </DataTable>

    <PaginationBar :meta="q.meta.value" @page="q.setPage" />

    <ConfirmDialog
      :open="!!toDelete"
      title="Delete campaign?"
      :message="toDelete ? `“${toDelete.name}” will be removed permanently.` : ''"
      confirm-label="Delete"
      cancel-label="Keep"
      @confirm="remove"
      @cancel="toDelete = null"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import FilterBar, { type FilterField } from '@/components/FilterBar.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useListQuery } from '@/composables/useListQuery'
import { useToastStore } from '@/stores/toast'
import { CAMPAIGN_CHANNELS, CAMPAIGN_STATUSES } from '@/constants/options'
import type { Campaign, CampaignStatus } from '@/types/campaign'

const { canCreate } = usePermissions()
const toast = useToastStore()
const router = useRouter()

const q = useListQuery<Campaign>('/campaigns', { search: '', status: '', channel: '', date_from: '', date_to: '' })

const filterFields: FilterField[] = [
  { key: 'search', type: 'search', placeholder: 'Search name, subject or message…' },
  { key: 'status', type: 'select', label: 'Status', options: CAMPAIGN_STATUSES },
  { key: 'channel', type: 'select', label: 'Channel', options: CAMPAIGN_CHANNELS },
  { key: 'date_from', type: 'date', label: 'Created from' },
  { key: 'date_to', type: 'date', label: 'Created to' },
]

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Campaign' },
  { key: 'channel', label: 'Channel' },
  { key: 'audience', label: 'Audience' },
  { key: 'status', label: 'Status' },
  { key: 'progress', label: 'Sent', align: 'right' },
  { key: 'created_at', label: 'Created' },
]

const rows = computed(() => q.rows.value.map((c) => ({ ...c }) as unknown as Record<string, unknown>))
const r = (row: Record<string, unknown>) => row as unknown as Campaign

const kpi = computed(() => {
  const list = q.rows.value
  return {
    drafts: list.filter((c) => c.status === 'draft').length,
    scheduled: list.filter((c) => c.status === 'scheduled').length,
    sent: list.reduce((n, c) => n + c.sent_count, 0),
    failed: list.reduce((n, c) => n + c.failed_count, 0),
  }
})

function badge(s: CampaignStatus) {
  return { draft: 'draft', scheduled: 'scheduled', sending: 'pending', sent: 'approved', cancelled: 'void' }[s] ?? s
}

function fmt(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function errMsg(e: unknown, fallback: string) {
  const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined
  return first ?? data?.message ?? fallback
}

const busy = ref<number | null>(null)
const toDelete = ref<Campaign | null>(null)

async function duplicate(c: Campaign) {
  busy.value = c.id
  try {
    const copy = await unwrapData<Campaign>(api.post(`/campaigns/${c.id}/duplicate`))
    toast.push('Copied as a new draft', 'success')
    router.push(`/campaigns/${copy.id}/edit`)
  } catch (e) {
    toast.push(errMsg(e, 'Duplicate failed'), 'error')
  } finally {
    busy.value = null
  }
}

async function remove() {
  const c = toDelete.value
  toDelete.value = null
  if (!c) return
  busy.value = c.id
  try {
    await api.delete(`/campaigns/${c.id}`)
    toast.push('Campaign deleted', 'success')
    await q.load()
  } catch (e) {
    toast.push(errMsg(e, 'Delete failed'), 'error')
  } finally {
    busy.value = null
  }
}

onMounted(() => q.load())
</script>

<style scoped>
.cmp-kpis {
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}
.kpi-sub {
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.25rem;
}
.row-actions {
  display: flex;
  gap: 0.3rem;
  justify-content: flex-end;
}
.cmp-link {
  font-weight: 600;
  color: var(--ink);
  text-decoration: none;
}
.cmp-link:hover {
  color: var(--brand-deep);
  text-decoration: underline;
}
.cmp-sub {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-top: 0.15rem;
}
.cmp-aud {
  display: inline-block;
  max-width: 260px;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.cmp-failed {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--brand);
}
.cmp-muted {
  color: var(--color-text-muted);
}
.cmp-del {
  color: var(--brand);
}
.chan-badge {
  display: inline-block;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.chan-badge--sms {
  background: var(--ink);
  color: #fff;
}
.chan-badge--email {
  background: var(--brand-soft);
  color: var(--brand-deep);
}
.cmp-aud::first-letter {
  text-transform: uppercase;
}
</style>
