<template>
  <div class="form-field">
    <label>Name</label>
    <input v-model="form.name" required maxlength="255" />
  </div>
  <div class="form-grid">
    <div class="form-field">
      <label>Phone</label>
      <input v-model="form.work_phone" type="tel" maxlength="50" />
    </div>
    <div class="form-field">
      <label>Alternative phone</label>
      <input v-model="form.alt_phone" type="tel" maxlength="50" />
    </div>
  </div>
  <div class="form-field">
    <label>Email</label>
    <input v-model="form.email" type="email" />
  </div>
  <div class="form-field">
    <label>Address</label>
    <textarea v-model="form.address" rows="2" />
  </div>
  <div class="form-grid">
    <div class="form-field">
      <label>Life stage</label>
      <select v-model="form.life_stage">
        <option v-for="s in stages" :key="s" :value="s">{{ lifeStageLabel(s) }}</option>
      </select>
    </div>
    <div class="form-field">
      <label>Category</label>
      <select v-model="form.category">
        <option v-for="c in CLIENT_CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
      </select>
    </div>
  </div>
  <div class="form-field">
    <label>Billing mode</label>
    <div class="mode-toggle" role="group" aria-label="Billing mode">
      <button
        v-for="m in BILLING_MODES"
        :key="m.value"
        type="button"
        class="mode-toggle__btn"
        :class="{ 'mode-toggle__btn--active': form.billing_mode === m.value }"
        @click="form.billing_mode = m.value as BillingMode"
      >
        {{ m.label }}
      </button>
    </div>
  </div>
  <template v-if="isCompanyCategory(form.category)">
    <p class="form-section-label">Company details</p>
    <div class="form-field">
      <label>Company name</label>
      <input v-model="form.company_name" maxlength="255" />
    </div>
    <div class="form-grid">
      <div class="form-field">
        <label>BIN</label>
        <input v-model="form.bin" maxlength="50" />
      </div>
      <div class="form-field">
        <label>Grace days</label>
        <input v-model.number="form.grace_days" type="number" min="0" max="90" required />
      </div>
    </div>
    <div class="form-field">
      <label>Office address</label>
      <textarea v-model="form.office_address" rows="2" />
    </div>
    <p class="form-section-label">Contact person</p>
    <div class="form-grid">
      <div class="form-field">
        <label>Contact name</label>
        <input v-model="form.contact_person_name" maxlength="255" />
      </div>
      <div class="form-field">
        <label>Designation</label>
        <input v-model="form.contact_person_designation" maxlength="100" />
      </div>
      <div class="form-field">
        <label>Contact phone</label>
        <input v-model="form.contact_person_phone" type="tel" maxlength="50" />
      </div>
      <div class="form-field">
        <label>Contact alternative phone</label>
        <input v-model="form.contact_person_alt_phone" type="tel" maxlength="50" />
      </div>
    </div>
    <div class="form-field">
      <label>Contact email</label>
      <input v-model="form.contact_person_email" type="email" />
    </div>
  </template>
  <label class="form-field" style="flex-direction: row; align-items: center; gap: 0.5rem"><input v-model="form.marketing_opt_out" type="checkbox" /> Do not send marketing campaigns</label>
</template>

<script setup lang="ts">
import { BILLING_MODES, CLIENT_CATEGORIES } from '@/constants/options'
import { isCompanyCategory, type ClientForm } from '@/composables/useClientForm'
import { LIFE_STAGE_LABELS, lifeStageLabel } from '@/composables/useLifeStages'
import type { BillingMode, ClientLifeStage } from '@/types/client'

const form = defineModel<ClientForm>({ required: true })
const stages = Object.keys(LIFE_STAGE_LABELS) as ClientLifeStage[]
</script>

<style scoped>
.form-section-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-primary);
  margin: 0.5rem 0;
}
.mode-toggle {
  display: inline-flex;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}
.mode-toggle__btn {
  padding: 0.45rem 1.1rem;
  border: none;
  background: var(--color-surface);
  color: var(--color-text-muted);
  font: inherit;
  cursor: pointer;
}
.mode-toggle__btn--active {
  background: var(--color-primary);
  color: white;
}
</style>
