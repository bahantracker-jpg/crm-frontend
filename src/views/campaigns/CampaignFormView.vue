<template>
  <div class="page">
    <PageHeader :title="isEdit ? 'Edit campaign' : 'New campaign'" subtitle="Write the message, pick the audience, save as draft">
      <template #actions>
        <RouterLink class="btn btn-secondary" :to="isEdit ? `/campaigns/${id}` : '/campaigns'">Cancel</RouterLink>
        <button type="button" class="btn btn-primary" :disabled="saving || loading" @click="save">
          {{ saving ? 'Saving…' : 'Save draft' }}
        </button>
      </template>
    </PageHeader>

    <div v-if="loading" class="card">Loading…</div>

    <form v-else class="cf-grid" @submit.prevent="save">
      <!-- ── Message ─────────────────────────────────────────── -->
      <section class="card cf-col">
        <h3 class="cf-h">Message</h3>
        <div class="form-field">
          <label for="cf-name">Campaign name</label>
          <input id="cf-name" v-model="form.name" maxlength="160" placeholder="e.g. Eid offer — prepaid customers" required />
          <small v-if="errors.name" class="cf-err">{{ errors.name }}</small>
        </div>

        <div class="form-field">
          <label>Channel</label>
          <div class="seg" role="group" aria-label="Channel">
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': form.channel === 'sms' }" @click="form.channel = 'sms'">SMS</button>
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': form.channel === 'email' }" @click="form.channel = 'email'">E-mail</button>
          </div>
        </div>

        <div v-if="form.channel === 'email'" class="form-field">
          <label for="cf-subject">Subject</label>
          <input id="cf-subject" ref="subjectEl" v-model="form.subject" maxlength="200" placeholder="Subject line" @focus="lastFocus = 'subject'" />
          <small v-if="errors.subject" class="cf-err">{{ errors.subject }}</small>
        </div>

        <div v-if="form.channel === 'email'" class="form-field">
          <label>Format</label>
          <div class="seg" role="group" aria-label="E-mail format">
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': form.body_format === 'text' }" @click="form.body_format = 'text'">Plain text</button>
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': form.body_format === 'html' }" @click="form.body_format = 'html'">Designed HTML</button>
          </div>
          <small class="cf-note">
            {{ isHtml
              ? 'Design the e-mail in Mailchimp, Stripo, Beefree, Unlayer or similar, export the HTML, then paste it or upload the .html file. It is sent exactly as designed.'
              : 'Simple text, sent inside the branded bahantracker layout.' }}
          </small>
        </div>

        <div class="form-field">
          <div class="cf-label-row">
            <label for="cf-body">{{ isHtml ? 'HTML code' : 'Message' }}</label>
            <template v-if="isHtml">
              <input ref="fileEl" type="file" accept=".html,.htm,text/html" hidden @change="loadHtmlFile" />
              <button type="button" class="btn btn-secondary btn-sm" @click="fileEl?.click()">Upload .html file</button>
            </template>
          </div>
          <div class="chips" aria-label="Insert placeholder">
            <span class="chips__hint">Insert:</span>
            <button v-for="p in PLACEHOLDERS" :key="p.token" type="button" class="ph-chip" :title="p.hint" @mousedown.prevent @click="insert(p.token)">
              {{ p.token }}
            </button>
          </div>
          <textarea
            id="cf-body"
            ref="bodyEl"
            v-model="form.body"
            :class="{ 'cf-code': isHtml }"
            :rows="form.channel === 'sms' ? 6 : isHtml ? 14 : 12"
            :maxlength="form.channel === 'sms' ? 1000 : isHtml ? 512000 : 10000"
            :placeholder="
              form.channel === 'sms'
                ? 'Dear {name}, your bahantracker due is {due_amount}. — {company}'
                : isHtml
                  ? 'Paste the full HTML here (<!DOCTYPE html>…</html>)'
                  : 'Write your e-mail…'
            "
            spellcheck="false"
            @focus="lastFocus = 'body'"
          />
          <small v-if="errors.body" class="cf-err">{{ errors.body }}</small>

          <template v-if="isHtml && form.body.trim()">
            <ul v-if="htmlWarnings.length" class="cf-warn">
              <li v-for="w in htmlWarnings" :key="w">{{ w }}</li>
            </ul>
            <div class="html-prev">
              <div class="html-prev__bar">
                <span>Preview{{ previewName ? ` for ${previewName}` : '' }} · {{ (htmlBytes / 1024).toFixed(0) }} KB</span>
                <div class="seg" role="group" aria-label="Preview width">
                  <button type="button" class="seg__btn seg__btn--sm" :class="{ 'seg__btn--on': prevWidth === 'desktop' }" @click="prevWidth = 'desktop'">Desktop</button>
                  <button type="button" class="seg__btn seg__btn--sm" :class="{ 'seg__btn--on': prevWidth === 'mobile' }" @click="prevWidth = 'mobile'">Mobile</button>
                </div>
              </div>
              <!-- sandbox with no permissions: no scripts, no forms, no same-origin access to the CRM -->
              <iframe class="html-prev__frame" :class="{ 'html-prev__frame--mobile': prevWidth === 'mobile' }" sandbox="" :srcdoc="htmlPreview" title="E-mail preview" />
            </div>
          </template>
          <div v-if="form.channel === 'sms'" class="sms-meter" :class="{ 'sms-meter--warn': sms.parts > 3 }">
            <span>
              <strong>{{ sms.chars }}</strong> chars · <strong>{{ sms.parts }}</strong> SMS part{{ sms.parts === 1 ? '' : 's' }}
            </span>
            <span class="sms-meter__enc">{{ sms.unicode ? 'Unicode (Bangla) — 70 / 67 per part' : 'GSM — 160 / 153 per part' }}</span>
          </div>
          <small v-if="!isHtml" class="cf-note">Placeholders are filled per client, so the real length can differ.</small>
        </div>
      </section>

      <!-- ── Audience ────────────────────────────────────────── -->
      <section class="cf-col">
        <div class="card">
          <h3 class="cf-h">Audience</h3>
          <div class="seg seg--full" role="group" aria-label="Audience mode">
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': mode === 'segment' }" @click="mode = 'segment'">Filter clients</button>
            <button type="button" class="seg__btn" :class="{ 'seg__btn--on': mode === 'pick' }" @click="mode = 'pick'">Pick specific clients</button>
          </div>

          <template v-if="mode === 'segment'">
            <div class="aud-group">
              <p class="aud-label">Client type <span v-if="!seg.category.length" class="aud-any">any</span></p>
              <div class="chips">
                <button v-for="o in CLIENT_CATEGORIES" :key="o.value" type="button" class="opt-chip" :class="{ 'opt-chip--on': seg.category.includes(o.value) }" @click="toggle(seg.category, o.value)">
                  {{ o.label }}
                </button>
              </div>
            </div>
            <div class="aud-group">
              <p class="aud-label">Stage <span v-if="!seg.life_stage.length" class="aud-any">any</span></p>
              <div class="chips">
                <button v-for="o in LIFE_STAGES" :key="o.value" type="button" class="opt-chip" :class="{ 'opt-chip--on': seg.life_stage.includes(o.value) }" @click="toggle(seg.life_stage, o.value)">
                  {{ o.label }}
                </button>
              </div>
            </div>
            <div class="aud-group">
              <p class="aud-label">Billing mode <span v-if="!seg.billing_mode.length" class="aud-any">any</span></p>
              <div class="chips">
                <button v-for="o in BILLING_MODES" :key="o.value" type="button" class="opt-chip" :class="{ 'opt-chip--on': seg.billing_mode.includes(o.value) }" @click="toggle(seg.billing_mode, o.value)">
                  {{ o.label }}
                </button>
              </div>
            </div>
            <div class="aud-row">
              <div class="form-field aud-city">
                <label for="cf-city">City</label>
                <input id="cf-city" v-model="seg.city" maxlength="100" placeholder="Any city" />
              </div>
              <label class="switch">
                <input v-model="seg.has_due" type="checkbox" />
                <span class="switch__track" aria-hidden="true"><span class="switch__dot" /></span>
                Only clients with dues
              </label>
            </div>
          </template>

          <template v-else>
            <div class="form-field">
              <label for="cf-pick">Search clients</label>
              <input id="cf-pick" v-model="pickSearch" type="search" placeholder="Type a name…" autocomplete="off" />
            </div>
            <ul v-if="pickSearch.trim()" class="pick-list">
              <li v-for="o in pickMatches" :key="o.value">
                <button type="button" class="pick-item" :class="{ 'pick-item--on': picked.includes(Number(o.value)) }" @click="togglePick(Number(o.value))">
                  <span class="pick-box" aria-hidden="true">{{ picked.includes(Number(o.value)) ? '✓' : '' }}</span>
                  {{ o.label }}
                </button>
              </li>
              <li v-if="!pickMatches.length" class="pick-empty">No client matches “{{ pickSearch }}”.</li>
            </ul>
            <p class="aud-label" style="margin-top: 0.75rem">{{ picked.length }} selected</p>
            <div class="chips">
              <span v-for="cid in picked" :key="cid" class="sel-chip">
                {{ clientName(cid) }}
                <button type="button" :aria-label="`Remove ${clientName(cid)}`" @click="togglePick(cid)">×</button>
              </span>
              <button v-if="picked.length" type="button" class="btn btn-ghost btn-sm" @click="picked = []">Clear all</button>
            </div>
          </template>
        </div>

        <!-- Live preview -->
        <div class="card preview" :class="{ 'preview--busy': previewing }">
          <div class="preview__head">
            <div>
              <p class="kpi-label">Will receive this {{ form.channel === 'sms' ? 'SMS' : 'e-mail' }}</p>
              <p class="preview__big">{{ preview ? preview.reachable.toLocaleString() : '—' }}</p>
            </div>
            <span v-if="previewing" class="preview__spin">Updating…</span>
          </div>
          <p v-if="previewError" class="cf-err">{{ previewError }}</p>
          <template v-else-if="preview">
            <p class="preview__why">
              {{ preview.matched.toLocaleString() }} client{{ preview.matched === 1 ? '' : 's' }} match.
              <template v-if="preview.opted_out"> {{ preview.opted_out }} opted out of marketing.</template>
              <template v-if="preview.no_contact"> {{ preview.no_contact }} have no {{ form.channel === 'sms' ? 'valid mobile number' : 'e-mail address' }}.</template>
            </p>
            <div v-if="preview.matched" class="preview__bar" aria-hidden="true">
              <span class="preview__seg preview__seg--ok" :style="{ width: pct(preview.reachable) }" />
              <span class="preview__seg preview__seg--opt" :style="{ width: pct(preview.opted_out) }" />
              <span class="preview__seg preview__seg--none" :style="{ width: pct(preview.no_contact) }" />
            </div>
            <ul v-if="preview.sample.length" class="preview__sample">
              <li v-for="s in preview.sample" :key="s.id">
                <span>{{ s.name }}</span>
                <span class="mono">{{ s.recipient }}</span>
              </li>
            </ul>
            <p v-else-if="preview.matched === 0" class="cf-note">No client matches these filters.</p>
          </template>
        </div>
      </section>
    </form>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api, { unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import { useClientOptions } from '@/composables/useClientOptions'
import { useToastStore } from '@/stores/toast'
import { BILLING_MODES, CLIENT_CATEGORIES, LIFE_STAGES } from '@/constants/options'
import type { AudiencePreview, BodyFormat, CampaignChannel, CampaignDetail, CampaignFilters, CampaignPayload, Campaign } from '@/types/campaign'

const PLACEHOLDERS = [
  { token: '{name}', hint: 'Client name' },
  { token: '{contact}', hint: 'Contact person (falls back to client name)' },
  { token: '{due_amount}', hint: 'Outstanding due, e.g. BDT 1,200.00' },
  { token: '{company}', hint: 'Your company name' },
]

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const clientOptions = useClientOptions()

const id = computed(() => (route.params.id ? Number(route.params.id) : null))
const isEdit = computed(() => id.value !== null)

const form = reactive({ name: '', channel: 'sms' as CampaignChannel, body_format: 'text' as BodyFormat, subject: '', body: '' })
const mode = ref<'segment' | 'pick'>('segment')
const seg = reactive({ category: [] as string[], life_stage: [] as string[], billing_mode: [] as string[], city: '', has_due: false })
const picked = ref<number[]>([])
const pickSearch = ref('')

const loading = ref(false)
const saving = ref(false)
const errors = reactive<Record<string, string>>({})

// ── message editing ──────────────────────────────────────────────────
const bodyEl = ref<HTMLTextAreaElement | null>(null)
const subjectEl = ref<HTMLInputElement | null>(null)
const lastFocus = ref<'body' | 'subject'>('body')

async function insert(token: string) {
  const useSubject = lastFocus.value === 'subject' && form.channel === 'email' && subjectEl.value
  const el = useSubject ? subjectEl.value! : bodyEl.value
  const key = useSubject ? 'subject' : 'body'
  const text = form[key]
  const start = el?.selectionStart ?? text.length
  const end = el?.selectionEnd ?? text.length
  form[key] = text.slice(0, start) + token + text.slice(end)
  await nextTick()
  if (el) {
    el.focus()
    el.setSelectionRange(start + token.length, start + token.length)
  }
}

// ── designed HTML e-mail ─────────────────────────────────────────────
const isHtml = computed(() => form.channel === 'email' && form.body_format === 'html')
const fileEl = ref<HTMLInputElement | null>(null)
const prevWidth = ref<'desktop' | 'mobile'>('desktop')

function loadHtmlFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > 512000) {
    toast.push('That file is over 500 KB. Export a lighter version (host images online).', 'error')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    form.body = String(reader.result ?? '')
    if (!form.name.trim()) form.name = file.name.replace(/\.html?$/i, '')
  }
  reader.readAsText(file)
}

const htmlBytes = computed(() => new Blob([form.body]).size)
const previewName = computed(() => preview.value?.sample[0]?.name ?? '')

function escapeHtml(v: string) {
  return v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

// Same filling as the server does, with a sample client, so the preview matches the real mail.
const htmlPreview = computed(() => {
  const name = escapeHtml(previewName.value || 'Customer')
  return form.body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replaceAll('{name}', name)
    .replaceAll('{contact}', name)
    .replaceAll('{due_amount}', 'BDT 1,200.00')
    .replaceAll('{company}', 'bahantracker')
})

const htmlWarnings = computed(() => {
  const b = form.body
  const w: string[] = []
  if (/\*\|[A-Z0-9_:]+\|\*/.test(b)) {
    w.push('Mailchimp merge tags like *|FNAME|* or *|UNSUB|* are not filled here. Use {name}, {contact}, {due_amount}, {company} instead, or remove them.')
  }
  if (/<img\b[^>]*\ssrc=["'](?!https?:|data:|cid:)/i.test(b)) {
    w.push('Some images use a local path. Images must be hosted online (https://…) or recipients will see broken images.')
  }
  if (/<script\b/i.test(b)) w.push('Scripts are removed before sending — e-mail clients block them anyway.')
  if (htmlBytes.value > 102 * 1024) w.push('Over 102 KB — Gmail will clip this e-mail and hide the bottom part behind “View entire message”.')
  return w
})

// GSM 03.38 basic set; characters in the extension table count double.
const GSM_BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
)
const GSM_EXT = new Set('^{}\\[~]|€\f')

const sms = computed(() => {
  const chars = Array.from(form.body)
  const unicode = chars.some((c) => !GSM_BASIC.has(c) && !GSM_EXT.has(c))
  let units: number
  if (unicode) {
    // UCS-2 counts UTF-16 code units (emoji take two).
    units = form.body.length
  } else {
    units = chars.reduce((n, c) => n + (GSM_EXT.has(c) ? 2 : 1), 0)
  }
  const single = unicode ? 70 : 160
  const multi = unicode ? 67 : 153
  const parts = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / multi)
  return { chars: units, parts, unicode }
})

// ── audience ─────────────────────────────────────────────────────────
function toggle(list: string[], v: string) {
  const i = list.indexOf(v)
  if (i >= 0) list.splice(i, 1)
  else list.push(v)
}
function togglePick(cid: number) {
  picked.value = picked.value.includes(cid) ? picked.value.filter((x) => x !== cid) : [...picked.value, cid]
}
const pickMatches = computed(() => {
  const s = pickSearch.value.trim().toLowerCase()
  if (!s) return []
  return clientOptions.value.filter((o) => o.label.toLowerCase().includes(s)).slice(0, 30)
})
function clientName(cid: number) {
  return clientOptions.value.find((o) => Number(o.value) === cid)?.label ?? `Client #${cid}`
}

const filters = computed<CampaignFilters>(() => {
  if (mode.value === 'pick') return { client_ids: [...picked.value] }
  const f: CampaignFilters = {}
  if (seg.category.length) f.category = [...seg.category]
  if (seg.life_stage.length) f.life_stage = [...seg.life_stage]
  if (seg.billing_mode.length) f.billing_mode = [...seg.billing_mode]
  if (seg.city.trim()) f.city = seg.city.trim()
  if (seg.has_due) f.has_due = true
  return f
})

// ── live preview ─────────────────────────────────────────────────────
const preview = ref<AudiencePreview | null>(null)
const previewing = ref(false)
const previewError = ref('')
let previewTimer: ReturnType<typeof setTimeout> | undefined
let previewSeq = 0

function pct(n: number) {
  const total = preview.value?.matched ?? 0
  return total ? `${(n / total) * 100}%` : '0%'
}

async function runPreview() {
  const mine = ++previewSeq
  if (mode.value === 'pick' && !picked.value.length) {
    preview.value = { matched: 0, reachable: 0, opted_out: 0, no_contact: 0, sample: [] }
    previewing.value = false
    previewError.value = ''
    return
  }
  previewing.value = true
  try {
    const res = await unwrapData<AudiencePreview>(api.post('/campaigns/preview', { channel: form.channel, filters: filters.value }))
    if (mine !== previewSeq) return
    preview.value = res
    previewError.value = ''
  } catch (e) {
    if (mine !== previewSeq) return
    previewError.value = errMsg(e, 'Could not count the audience')
  } finally {
    if (mine === previewSeq) previewing.value = false
  }
}

watch(
  () => [form.channel, JSON.stringify(filters.value)],
  () => {
    if (loading.value) return
    clearTimeout(previewTimer)
    previewing.value = true
    previewTimer = setTimeout(runPreview, 400)
  },
)

// ── load / save ──────────────────────────────────────────────────────
function errMsg(e: unknown, fallback: string) {
  const data = (e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }).response?.data
  const first = data?.errors ? Object.values(data.errors).flat()[0] : undefined
  return first ?? data?.message ?? fallback
}

async function load() {
  if (!id.value) return
  loading.value = true
  try {
    const c = await unwrapData<CampaignDetail>(api.get(`/campaigns/${id.value}`))
    if (!c.editable) {
      toast.push('This campaign can no longer be edited. Duplicate it instead.', 'error')
      router.replace(`/campaigns/${c.id}`)
      return
    }
    form.name = c.name
    form.channel = c.channel
    form.subject = c.subject ?? ''
    form.body_format = c.body_format ?? 'text'
    form.body = c.body
    const f = c.filters ?? {}
    if (f.client_ids?.length) {
      mode.value = 'pick'
      picked.value = [...f.client_ids]
    } else {
      seg.category = [...(f.category ?? [])]
      seg.life_stage = [...(f.life_stage ?? [])]
      seg.billing_mode = [...(f.billing_mode ?? [])]
      seg.city = f.city ?? ''
      seg.has_due = !!f.has_due
    }
    preview.value = c.preview
  } catch (e) {
    toast.push(errMsg(e, 'Campaign not found'), 'error')
    router.replace('/campaigns')
  } finally {
    loading.value = false
  }
}

async function save() {
  for (const k of Object.keys(errors)) delete errors[k]
  if (!form.name.trim()) errors.name = 'Give the campaign a name.'
  if (form.channel === 'email' && !form.subject.trim()) errors.subject = 'E-mail campaigns need a subject.'
  if (!form.body.trim()) errors.body = isHtml.value ? 'Paste or upload the HTML.' : 'Write the message.'
  if (mode.value === 'pick' && !picked.value.length) {
    toast.push('Pick at least one client, or switch to filters.', 'error')
    return
  }
  if (Object.keys(errors).length) return

  const payload: CampaignPayload = {
    name: form.name.trim(),
    channel: form.channel,
    subject: form.channel === 'email' ? form.subject.trim() : null,
    body: form.body,
    body_format: form.channel === 'email' ? form.body_format : 'text',
    filters: filters.value,
  }
  saving.value = true
  try {
    const saved = isEdit.value
      ? await unwrapData<Campaign>(api.put(`/campaigns/${id.value}`, payload))
      : await unwrapData<Campaign>(api.post('/campaigns', payload))
    toast.push(isEdit.value ? 'Campaign updated' : 'Campaign saved as draft', 'success')
    router.push(`/campaigns/${saved.id}`)
  } catch (e) {
    const data = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data
    for (const [k, v] of Object.entries(data?.errors ?? {})) errors[k.split('.')[0]!] = v[0] ?? ''
    toast.push(errMsg(e, 'Save failed'), 'error')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await load()
  if (!preview.value) runPreview()
})
</script>

<style scoped>
.cf-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}
@media (max-width: 960px) {
  .cf-grid {
    grid-template-columns: 1fr;
  }
}
.cf-col {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
section.card.cf-col {
  gap: 0;
}
.cf-h {
  font-family: var(--font-display);
  font-size: 1rem;
  margin: 0 0 1rem;
}
.cf-err {
  color: var(--brand);
  font-size: 0.8rem;
}
.cf-note {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}
.form-field textarea {
  resize: vertical;
  line-height: 1.5;
}
.form-field textarea.cf-code {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  line-height: 1.45;
  white-space: pre;
  tab-size: 2;
}
.cf-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.cf-warn {
  margin: 0.5rem 0 0;
  padding: 0.55rem 0.8rem 0.55rem 1.8rem;
  background: var(--warn-soft);
  border-radius: var(--radius-sm);
  font-size: 0.8rem;
  line-height: 1.45;
}
.html-prev {
  margin-top: 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  background: var(--color-surface-2);
}
.html-prev__bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.6rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}
.html-prev__frame {
  display: block;
  width: 100%;
  height: 560px;
  border: 0;
  background: #fff;
  margin: 0 auto;
  transition: width var(--transition);
}
.html-prev__frame--mobile {
  width: 375px;
  max-width: 100%;
  border-left: 1px solid var(--color-border);
  border-right: 1px solid var(--color-border);
}
.seg__btn--sm {
  padding: 0.2rem 0.65rem;
  font-size: 0.75rem;
}

/* segmented control */
.seg {
  display: inline-flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
  align-self: flex-start;
}
.seg--full {
  display: flex;
  margin-bottom: 1rem;
}
.seg--full .seg__btn {
  flex: 1;
}
.seg__btn {
  border: none;
  background: var(--color-surface);
  padding: 0.5rem 1.1rem;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
}
.seg__btn + .seg__btn {
  border-left: 1px solid var(--color-border);
}
.seg__btn--on {
  background: var(--ink);
  color: #fff;
}

/* chips */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}
.chips__hint {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.ph-chip {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  border: 1px dashed var(--brand);
  color: var(--brand-deep);
  background: var(--brand-soft);
  border-radius: 999px;
  padding: 0.15rem 0.6rem;
  cursor: pointer;
}
.ph-chip:hover {
  background: var(--brand);
  color: #fff;
}
.opt-chip {
  font: inherit;
  font-size: 0.82rem;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.25rem 0.75rem;
  cursor: pointer;
}
.opt-chip--on {
  background: var(--brand);
  border-color: var(--brand);
  color: #fff;
}
.sel-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.82rem;
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: 999px;
  padding: 0.2rem 0.3rem 0.2rem 0.7rem;
}
.sel-chip button {
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 1rem;
  line-height: 1;
  color: var(--color-text-muted);
}

/* sms meter */
.sms-meter {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  font-size: 0.82rem;
  padding: 0.45rem 0.7rem;
  background: var(--color-surface-2);
  border-radius: var(--radius-sm);
}
.sms-meter--warn {
  background: var(--warn-soft);
}
.sms-meter__enc {
  color: var(--color-text-muted);
}

/* audience */
.aud-group {
  margin-bottom: 1rem;
}
.aud-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  margin: 0 0 0.4rem;
}
.aud-any {
  font-weight: 400;
  font-style: italic;
}
.aud-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: flex-end;
}
.aud-city {
  flex: 1 1 180px;
  margin-bottom: 0;
}
.switch {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.88rem;
  font-weight: 500;
  cursor: pointer;
  padding-bottom: 0.6rem;
}
.switch input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.switch__track {
  width: 36px;
  height: 20px;
  border-radius: 999px;
  background: var(--color-border);
  position: relative;
  transition: background var(--transition);
}
.switch__dot {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  transition: transform var(--transition);
}
.switch input:checked + .switch__track {
  background: var(--brand);
}
.switch input:checked + .switch__track .switch__dot {
  transform: translateX(16px);
}
.switch input:focus-visible + .switch__track {
  box-shadow: 0 0 0 3px rgba(225, 37, 27, 0.2);
}
.pick-list {
  list-style: none;
  margin: 0;
  padding: 0.25rem;
  max-height: 220px;
  overflow: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
}
.pick-item {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  width: 100%;
  text-align: left;
  border: none;
  background: transparent;
  font: inherit;
  font-size: 0.88rem;
  padding: 0.35rem 0.5rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.pick-item:hover {
  background: var(--color-surface-2);
}
.pick-item--on {
  font-weight: 600;
}
.pick-box {
  width: 16px;
  height: 16px;
  border: 1px solid var(--color-border);
  border-radius: 3px;
  display: grid;
  place-items: center;
  font-size: 0.7rem;
  color: #fff;
}
.pick-item--on .pick-box {
  background: var(--brand);
  border-color: var(--brand);
}
.pick-empty {
  padding: 0.5rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

/* preview */
.preview {
  border-top: 3px solid var(--brand);
  transition: opacity var(--transition);
}
.preview--busy .preview__big {
  opacity: 0.45;
}
.preview__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.preview__big {
  font-family: var(--font-display);
  font-size: 2.6rem;
  font-weight: 700;
  line-height: 1;
  color: var(--ink);
}
.preview__spin {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.preview__why {
  margin-top: 0.6rem !important;
  font-size: 0.88rem;
  color: var(--color-text-muted);
}
.preview__bar {
  display: flex;
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: var(--color-surface-2);
  margin: 0.75rem 0;
}
.preview__seg--ok {
  background: var(--online);
}
.preview__seg--opt {
  background: var(--warn);
}
.preview__seg--none {
  background: var(--color-border);
}
.preview__sample {
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.85rem;
}
.preview__sample li {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.35rem 0;
  border-top: 1px solid var(--color-border-soft);
}
.preview__sample .mono {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}
</style>
