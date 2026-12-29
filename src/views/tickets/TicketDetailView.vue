<template>
  <div class="page">
    <PageHeader :title="ticket?.subject ?? 'Ticket'" :subtitle="ticket ? `${ticket.number ?? '#' + ticket.id} · ${ticket.client?.name ?? 'No client'}` : 'Ticket'">
      <template #actions>
        <button v-if="ticket && ticket.status !== 'closed' && canEdit('support.tickets')" class="btn btn-secondary" type="button" @click="closeTicket">Close ticket</button>
        <button v-if="canDestroy('support.tickets')" class="btn btn-ghost btn-danger" type="button" @click="deleteTicket">Delete</button>
        <BackButton fallback="/tickets" />
      </template>
    </PageHeader>

    <div v-if="store.loading && !ticket" class="card">Loading…</div>
    <div v-else-if="!ticket" class="card table-empty">Ticket not found.</div>

    <div v-else class="ticket-layout">
      <!-- Conversation -->
      <section class="card thread-card">
        <div class="thread-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            class="thread-tab"
            :class="{ 'thread-tab--on': tab === 'customer' }"
            :aria-selected="tab === 'customer'"
            @click="tab = 'customer'"
          >
            Customer conversation <span class="count">{{ customerThread.length }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="thread-tab thread-tab--internal"
            :class="{ 'thread-tab--on': tab === 'internal' }"
            :aria-selected="tab === 'internal'"
            @click="tab = 'internal'"
          >
            Internal notes <span class="count">{{ internalThread.length }}</span>
          </button>
        </div>

        <p class="thread-hint">
          <template v-if="tab === 'customer'">
            Everything here is part of the conversation with {{ ticket.client?.name ?? 'the client' }}. Replies can be sent to them by e-mail/SMS.
          </template>
          <template v-else>Staff-only. Never sent or shown to the client.</template>
        </p>

        <div v-if="tab === 'customer' && ticket.description" class="msg msg--customer">
          <div class="msg-meta"><strong>Original request</strong> · {{ fmt(ticket.created_at) }}</div>
          <p class="msg-body">{{ ticket.description }}</p>
        </div>

        <div class="thread">
          <article
            v-for="c in visible"
            :key="c.id"
            class="msg"
            :class="{ 'msg--customer': c.from_customer, 'msg--internal': c.is_internal, 'msg--staff': !c.from_customer && !c.is_internal }"
          >
            <div class="msg-meta">
              <strong>{{ c.from_customer ? (ticket.client?.name ?? 'Customer') : (c.user?.name ?? 'Staff') }}</strong>
              <span v-if="c.from_customer" class="tag">customer · logged by {{ c.user?.name ?? 'staff' }}</span>
              <span v-else-if="c.notified_customer" class="tag tag--ok">sent to customer</span>
              · {{ fmt(c.created_at) }}
            </div>
            <p class="msg-body">{{ c.body }}</p>
            <button v-if="c.attachment" type="button" class="attach" @click="download(c)">
              📎 {{ c.attachment.name }} <span class="muted">({{ kb(c.attachment.size) }})</span>
            </button>
          </article>
          <p v-if="!visible.length" class="muted empty">{{ tab === 'customer' ? 'No messages with the customer yet.' : 'No internal notes yet.' }}</p>
        </div>

        <form v-if="canEdit('support.tickets') || canCreate('support.tickets')" class="composer" @submit.prevent="post">
          <div v-if="tab === 'customer'" class="composer-mode">
            <label><input v-model="fromCustomer" type="radio" :value="false" /> Reply to customer</label>
            <label><input v-model="fromCustomer" type="radio" :value="true" /> Log a message from the customer (call, e-mail, WhatsApp)</label>
          </div>
          <textarea
            v-model="body"
            rows="3"
            maxlength="5000"
            required
            :placeholder="tab === 'internal' ? 'Write an internal note…' : fromCustomer ? 'What did the customer say?' : 'Write your reply…'"
          />
          <div class="composer-foot">
            <label class="file-pick">
              <input ref="fileInput" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.xlsx,.docx" @change="pickFile" />
              <span>{{ file ? file.name : 'Attach file (max 5 MB)' }}</span>
            </label>
            <button v-if="file" type="button" class="btn btn-ghost btn-sm" @click="clearFile">Remove</button>
            <span class="spacer" />
            <label v-if="tab === 'customer' && !fromCustomer" class="notify">
              <input v-model="notify" type="checkbox" />
              Send to customer by e-mail/SMS
            </label>
            <button type="submit" class="btn btn-primary" :disabled="posting || !body.trim()">
              {{ posting ? 'Saving…' : tab === 'internal' ? 'Add note' : fromCustomer ? 'Log message' : notify ? 'Send reply' : 'Save reply' }}
            </button>
          </div>
          <p v-if="tab === 'customer' && fromCustomer && ['resolved', 'closed'].includes(ticket.status)" class="muted small">
            Logging a customer message reopens this ticket.
          </p>
        </form>
      </section>

      <!-- Side panel -->
      <aside class="side">
        <section class="card">
          <h3 class="side-h">Details</h3>
          <dl class="kv">
            <dt>Status</dt>
            <dd>
              <select v-if="canEdit('support.tickets')" :value="ticket.status" :disabled="busy" @change="changeStatus">
                <option value="open">Open</option>
                <option value="in_progress">In progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
              <StatusBadge v-else :status="ticket.status" />
            </dd>
            <dt>Assignee</dt>
            <dd>
              <select v-if="canEdit('support.tickets')" :value="ticket.assigned_to ?? ''" :disabled="busy" @change="changeAssignee">
                <option value="">Unassigned</option>
                <option v-for="u in users" :key="u.id" :value="u.id">{{ u.name }}</option>
              </select>
              <span v-else>{{ ticket.assignee?.name ?? 'Unassigned' }}</span>
            </dd>
            <dt>Priority</dt>
            <dd class="cap">{{ ticket.priority }}</dd>
            <dt>Type</dt>
            <dd>{{ ticket.type?.name ?? '—' }}</dd>
            <dt>Client</dt>
            <dd>
              <RouterLink v-if="ticket.client" class="link" :to="`/clients/${ticket.client.id}`">{{ ticket.client.name }}</RouterLink>
              <span v-else>—</span>
            </dd>
            <dt>Opened</dt>
            <dd>{{ fmt(ticket.created_at) }}</dd>
          </dl>
        </section>

        <section class="card">
          <h3 class="side-h">History</h3>
          <ol class="timeline">
            <li v-for="e in [...(ticket.events ?? [])].reverse()" :key="e.id">
              <span class="tl-what">{{ eventLabel(e.event, e.from_status, e.to_status) }}</span>
              <span class="tl-when">{{ e.user?.name ?? 'System' }} · {{ fmt(e.created_at) }}</span>
              <span v-if="e.note && e.event !== 'comment'" class="tl-note">{{ e.note }}</span>
            </li>
          </ol>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import { downloadFile } from '@/api/download'
import { useTicketsStore } from '@/stores/tickets'
import { useToastStore } from '@/stores/toast'
import { usePermissions } from '@/composables/usePermissions'
import PageHeader from '@/components/PageHeader.vue'
import BackButton from '@/components/BackButton.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import type { Paginated } from '@/types/api'
import type { TicketComment } from '@/types/ticket'

type UserLite = { id: number; name: string }

const route = useRoute()
const router = useRouter()
const store = useTicketsStore()
const toast = useToastStore()
const { canEdit, canCreate, canDestroy } = usePermissions()

const ticketId = Number(route.params.id)
const ticket = computed(() => store.current)
const comments = computed<TicketComment[]>(() => store.comments)
const customerThread = computed(() => comments.value.filter((c) => !c.is_internal))
const internalThread = computed(() => comments.value.filter((c) => c.is_internal))

const tab = ref<'customer' | 'internal'>(route.query.thread === 'internal' ? 'internal' : 'customer')
const visible = computed(() => (tab.value === 'customer' ? customerThread.value : internalThread.value))

const body = ref('')
const fromCustomer = ref(false)
const notify = ref(true)
const file = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const posting = ref(false)
const busy = ref(false)
const users = ref<UserLite[]>([])

watch(tab, (t) => router.replace({ query: { ...route.query, thread: t === 'internal' ? 'internal' : undefined } }))

onMounted(async () => {
  await store.fetchOne(ticketId)
  try {
    const data = await unwrapData<UserLite[] | Paginated<UserLite>>(api.get('/users', { params: { per_page: 200 } }))
    users.value = Array.isArray(data) ? data : (data.data ?? [])
  } catch {
    /* picker stays empty */
  }
})

function errMsg(e: unknown, fallback: string) {
  const res = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
  const first = res?.errors ? Object.values(res.errors).flat()[0] : undefined
  return first ?? res?.message ?? fallback
}

function fmt(iso?: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function kb(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

function eventLabel(event: string, from?: string | null, to?: string | null) {
  if (event === 'comment') return 'Message added'
  if (event === 'status' || (from && to && from !== to)) return `Status ${from ?? '—'} → ${to ?? '—'}`
  return event.charAt(0).toUpperCase() + event.slice(1).replace(/_/g, ' ')
}

function pickFile(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0] ?? null
  if (f && f.size > 5 * 1024 * 1024) {
    toast.push('File is larger than 5 MB', 'error')
    clearFile()
    return
  }
  file.value = f
}

function clearFile() {
  file.value = null
  if (fileInput.value) fileInput.value.value = ''
}

async function post() {
  posting.value = true
  try {
    const form = new FormData()
    form.append('body', body.value.trim())
    form.append('thread', tab.value)
    if (tab.value === 'customer') {
      form.append('from_customer', fromCustomer.value ? '1' : '0')
      form.append('notify', !fromCustomer.value && notify.value ? '1' : '0')
    }
    if (file.value) form.append('attachment', file.value)
    await api.post(`/tickets/${ticketId}/comments`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
    const sent = tab.value === 'customer' && !fromCustomer.value && notify.value
    body.value = ''
    clearFile()
    await store.fetchOne(ticketId)
    toast.push(sent ? 'Reply saved and queued to the customer' : 'Saved', 'success')
  } catch (e) {
    toast.push(errMsg(e, 'Could not save'), 'error')
  } finally {
    posting.value = false
  }
}

async function download(c: TicketComment) {
  try {
    await downloadFile(`/tickets/${ticketId}/comments/${c.id}/attachment`, c.attachment?.name ?? 'attachment')
  } catch {
    toast.push('Download failed', 'error')
  }
}

async function changeStatus(e: Event) {
  const status = (e.target as HTMLSelectElement).value
  busy.value = true
  try {
    await store.update(ticketId, { status })
    await store.fetchOne(ticketId)
    toast.push('Status updated', 'success')
  } catch (err) {
    toast.push(errMsg(err, 'Update failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function changeAssignee(e: Event) {
  const val = (e.target as HTMLSelectElement).value
  busy.value = true
  try {
    if (val) await store.assign(ticketId, Number(val))
    else await store.update(ticketId, { assigned_to: null })
    await store.fetchOne(ticketId)
    toast.push('Assignee updated', 'success')
  } catch (err) {
    toast.push(errMsg(err, 'Assign failed'), 'error')
  } finally {
    busy.value = false
  }
}

async function closeTicket() {
  try {
    await api.post(`/tickets/${ticketId}/close`, {})
    await store.fetchOne(ticketId)
    toast.push('Ticket closed', 'success')
  } catch (err) {
    toast.push(errMsg(err, 'Close failed'), 'error')
  }
}

async function deleteTicket() {
  if (!confirm('Delete this ticket? This cannot be undone.')) return
  try {
    await store.destroy(ticketId)
    toast.push('Ticket deleted', 'success')
    router.push('/tickets')
  } catch (err) {
    toast.push(errMsg(err, 'Delete failed'), 'error')
  }
}
</script>

<style scoped>
.ticket-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 1.25rem;
  align-items: start;
}
@media (max-width: 960px) {
  .ticket-layout {
    grid-template-columns: 1fr;
  }
}
.thread-tabs {
  display: flex;
  gap: 0.25rem;
  border-bottom: 1px solid var(--color-border, #e5e5e5);
  margin-bottom: 0.75rem;
}
.thread-tab {
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 0.55rem 0.9rem;
  font-weight: 600;
  color: var(--color-text-muted, #666);
  cursor: pointer;
}
.thread-tab--on {
  color: #e1251b;
  border-bottom-color: #e1251b;
}
.thread-tab--internal.thread-tab--on {
  color: #8a5a00;
  border-bottom-color: #d99a00;
}
.count {
  display: inline-block;
  min-width: 1.4rem;
  padding: 0 0.35rem;
  margin-left: 0.25rem;
  border-radius: 999px;
  background: #f1f1f1;
  font-size: 0.75rem;
  color: #444;
}
.thread-hint {
  font-size: 0.8rem;
  color: var(--color-text-muted, #666);
  margin: 0 0 0.75rem;
}
.thread {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  margin-bottom: 1rem;
}
.msg {
  border-radius: 10px;
  padding: 0.65rem 0.85rem;
  max-width: 88%;
  border: 1px solid var(--color-border, #e5e5e5);
  margin-bottom: 0.6rem;
}
.msg--customer {
  background: #f6f7f9;
  align-self: flex-start;
}
.msg--staff {
  background: rgba(225, 37, 27, 0.06);
  border-color: rgba(225, 37, 27, 0.25);
  align-self: flex-end;
}
.msg--internal {
  background: #fff8e6;
  border-color: #f2d58c;
  max-width: 100%;
}
.msg-meta {
  font-size: 0.78rem;
  color: var(--color-text-muted, #666);
  margin-bottom: 0.25rem;
}
.msg-body {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}
.tag {
  display: inline-block;
  margin-left: 0.35rem;
  padding: 0 0.4rem;
  border-radius: 4px;
  background: #ececec;
  font-size: 0.7rem;
}
.tag--ok {
  background: #e3f5e9;
  color: #157f3b;
}
.attach {
  margin-top: 0.4rem;
  background: #fff;
  border: 1px dashed #ccc;
  border-radius: 6px;
  padding: 0.25rem 0.5rem;
  font-size: 0.8rem;
  cursor: pointer;
}
.empty {
  padding: 1rem 0;
}
.composer {
  border-top: 1px solid var(--color-border, #e5e5e5);
  padding-top: 0.9rem;
}
.composer textarea {
  width: 100%;
  resize: vertical;
  font: inherit;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--color-border, #ddd);
  border-radius: 8px;
}
.composer-mode {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  font-size: 0.85rem;
  margin-bottom: 0.5rem;
}
.composer-mode input,
.notify input {
  accent-color: #e1251b;
}
.composer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-top: 0.5rem;
}
.spacer {
  flex: 1;
}
.file-pick {
  position: relative;
  font-size: 0.8rem;
  color: var(--color-text-muted, #666);
  cursor: pointer;
  border: 1px dashed #ccc;
  border-radius: 6px;
  padding: 0.3rem 0.6rem;
}
.file-pick input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.notify {
  font-size: 0.85rem;
  display: inline-flex;
  gap: 0.35rem;
  align-items: center;
}
.small {
  font-size: 0.78rem;
  margin: 0.4rem 0 0;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.side-h {
  margin: 0 0 0.6rem;
  font-size: 0.95rem;
}
.kv {
  display: grid;
  grid-template-columns: 90px 1fr;
  gap: 0.5rem 0.75rem;
  margin: 0;
  font-size: 0.875rem;
}
.kv dt {
  color: var(--color-text-muted, #666);
}
.kv dd {
  margin: 0;
}
.kv select {
  width: 100%;
  padding: 0.3rem 0.45rem;
  border: 1px solid var(--color-border, #ddd);
  border-radius: 6px;
  background: #fff;
}
.cap {
  text-transform: capitalize;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 420px;
  overflow: auto;
}
.timeline li {
  display: flex;
  flex-direction: column;
  padding: 0.45rem 0 0.45rem 0.75rem;
  border-left: 2px solid #eee;
  font-size: 0.82rem;
}
.tl-what {
  font-weight: 600;
}
.tl-when,
.tl-note {
  color: var(--color-text-muted, #666);
}
</style>
