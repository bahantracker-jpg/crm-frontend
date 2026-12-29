<template>
  <div class="page settings">
    <PageHeader title="Configuration" subtitle="Company details, document logo and reward points" />

    <div v-if="loading" class="card">Loading…</div>
    <p v-else-if="loadError" class="alert alert-error">{{ loadError }}</p>

    <template v-else>
      <p v-if="!editable" class="alert">Only an admin can change these settings.</p>

      <section class="card">
        <h2>Logo</h2>
        <p class="hint">Printed at the top left of every quotation and invoice PDF.</p>
        <div class="logo-row">
          <div class="logo-box">
            <img v-if="cfg.logo" :src="cfg.logo.src" :width="cfg.logo.width" :height="cfg.logo.height" alt="Current company logo" />
            <span v-else>No logo yet</span>
          </div>
          <div>
            <ul class="specs">
              <li><strong>Best fit: 660 × 210 px</strong> (wide logo)</li>
              <li>PNG with transparent background, or JPG</li>
              <li>Up to 1 MB. Crop empty space around the logo.</li>
              <li>Other shapes are scaled to fit, never stretched.</li>
            </ul>
            <div v-if="editable" class="logo-actions">
              <input ref="fileInput" type="file" accept="image/png,image/jpeg" class="sr-file" aria-label="Logo file" @change="upload" />
              <button type="button" class="btn btn-primary" :disabled="busy" @click="fileInput?.click()">
                {{ cfg.logo ? 'Replace logo' : 'Upload logo' }}
              </button>
              <button v-if="cfg.logo" type="button" class="btn btn-secondary" :disabled="busy" @click="removeLogo">Remove</button>
            </div>
          </div>
        </div>
        <p v-if="logoError" class="alert alert-error" role="alert">{{ logoError }}</p>
      </section>

      <form class="card" @submit.prevent="save">
        <fieldset :disabled="!editable || busy">
          <h2>Company details</h2>
          <div class="form-grid">
            <div class="form-field"><label for="c-name">Company name</label><input id="c-name" v-model.trim="cfg.company_name" maxlength="120" required /></div>
            <div class="form-field"><label for="c-phone">Phone</label><input id="c-phone" v-model.trim="cfg.phone" maxlength="60" /></div>
            <div class="form-field"><label for="c-email">E-mail</label><input id="c-email" v-model.trim="cfg.email" type="email" maxlength="120" /></div>
          </div>
          <div class="form-field"><label for="c-address">Address</label><input id="c-address" v-model.trim="cfg.address" maxlength="255" /></div>

          <h2>Reward points</h2>
          <div class="form-grid">
            <div class="form-field"><label for="r-amount">For every ৳ paid</label><input id="r-amount" v-model.number="cfg.reward_amount" type="number" min="1" step="0.01" required /></div>
            <div class="form-field"><label for="r-points">Client earns points</label><input id="r-points" v-model.number="cfg.reward_points" type="number" min="0" step="1" required /></div>
          </div>
          <p class="hint">{{ rewardExample }} New payments only; points already earned do not change.</p>

          <p v-if="saveError" class="alert alert-error" role="alert">{{ saveError }}</p>
          <button v-if="editable" type="submit" class="btn btn-primary">Save changes</button>
        </fieldset>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { AxiosResponse } from 'axios'
import type { ApiEnvelope } from '@/types/api'
import api, { errorMessage, unwrapData } from '@/api/client'
import PageHeader from '@/components/PageHeader.vue'
import { usePermissions } from '@/composables/usePermissions'
import { useToastStore } from '@/stores/toast'

interface Configuration {
  company_name: string
  address: string
  phone: string
  email: string
  reward_amount: number
  reward_points: number
  logo: { src: string; width: number; height: number } | null
}

const toast = useToastStore()
const { canEdit } = usePermissions()
const editable = computed(() => canEdit('core.settings'))

const cfg = ref<Configuration>({ company_name: '', address: '', phone: '', email: '', reward_amount: 100, reward_points: 1, logo: null })
const loading = ref(true)
const busy = ref(false)
const loadError = ref('')
const logoError = ref('')
const saveError = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

const rewardExample = computed(() => {
  const { reward_amount: amount, reward_points: points } = cfg.value
  if (!(amount > 0) || !(points > 0)) return 'Points are off.'
  const paid = 5000
  return `Example: a ৳${paid.toLocaleString('en-US')} payment earns ${(Math.floor(paid / amount) * points).toLocaleString('en-US')} points.`
})

onMounted(async () => {
  try {
    cfg.value = await unwrapData<Configuration>(api.get('/settings/configuration'))
  } catch (e) {
    loadError.value = errorMessage(e, 'Could not load the configuration.')
  } finally {
    loading.value = false
  }
})

async function save() {
  busy.value = true
  saveError.value = ''
  try {
    const { logo: _logo, ...values } = cfg.value
    cfg.value = await unwrapData<Configuration>(api.put('/settings/configuration', values))
    toast.push('Changes saved', 'success')
  } catch (e) {
    saveError.value = errorMessage(e, 'Could not save the changes.')
  } finally {
    busy.value = false
  }
}

/** Only the logo is taken from the response, so unsaved text edits survive. */
async function upload(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  logoError.value = ''
  if (file.size > 1024 * 1024) {
    logoError.value = 'The logo must be 1 MB or smaller.'
    return
  }
  const body = new FormData()
  body.append('logo', file)
  await changeLogo(() => api.post('/settings/logo', body, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Logo saved')
}

async function removeLogo() {
  if (!confirm('Remove the logo from quotations and invoices?')) return
  await changeLogo(() => api.delete('/settings/logo'), 'Logo removed')
}

async function changeLogo(request: () => Promise<AxiosResponse<ApiEnvelope<Configuration>>>, message: string) {
  busy.value = true
  logoError.value = ''
  try {
    cfg.value.logo = (await unwrapData<Configuration>(request())).logo
    toast.push(message, 'success')
  } catch (e) {
    logoError.value = errorMessage(e, 'Could not change the logo.')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.settings { max-width: 860px; }
.settings .card { margin-bottom: 1.25rem; }
.settings h2 { font-size: 1.05rem; margin: 0 0 0.5rem; }
.settings fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
.settings fieldset h2:not(:first-child) { margin-top: 1.5rem; }
.hint { margin: 0 0 1rem; font-size: 0.9rem; color: var(--color-text-muted); }
.logo-row { display: flex; flex-wrap: wrap; gap: 1.5rem; align-items: flex-start; }
.logo-box { width: 260px; height: 110px; display: grid; place-items: center; background: #fff; border: 1px dashed var(--color-border); border-radius: var(--radius-sm); color: var(--color-text-muted); font-size: 0.9rem; }
.specs { margin: 0 0 0.9rem; padding-left: 1.1rem; font-size: 0.9rem; line-height: 1.7; }
.logo-actions { display: flex; gap: 0.5rem; }
.sr-file { display: none; }
</style>
