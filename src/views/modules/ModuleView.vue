<template>
  <div class="page">
    <PageHeader :title="title" :subtitle="subtitle" />

    <form v-if="kind === 'inventory'" class="form-row" @submit.prevent="addItem">
      <input v-model.number="item.warehouse_id" type="number" min="1" placeholder="Warehouse ID" required />
      <input v-model="item.sku" placeholder="SKU" required />
      <input v-model="item.name" placeholder="Name" required />
      <button class="btn btn-primary" type="submit">Add item</button>
    </form>
    <form v-if="kind === 'inventory'" class="form-row" @submit.prevent="moveStock">
      <input v-model.number="movement.item_id" type="number" min="1" placeholder="Item ID" required />
      <select v-model="movement.type">
        <option value="purchase">Purchase in</option>
        <option value="sale">Sale out</option>
        <option value="adjust">Adjust</option>
      </select>
      <input v-model.number="movement.qty" type="number" step="0.01" placeholder="Qty (+/-)" required />
      <input v-model="movement.reference" placeholder="Reference" />
      <button class="btn btn-secondary" type="submit">Move stock</button>
    </form>

    <form v-else-if="kind === 'accounts'" class="form-row" @submit.prevent="addAccount">
      <input v-model="account.code" placeholder="Code" required />
      <input v-model="account.name" placeholder="Name" required />
      <select v-model="account.type">
        <option value="asset">Asset</option>
        <option value="liability">Liability</option>
        <option value="equity">Equity</option>
        <option value="income">Income</option>
        <option value="expense">Expense</option>
      </select>
      <button class="btn btn-primary" type="submit">Add account</button>
    </form>

    <form v-else-if="kind === 'tracking'" class="form-row" @submit.prevent="addPlatform">
      <input v-model="platform.name" placeholder="Platform name" required />
      <input v-model="platform.code" placeholder="Code" required />
      <button class="btn btn-primary" type="submit">Add platform</button>
    </form>

    <form v-else-if="kind === 'gateways'" class="form-row" @submit.prevent="captureGateway">
      <select v-model="gateway.gateway">
        <option value="bkash">bKash</option>
        <option value="nagad">Nagad</option>
        <option value="sslcommerz">SSLCommerz</option>
        <option value="bank">Bank</option>
        <option value="card">Card</option>
      </select>
      <input v-model="gateway.transaction_id" placeholder="Transaction ID" required />
      <select v-model.number="gateway.client_id" required aria-label="Client">
        <option :value="0" disabled>Select a client…</option>
        <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
      </select>
      <input v-model.number="gateway.amount" type="number" min="0.01" step="0.01" placeholder="Amount" required />
      <button class="btn btn-primary" type="submit">Capture</button>
    </form>

    <form v-else-if="kind === 'rewards'" class="form-row" @submit.prevent="redeemPoints">
      <select v-model.number="redeem.client_id" required aria-label="Client">
        <option :value="0" disabled>Select a client…</option>
        <option v-for="c in clientOptions" :key="c.value" :value="Number(c.value)">{{ c.label }}</option>
      </select>
      <input v-model.number="redeem.points" type="number" min="1" placeholder="Points" required />
      <input v-model="redeem.reason" placeholder="Reason" />
      <button class="btn btn-primary" type="submit">Redeem</button>
    </form>

    <form v-else-if="kind === 'campaigns'" class="form-row" @submit.prevent="addCampaign">
      <input v-model="campaign.name" placeholder="Campaign" required />
      <select v-model="campaign.channel">
        <option value="sms">SMS</option>
        <option value="email">Email</option>
      </select>
      <select v-model="campaign.audience">
        <option value="all">All clients</option>
        <option value="personal">Personal</option>
        <option value="corporate">Corporate</option>
        <option value="customer">Customers</option>
      </select>
      <input v-model="campaign.body" placeholder="Message" required />
      <button class="btn btn-primary" type="submit">Save</button>
    </form>

    <form v-else-if="kind === 'knowledge'" class="form-row" @submit.prevent="addArticle">
      <input v-model="article.category" placeholder="Category" required />
      <input v-model="article.title" placeholder="Title" required />
      <input v-model="article.body" placeholder="Body" required />
      <button class="btn btn-primary" type="submit">Publish</button>
    </form>

    <form v-else-if="kind === 'api-keys'" class="form-row" @submit.prevent="addKey">
      <input v-model="keyName" placeholder="Key name" required />
      <button class="btn btn-primary" type="submit">Create key</button>
    </form>

    <form v-else-if="kind === 'company'" class="form-row" @submit.prevent="saveSetting">
      <input v-model="setting.key" placeholder="Key" required />
      <input v-model="setting.value" placeholder="Value" />
      <button class="btn btn-primary" type="submit">Save</button>
    </form>

    <p v-if="exportKey" class="form-row">
      <button type="button" class="btn btn-secondary" @click="exportCurrent">Export CSV</button>
    </p>
    <p v-if="tokenOnce" class="alert">Copy this token now: <code>{{ tokenOnce }}</code></p>
    <p v-if="error" class="alert alert-error">{{ error }}</p>

    <section v-if="kind === 'reports'" class="card" style="margin-bottom: 1rem">
      <p>Invoiced {{ money(report.sales?.invoiced) }} · Collected {{ money(report.sales?.collected) }} · Outstanding {{ money(report.sales?.outstanding) }}</p>
      <p>Devices active {{ report.devices?.active ?? 0 }} · suspended {{ report.devices?.suspended ?? 0 }} · in stock {{ report.devices?.in_stock ?? 0 }}</p>
      <p>Tickets open {{ report.tickets?.open ?? 0 }} · closed {{ report.tickets?.closed ?? 0 }}</p>
    </section>

    <DataTable v-else :columns="columns" :rows="rows" :loading="loading">
      <template v-if="kind === 'campaigns'" #cell-actions="{ row }">
        <button v-if="row.status !== 'sent'" class="btn btn-ghost" type="button" @click="sendCampaign(row)">Send</button>
      </template>
      <template v-else-if="kind === 'tracking' && trackingTab === 'logs'" #cell-actions="{ row }">
        <button v-if="row.status === 'queued'" class="btn btn-ghost" type="button" @click="pushLog(row)">Mark pushed</button>
      </template>
    </DataTable>

    <p v-if="kind === 'tracking'" class="form-row">
      <button class="btn btn-secondary" type="button" @click="trackingTab = 'live'">Live fixes</button>
      <button class="btn btn-secondary" type="button" @click="trackingTab = 'platforms'">Platforms</button>
      <button class="btn btn-secondary" type="button" @click="trackingTab = 'logs'">Sync queue</button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { downloadCsv } from '@/api/download'
import PageHeader from '@/components/PageHeader.vue'
import { useClientOptions } from '@/composables/useClientOptions'
import DataTable, { type DataTableColumn } from '@/components/DataTable.vue'
import type { Paginated } from '@/types/api'

const route = useRoute()
const kind = computed(() => String(route.meta.module ?? 'reports'))
const title = computed(() => String(route.meta.title ?? 'Module'))
const subtitle = computed(() => String(route.meta.subtitle ?? ''))
const loading = ref(true)
const error = ref('')
const rows = ref<Record<string, unknown>[]>([])
const report = ref<{ sales?: Record<string, number>; devices?: Record<string, number>; tickets?: Record<string, number> }>({})
const tokenOnce = ref('')
const trackingTab = ref<'live' | 'platforms' | 'logs'>('live')

const item = ref({ warehouse_id: 1, sku: '', name: '' })
const movement = ref({ item_id: 1, type: 'purchase', qty: 1, reference: '' })
const clientOptions = useClientOptions()
const gateway = ref({ gateway: 'bkash', transaction_id: '', client_id: 0, amount: 0 })
const redeem = ref({ client_id: 0, points: 1, reason: '' })
const account = ref({ code: '', name: '', type: 'expense' })
const platform = ref({ name: '', code: '' })
const campaign = ref({ name: '', channel: 'sms', audience: 'all', body: '' })
const article = ref({ category: '', title: '', body: '' })
const keyName = ref('')
const setting = ref({ key: '', value: '' })

const columns = computed<DataTableColumn[]>(() => {
  const map: Record<string, DataTableColumn[]> = {
    inventory: [{ key: 'sku', label: 'SKU' }, { key: 'name', label: 'Item' }, { key: 'qty_on_hand', label: 'On hand' }, { key: 'warehouse_name', label: 'Warehouse' }],
    accounts: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Account' }, { key: 'type', label: 'Type' }],
    journals: [{ key: 'journal_date', label: 'Date' }, { key: 'memo', label: 'Memo' }, { key: 'source_type', label: 'Source' }, { key: 'status', label: 'Status' }],
    tracking: trackingTab.value === 'logs'
      ? [{ key: 'action', label: 'Action' }, { key: 'status', label: 'Status' }, { key: 'message', label: 'Message' }, { key: 'actions', label: '' }]
      : trackingTab.value === 'platforms'
        ? [{ key: 'name', label: 'Platform' }, { key: 'code', label: 'Code' }, { key: 'sync_logs_count', label: 'Queue' }]
        : [{ key: 'imei', label: 'IMEI' }, { key: 'client_name', label: 'Client' }, { key: 'latitude', label: 'Latitude' }, { key: 'longitude', label: 'Longitude' }, { key: 'speed', label: 'Speed' }, { key: 'engine', label: 'Engine' }, { key: 'seen', label: 'Seen' }],
    gateways: [{ key: 'gateway', label: 'Gateway' }, { key: 'transaction_id', label: 'Transaction' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }],
    campaigns: [{ key: 'name', label: 'Campaign' }, { key: 'channel', label: 'Channel' }, { key: 'audience', label: 'Audience' }, { key: 'status', label: 'Status' }, { key: 'recipient_count', label: 'Recipients' }, { key: 'actions', label: '' }],
    rewards: [{ key: 'client_id', label: 'Client' }, { key: 'direction', label: 'Direction' }, { key: 'points', label: 'Points' }, { key: 'reason', label: 'Reason' }],
    knowledge: [{ key: 'title', label: 'Article' }, { key: 'category_name', label: 'Category' }],
    'api-keys': [{ key: 'name', label: 'Name' }, { key: 'token_prefix', label: 'Prefix' }],
    company: [{ key: 'key', label: 'Key' }, { key: 'value', label: 'Value' }],
  }
  return map[kind.value] ?? []
})

function listOf(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[]
  const page = data as Paginated<Record<string, unknown>>
  return page.data ?? []
}

function money(value: number | undefined) {
  return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 2 }).format(value ?? 0)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    if (kind.value === 'reports') {
      report.value = await unwrapData(api.get('/reports/summary'))
      return
    }
    const path = {
      inventory: '/inventory/items',
      accounts: '/accounts',
      journals: '/journals',
      tracking: trackingTab.value === 'logs' ? '/tracking/sync-logs' : trackingTab.value === 'platforms' ? '/tracking/platforms' : '/tracking/positions',
      gateways: '/gateways',
      campaigns: '/campaigns',
      rewards: '/rewards',
      knowledge: '/knowledge',
      'api-keys': '/api-keys',
      company: '/settings/company',
    }[kind.value]
    if (!path) return
    const data = await unwrapData<unknown>(api.get(path))
    rows.value = listOf(data).map((row) => ({
      ...row,
      warehouse_name: (row.warehouse as { name?: string } | undefined)?.name ?? '',
      category_name: (row.category as { name?: string } | undefined)?.name ?? '',
      journal_date: typeof row.journal_date === 'string' ? row.journal_date.slice(0, 10) : row.journal_date,
      seen: typeof row.last_seen_at === 'string' ? row.last_seen_at.replace('T', ' ').slice(0, 16) : '',
    }))
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Failed to load'
  } finally {
    loading.value = false
  }
}

const exportKey = computed(() => ({
  inventory: 'stock',
  journals: 'journals',
  gateways: 'gateways',
  rewards: 'rewards',
}[kind.value] ?? ''))

async function exportCurrent() {
  if (!exportKey.value) return
  await downloadCsv(`/reports/${exportKey.value}/export`, `mytrack-${exportKey.value}.csv`)
}

async function moveStock() {
  const qty = movement.value.type === 'sale' ? -Math.abs(movement.value.qty) : movement.value.qty
  await api.post(`/inventory/items/${movement.value.item_id}/move`, {
    type: movement.value.type,
    qty,
    reference: movement.value.reference || null,
  })
  await load()
}

async function captureGateway() {
  await api.post('/gateways/capture', gateway.value)
  gateway.value.transaction_id = ''
  await load()
}

async function redeemPoints() {
  await api.post('/rewards/redeem', redeem.value)
  await load()
}

async function addItem() {
  await api.post('/inventory/items', item.value)
  item.value = { warehouse_id: item.value.warehouse_id, sku: '', name: '' }
  await load()
}
async function addAccount() {
  await api.post('/accounts', account.value)
  account.value = { code: '', name: '', type: 'expense' }
  await load()
}
async function addPlatform() {
  await api.post('/tracking/platforms', platform.value)
  platform.value = { name: '', code: '' }
  await load()
}
async function addCampaign() {
  await api.post('/campaigns', campaign.value)
  campaign.value = { name: '', channel: 'sms', audience: 'all', body: '' }
  await load()
}
async function addArticle() {
  await api.post('/knowledge', article.value)
  article.value = { category: '', title: '', body: '' }
  await load()
}
async function addKey() {
  const data = await unwrapData<{ token: string }>(api.post('/api-keys', { name: keyName.value }))
  tokenOnce.value = data.token
  keyName.value = ''
  await load()
}
async function saveSetting() {
  await api.post('/settings/company', setting.value)
  setting.value = { key: '', value: '' }
  await load()
}
async function sendCampaign(row: Record<string, unknown>) {
  await api.post(`/campaigns/${row.id}/send`, {})
  await load()
}
async function pushLog(row: Record<string, unknown>) {
  await api.post(`/tracking/sync-logs/${row.id}/push`, {})
  await load()
}
watch(trackingTab, load)

watch(() => route.fullPath, load)
onMounted(load)
</script>

