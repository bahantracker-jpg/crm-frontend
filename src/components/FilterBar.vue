<template>
  <div class="filter-bar">
    <template v-for="f in fields" :key="f.key">
      <label v-if="f.type === 'search'" class="fb-field fb-search">
        <svg class="fb-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input v-model="model[f.key]" type="search" :placeholder="f.placeholder ?? 'Search…'" />
      </label>
      <label v-else-if="f.type === 'select'" class="fb-field">
        <span>{{ f.label }}</span>
        <select v-model="model[f.key]">
          <option value="">{{ f.allLabel ?? 'All' }}</option>
          <option v-for="o in f.options ?? []" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <label v-else-if="f.type === 'date'" class="fb-field">
        <span>{{ f.label }}</span>
        <input v-model="model[f.key]" type="date" />
      </label>
    </template>
    <button v-if="active" type="button" class="btn btn-ghost btn-sm fb-reset" @click="$emit('reset')">Clear filters</button>
    <span v-if="total !== undefined" class="fb-count">{{ total }} result{{ total === 1 ? '' : 's' }}</span>
  </div>
</template>

<script setup lang="ts">
export interface FilterOption {
  value: string
  label: string
}
export interface FilterField {
  key: string
  type: 'search' | 'select' | 'date'
  label?: string
  placeholder?: string
  allLabel?: string
  options?: FilterOption[]
}

defineProps<{
  fields: FilterField[]
  model: Record<string, string>
  active?: boolean
  total?: number
}>()
defineEmits<{ reset: [] }>()
</script>

<style scoped>
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.6rem;
  margin-bottom: 0.9rem;
  padding: 0.75rem;
  background: var(--color-surface, #fff);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md, 10px);
}
.fb-field {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.fb-field select,
.fb-field input {
  font: inherit;
  font-size: 0.88rem;
  text-transform: none;
  letter-spacing: 0;
  font-weight: 400;
  color: var(--ink, #1a1a1a);
  padding: 0.45rem 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm, 6px);
  background: #fff;
  min-width: 140px;
}
.fb-search {
  position: relative;
  flex: 1 1 240px;
  justify-content: flex-end;
}
.fb-search input {
  width: 100%;
  padding-left: 2rem;
}
.fb-search-icon {
  position: absolute;
  left: 0.6rem;
  bottom: 0.6rem;
  color: var(--color-text-muted);
}
.fb-reset {
  align-self: flex-end;
}
.fb-count {
  margin-left: auto;
  align-self: center;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}
</style>
