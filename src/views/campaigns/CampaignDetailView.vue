<template>
  <div class="page">
    <PageHeader :title="c?.name ?? 'Campaign'" :subtitle="subtitle">
      <template #actions>
        <template v-if="c && can">
          <template v-if="c.status === 'draft'">
            <RouterLink class="btn btn-secondary" :to="`/campaigns/${c.id}/edit`">Edit</RouterLink>
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="openTest">Send test</button>
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="openSchedule">Schedule</button>
            <button type="button" class="btn btn-primary" :disabled="busy" @click="sendOpen = true">Send now</button>
          </template>
          <template v-else-if="c.status === 'scheduled'">
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="act('unschedule', 'Back to draft')">Unschedule</button>
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="cancelOpen = true">Cancel</button>
            <button type="button" class="btn btn-primary" :disabled="busy" @click="sendOpen = true">Send now</button>
          </template>
          <template v-else-if="c.status === 'sending'">
            <button type="button" class="btn btn-secondary" :disabled="busy" @click="cancelOpen = true">Cancel sending</button>
          </template>
          <template v-else-if="c.status === 'sent'">
            <button v-if="c.failed_count > 0" type="button" class="btn btn-primary" :disabled="busy" @click="act('retry', 'Retrying failed messages')">
              Retry {{ c.failed_count }} failed
            </button>
          </template>
          <button v-if="c.status !== 'draft'" type="button" class="btn btn-secondary" :disabled="busy" @click="duplicate">Duplicate</button>
        </template>
        <RouterLink class="btn btn-secondary" to="/campaigns">Back</RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading && !c" class="card">Loading…</div>
    <div v-else-if="!c" class="card table-empty">Campaign not found.</div>

    <template v-else>
      <div class="status-strip" :class="`status-strip--${c.status}`">
        <StatusBadge :status="badge(c.status)" :label="c.status" />
        <span class="status-strip__text">{{ statusLine }}</span>
        <span v-if="c.status === 'sending'" class="live-dot" aria-hidden="true" />
      </div>

      <div class="cd-grid">
        <!-- message preview -->
        <section class="card">
          <h3 class="cd-h">
            Message
            <span class="chan-badge" :class="`chan-badge--${c.channel}`">{{ c.channel === 'sms' ? 'SMS' : 'E-mail' }}</span>
          </h3>
          <div class="view-toggle" role="tablist">
            <button type="button" :class="{ on: msgView === 'template' }" @click="msgView = 'template'">{{ isHtml ? 'HTML code' : 'Message as written' }}</button>
            <button type="button" :class="{ on: msgView === 'preview' }" @click="msgView = 'preview'">
              Preview{{ c.sample_client ? ` for ${c.sample_client}` : '' }}
            </button>
          </div>

          <div v-if="c.channel === 'sms'" class="phone">
            <div class="bubble">
              <template v-if="msgView === 'template'">
                <template v-for="(part, i) in tokens(c.body)" :key="i"><mark v-if="part.ph" class="ph">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
              </template>
              <template v-else>{{ c.sample_text }}</template>
            </div>
            <p class="phone__meta">{{ smsInfo }}</p>
          </div>
          <div v-else class="mail">
            <div class="mail__head">
              <p>
                <span>Subject</span>
                <template v-if="msgView === 'template'">
                  {{ c.subject || c.name }}<em v-if="!c.subject" class="muted"> (no subject set — campaign name is used)</em>
                </template>
                <template v-else>{{ c.sample_subject }}</template>
              </p>
            </div>
            <template v-if="isHtml">
              <pre v-if="msgView === 'template'" class="mail__code"><template v-for="(part, i) in tokens(c.body)" :key="i"><mark v-if="part.ph" class="ph">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></pre>
              <!-- sandbox with no permissions: designed HTML cannot run scripts or reach the CRM -->
              <iframe v-else class="mail__frame" sandbox="" :srcdoc="c.sample_text" title="E-mail preview" />
            </template>
            <div v-else class="mail__body">
              <template v-if="msgView === 'template'">
                <template v-for="(part, i) in tokens(c.body)" :key="i"><mark v-if="part.ph" class="ph">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
              </template>
              <template v-else>{{ c.sample_text }}</template>
            </div>
          </div>
          <p class="cd-note">
            {{ msgView === 'template' ? 'Highlighted placeholders are filled in per client when sending.' : 'Shown with the first matching client\'s details filled in.' }}
          </p>
        </section>

        <div class="cd-side">
          <!-- audience -->
          <section class="card">
            <h3 class="cd-h">Audience</h3>
            <p class="aud">{{ c.audience || 'All clients' }}</p>
            <dl v-if="c.preview" class="stats">
              <div class="stats__big"><dt>Reachable now</dt><dd>{{ c.preview.reachable.toLocaleString() }}</dd></div>
              <div><dt>Matched</dt><dd>{{ c.preview.matched }}</dd></div>
              <div><dt>Opted out</dt><dd>{{ c.preview.opted_out }}</dd></div>
              <div><dt>No contact</dt><dd>{{ c.preview.no_contact }}</dd></div>
            </dl>
            <p v-else class="cd-note">Audience was fixed when sending started.</p>
          </section>

          <!-- delivery -->
          <section class="card">
            <h3 class="cd-h">Delivery</h3>
            <div v-if="c.recipient_count" class="progress" role="progressbar" :aria-valuenow="done" :aria-valuemax="c.recipient_count">
              <span class="progress__seg progress__seg--sent" :style="{ width: pct(c.sent_count) }" />
              <span class="progress__seg progress__seg--failed" :style="{ width: pct(c.failed_count) }" />
            </div>
            <dl class="stats stats--5">
              <div><dt>Recipients</dt><dd>{{ c.recipient_count }}</dd></div>
              <div><dt>Sent</dt><dd class="ok">{{ c.sent_count }}</dd></div>
              <div><dt>Failed</dt><dd :class="{ bad: c.failed_count }">{{ c.failed_count }}</dd></div>
              <div><dt>Skipped</dt><dd>{{ c.skipped_count }}</dd></div>
              <div><dt>Queued</dt><dd>{{ c.queued_count }}</dd></div>
            </dl>
            <p v-if="c.skipped_count" class="cd-note">Skipped = opted out or no {{ c.channel === 'sms' ? 'mobile number' : 'e-mail' }} at send time.</p>
          </section>
        </div>
      </div>

      <!-- recipients -->
      <section v-if="c.recipient_count || c.status !== 'draft'" class="card rcp">
        <div class="rcp__top">
          <div class="tabs rcp__tabs">
            <button v-for="t in TABS" :key="t.value" type="button" class="tab" :class="{ 'tab--active': rq.status === t.value }" @click="rq.status = t.value">
              {{ t.label }}
            </button>
          </div>
          <input v-model="rq.search" class="rcp__search" type="search" placeholder="Search name or number…" />
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>{{ c.channel === 'sms' ? 'Mobile' : 'E-mail' }}</th>
                <th>Status</th>
                <th>Sent at</th>
                <th>Error</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="rLoading && !recipients.length"><td colspan="5" class="table-empty">Loading…</td></tr>
              <tr v-else-if="!recipients.length"><td colspan="5" class="table-empty">No recipients{{ rq.status ? ` with status “${rq.status}”` : '' }}.</td></tr>
              <tr v-for="r in recipients" :key="r.id">
                <td>
                  <RouterLink v-if="r.client" class="link" :to="`/clients/${r.client.id}`">{{ r.client.name }}</RouterLink>
                  <span v-else>—</span>
                </td>
                <td class="mono">{{ r.recipient }}</td>
                <td><StatusBadge :status="r.status === 'sent' ? 'approved' : r.status === 'failed' ? 'void' : 'pending'" :label="r.status" /></td>
                <td>{{ fmt(r.sent_at) }}</td>
                <td class="rcp__err">{{ r.error || '' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <PaginationBar :meta="rMeta" @page="(p) => loadRecipients(p)" />
      </section>

      <div v-if="can && ['draft', 'cancelled'].includes(c.status)" class="danger-zone">
        <button type="button" class="btn btn-ghost btn-sm cd-del" :disabled="busy" @click="deleteOpen = true">Delete campaign</button>
      </div>
    </template>

    <!-- test modal -->
    <Teleport to="body">
      <div v-if="testOpen" class="modal-backdrop" @click.self="testOpen = false">
        <form class="modal-panel" @submit.prevent="sendTest">
          <h3 class="confirm-title">Send a test {{ c?.channel === 'sms' ? 'SMS' : 'e-mail' }}</h3>
          <p class="cd-note" style="margin: 0.4rem 0 1rem">Uses the first matching client's details for the placeholders.</p>
          <div class="form-field">
            <label for="cd-to">{{ c?.channel === 'sms' ? 'Mobile number' : 'E-mail address' }}</label>
            <input id="cd-to" v-model="testTo" :type="c?.channel === 'sms' ? 'tel' : 'email'" :placeholder="c?.channel === 'sms' ? '01XXXXXXXXX' : 'you@example.com'" required autofocus />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="testOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy || !testTo.trim()">{{ busy ? 'Sending…' : 'Send test' }}</button>
          </div>
        </form>
      </div>
    </Teleport>

    <!-- schedule modal -->
    <Teleport to="body">
      <div v-if="scheduleOpen" class="modal-backdrop" @click.self="scheduleOpen = false">
        <form class="modal-panel" @submit.prevent="schedule">
          <h3 class="confirm-title">Schedule campaign</h3>
          <p class="cd-note" style="margin: 0.4rem 0 1rem">
            Goes out automatically at this time to everyone reachable then ({{ c?.preview?.reachable ?? '—' }} right now).
          </p>
          <div class="form-field">
            <label for="cd-at">Send at</label>
            <input id="cd-at" v-model="scheduleAt" type="datetime-local" :min="minLocal" required />
          </div>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="scheduleOpen = false">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy || !scheduleAt">Schedule</button>
          </div>
        </form>
      </div>
    </Teleport>

    <!-- send-now confirm -->
    <Teleport to="body">
      <div v-if="sendOpen" class="modal-backdrop" @click.self="sendOpen = false">
        <div class="modal-panel" role="alertdialog">
          <h3 class="confirm-title">Send now?</h3>
          <p style="margin: 0.6rem 0 1rem">
            <template v-if="c?.preview">
              This sends the {{ c.channel === 'sms' ? 'SMS' : 'e-mail' }} to
              <strong>{{ c.preview.reachable.toLocaleString() }}</strong> client{{ c.preview.reachable === 1 ? '' : 's' }}.
              <span v-if="c.channel === 'sms' && smsParts > 1">Each message uses {{ smsParts }} SMS parts.</span>
            </template>
            <template v-else>This sends the campaign to every reachable client.</template>
            It cannot be undone.
          </p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-secondary" @click="sendOpen = false">Not yet</button>
            <button type="button" class="btn btn-primary" :disabled="busy || c?.preview?.reachable === 0" @click="sendNow">Send now</button>
          </div>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog
      :open="cancelOpen"
      title="Cancel campaign?"
      :message="c?.status === 'sending' ? 'Messages already sent stay sent; the rest are dropped.' : 'The campaign will not be sent.'"
      confirm-label="Cancel campaign"
      cancel-label="Keep"
      @confirm="cancelOpen = false; act('cancel', 'Campaign cancelled')"
      @cancel="cancelOpen = false"
    />
    <ConfirmDialog
      :open="deleteOpen"
      title="Delete campaign?"
      message="This campaign will be removed permanently."
      confirm-label="Delete"
      cancel-label="Keep"
      @confirm="remove"
      @cancel="deleteOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import PaginationBar from '@/components/PaginationBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { usePermissions } from '@/composables/usePermissions'
import type { PageMeta } from '@/composables/useListQuery'
import { useToastStore } from '@/stores/toast'
import type { Campaign, CampaignDetail, CampaignRecipient, CampaignStatus } from '@/types/campaign'

const TABS = [
  { value: '', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'failed', label: 'Failed' },
  { value: 'queued', label: 'Queued' },
]

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { canCreate } = usePermissions()
const can = computed(() => canCreate('campaign.campaigns'))

const id = Number(route.params.id)
const c = ref<CampaignDetail | null>(null)
const loading = ref(true)
const busy = ref(false)

const testOpen = ref(false)
const testTo = ref('')
const scheduleOpen = ref(false)
const scheduleAt = ref('')
const sendOpen = ref(false)
const cancelOpen = ref(false)
const deleteOpen = ref(false)

function badge(s: CampaignStatus) {
  return { draft: 'draft', scheduled: 'scheduled', sending: 'pending', sent: 'approved', cancelled: 'void' }[s] ?? s
}

function fmt(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function errMsg(e: unknown, fallback: string) {
  const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined
  return first ?? data?.message ?? fallback
}

const subtitle = computed(() => {
  if (!c.value) return 'Campaign'
  const by = c.value.created_by ? ` by ${c.value.created_by}` : ''
  return `${c.value.channel === 'sms' ? 'SMS' : 'E-mail'} campaign · created ${fmt(c.value.created_at)}${by}`
})

const statusLine = computed(() => {
  const x = c.value
  if (!x) return ''
  switch (x.status) {
    case 'draft':
      return 'Draft — not sent yet. Send a test first, then send now or schedule.'
    case 'scheduled':
      return `Scheduled for ${fmt(x.scheduled_at)}.`
    case 'sending':
      return `Sending since ${fmt(x.started_at)} — ${done.value} of ${x.recipient_count} processed.`
    case 'sent':
      return `Finished ${fmt(x.sent_at)}.`
    case 'cancelled':
      return 'Cancelled.'
  }
  return ''
})

const done = computed(() => (c.value ? c.value.sent_count + c.value.failed_count : 0))
function pct(n: number) {
  const total = c.value?.recipient_count ?? 0
  return total ? `${Math.min(100, (n / total) * 100)}%` : '0%'
}

const smsParts = computed(() => {
  const t = c.value?.sample_text ?? ''
  if (!t) return 0
  const unicode = /[^\x00-\x7F£¥èéùìòÇØøÅåΔΦΓΛΩΠΨΣΘΞÆæßÉ¤¡ÄÖÑÜ§¿äöñüà€]/.test(t)
  const single = unicode ? 70 : 160
  const multi = unicode ? 67 : 153
  return t.length <= single ? 1 : Math.ceil(t.length / multi)
})
const smsInfo = computed(() => {
  const t = c.value?.sample_text ?? ''
  return `${t.length} chars · ${smsParts.value} SMS part${smsParts.value === 1 ? '' : 's'}`
})

// ── loading + polling ───────────────────────────────────────────────
let pollTimer: ReturnType<typeof setInterval> | undefined

async function load() {
  try {
    const first = !c.value || c.value.id !== id
    c.value = await unwrapData<CampaignDetail>(api.get(`/campaigns/${id}`))
    if (first && c.value.channel === 'email' && c.value.body_format === 'html') msgView.value = 'preview'
  } catch {
    c.value = null
  } finally {
    loading.value = false
  }
}

watch(
  () => c.value?.status,
  (s) => {
    if (s === 'sending' && !pollTimer) {
      pollTimer = setInterval(async () => {
        await load()
        loadRecipients(rMeta.value.current_page, true)
      }, 3000)
    } else if (s !== 'sending' && pollTimer) {
      clearInterval(pollTimer)
      pollTimer = undefined
      loadRecipients(rMeta.value.current_page, true)
    }
  },
)

onBeforeUnmount(() => clearInterval(pollTimer))

// ── recipients (local loader; keeps the URL clean) ──────────────────
const rq = reactive({ status: '', search: '' })
const recipients = ref<CampaignRecipient[]>([])
const rMeta = ref<PageMeta>({ current_page: 1, last_page: 1, per_page: 50, total: 0 })
const rLoading = ref(false)
let rSeq = 0
let rTimer: ReturnType<typeof setTimeout> | undefined

async function loadRecipients(page = 1, silent = false) {
  const mine = ++rSeq
  if (!silent) rLoading.value = true
  try {
    const params: Record<string, string | number> = { page, per_page: 50 }
    if (rq.status) params.status = rq.status
    if (rq.search.trim()) params.search = rq.search.trim()
    const res = await api.get<{ data: CampaignRecipient[] | (Partial<PageMeta> & { data: CampaignRecipient[] }); meta?: Partial<PageMeta> }>(
      `/campaigns/${id}/recipients`,
      { params },
    )
    if (mine !== rSeq) return
    const body = res.data.data
    recipients.value = Array.isArray(body) ? body : (body?.data ?? [])
    const m = res.data.meta ?? (Array.isArray(body) ? undefined : body)
    rMeta.value = {
      current_page: m?.current_page ?? page,
      last_page: m?.last_page ?? 1,
      per_page: m?.per_page ?? 50,
      total: m?.total ?? recipients.value.length,
    }
  } catch {
    if (mine === rSeq && !silent) recipients.value = []
  } finally {
    if (mine === rSeq) rLoading.value = false
  }
}

watch(
  () => rq.status,
  () => loadRecipients(1),
)
watch(
  () => rq.search,
  () => {
    clearTimeout(rTimer)
    rTimer = setTimeout(() => loadRecipients(1), 300)
  },
)

// ── actions ─────────────────────────────────────────────────────────
async function act(action: 'unschedule' | 'cancel' | 'retry', fallbackMsg: string) {
  busy.value = true
  try {
    const res = await api.post<{ message?: string }>(`/campaigns/${id}/${action}`)
    toast.push(res.data.message || fallbackMsg, 'success')
    await load()
    loadRecipients(1)
  } catch (e) {
    toast.push(errMsg(e, 'Action failed'), 'error')
  } finally {
    busy.value = false
  }
}

function openTest() {
  testOpen.value = true
}

async function sendTest() {
  busy.value = true
  try {
    const res = await api.post<{ message?: string }>(`/campaigns/${id}/test`, { to: testTo.value.trim() })
    toast.push(res.data.message || 'Test sent', 'success')
    testOpen.value = false
  } catch (e) {
    toast.push(errMsg(e, 'Test failed'), 'error')
  } finally {
    busy.value = false
  }
}

function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
const minLocal = computed(() => toLocalInput(new Date(Date.now() + 60_000)))

function openSchedule() {
  const d = new Date(Date.now() + 60 * 60_000)
  d.setMinutes(0, 0, 0)
  scheduleAt.value = toLocalInput(d)
  scheduleOpen.value = true
}

async function schedule() {
  busy.value = true
  try {
    // datetime-local is local wall time; send an absolute ISO timestamp.
    const at = new Date(scheduleAt.value).toISOString()
    const res = await api.post<{ message?: string }>(`/campaigns/${id}/send`, { scheduled_at: at })
    toast.push(res.data.message || 'Campaign scheduled', 'success')
    scheduleOpen.value = false
    await load()
  } catch (e) {
    toast.push(errMsg(e, 'Schedule failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function sendNow() {
  busy.value = true
  try {
    const res = await api.post<{ message?: string }>(`/campaigns/${id}/send`)
    toast.push(res.data.message || 'Sending started', 'success')
    sendOpen.value = false
    await load()
    loadRecipients(1)
  } catch (e) {
    toast.push(errMsg(e, 'Send failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function duplicate() {
  busy.value = true
  try {
    const copy = await unwrapData<Campaign>(api.post(`/campaigns/${id}/duplicate`))
    toast.push('Copied as a new draft', 'success')
    router.push(`/campaigns/${copy.id}/edit`)
  } catch (e) {
    toast.push(errMsg(e, 'Duplicate failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function remove() {
  deleteOpen.value = false
  busy.value = true
  try {
    await api.delete(`/campaigns/${id}`)
    toast.push('Campaign deleted', 'success')
    router.push('/campaigns')
  } catch (e) {
    toast.push(errMsg(e, 'Delete failed'), 'error')
  } finally {
    busy.value = false
  }
}

onMounted(async () => {
  await load()
  if (c.value && (c.value.recipient_count || c.value.status !== 'draft')) loadRecipients(1)
})

const msgView = ref<'template' | 'preview'>('template')
const isHtml = computed(() => c.value?.channel === 'email' && c.value.body_format === 'html')

function tokens(text: string): { text: string; ph: boolean }[] {
  return (text ?? '').split(/(\{(?:name|contact|due_amount|company)\})/g).filter(Boolean).map((t) => ({ text: t, ph: /^\{\w+\}$/.test(t) }))
}
</script>

<style scoped>
.view-toggle {
  display: inline-flex;
  border: 1px solid var(--color-border, #ddd);
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 0.75rem;
}
.view-toggle button {
  background: #fff;
  border: 0;
  padding: 0.35rem 0.8rem;
  font-size: 0.82rem;
  cursor: pointer;
}
.view-toggle button.on {
  background: #1a1a1a;
  color: #fff;
}
.ph {
  background: rgba(225, 37, 27, 0.12);
  color: #b01b13;
  border-radius: 4px;
  padding: 0 0.15rem;
}

.status-strip {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 1rem;
  margin-bottom: 1.25rem;
  border-radius: var(--radius);
  background: var(--color-surface);
  border: 1px solid var(--color-border-soft);
  border-left: 4px solid var(--color-border);
}
.status-strip--scheduled {
  border-left-color: var(--ink);
}
.status-strip--sending {
  border-left-color: var(--warn);
}
.status-strip--sent {
  border-left-color: var(--online);
}
.status-strip--cancelled {
  border-left-color: var(--brand);
}
.status-strip__text {
  font-size: 0.9rem;
}
.cd-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
  margin-bottom: 1.25rem;
}
@media (max-width: 960px) {
  .cd-grid {
    grid-template-columns: 1fr;
  }
}
.cd-side {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.cd-h {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-family: var(--font-display);
  font-size: 1rem;
  margin: 0 0 0.9rem;
}
.cd-note {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin-top: 0.6rem !important;
}
.chan-badge {
  display: inline-block;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  font-family: var(--font-ui);
  font-size: 0.68rem;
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

/* SMS phone mock */
.phone {
  background: var(--color-surface-2);
  border: 1px solid var(--color-border-soft);
  border-radius: 18px;
  padding: 1.25rem 1rem 0.75rem;
  max-width: 380px;
}
.bubble {
  background: #e9e9ec;
  color: var(--ink);
  border-radius: 16px 16px 16px 4px;
  padding: 0.7rem 0.9rem;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 0.92rem;
  line-height: 1.45;
  max-width: 88%;
}
.phone__meta {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  margin-top: 0.5rem !important;
}

/* e-mail card */
.mail {
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  overflow: hidden;
}
.mail__head {
  padding: 0.6rem 0.9rem;
  background: var(--color-surface-2);
  border-bottom: 1px solid var(--color-border);
  border-top: 3px solid var(--brand);
  font-weight: 600;
}
.mail__head span {
  font-weight: 500;
  color: var(--color-text-muted);
  margin-right: 0.4rem;
}
.mail__code {
  margin: 0;
  padding: 1rem;
  max-height: 560px;
  overflow: auto;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-all;
}
.mail__frame {
  display: block;
  width: 100%;
  height: 620px;
  border: 0;
  background: #fff;
}
.mail__body {
  padding: 1rem;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.55;
  font-size: 0.92rem;
}

.aud {
  font-weight: 600;
  margin-bottom: 0.75rem !important;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.6rem;
  margin: 0;
}
.stats--5 {
  grid-template-columns: repeat(5, 1fr);
}
.stats div {
  min-width: 0;
}
.stats dt {
  font-size: 0.72rem;
  color: var(--color-text-muted);
}
.stats dd {
  margin: 0.1rem 0 0;
  font-size: 1.2rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.stats__big {
  grid-column: 1 / -1;
}
.stats__big dd {
  font-family: var(--font-display);
  font-size: 2.2rem;
  font-weight: 700;
  line-height: 1;
}
.stats dd.ok {
  color: var(--online);
}
.stats dd.bad {
  color: var(--brand);
}
.progress {
  display: flex;
  height: 8px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--color-surface-2);
  margin-bottom: 0.9rem;
}
.progress__seg {
  transition: width 0.4s ease;
}
.progress__seg--sent {
  background: var(--online);
}
.progress__seg--failed {
  background: var(--brand);
}

.rcp__top {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 0.75rem;
}
.rcp__tabs {
  margin-bottom: 0;
}
.rcp__search {
  font: inherit;
  font-size: 0.88rem;
  padding: 0.45rem 0.7rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  min-width: 240px;
}
.rcp__err {
  font-size: 0.8rem;
  color: var(--brand);
  max-width: 320px;
}
.danger-zone {
  margin-top: 1.25rem;
}
.cd-del {
  color: var(--brand);
}
.aud::first-letter {
  text-transform: uppercase;
}
</style>
