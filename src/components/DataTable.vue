<template>
  <div class="table-wrap">
    <table class="data-table">
      <thead>
        <tr>
          <th v-if="selectable" class="col-select">
            <input type="checkbox" aria-label="Select all rows" :checked="allSelected" :indeterminate.prop="someSelected" @change="toggleAll" />
          </th>
          <th v-for="col in columns" :key="col.key" :class="col.align ? `align-${col.align}` : undefined">
            {{ col.label }}
          </th>
          <th v-if="$slots.actions" class="col-actions" />
        </tr>
      </thead>
      <tbody>
        <tr v-if="loading">
          <td :colspan="span" class="table-empty">Loading…</td>
        </tr>
        <tr v-else-if="!rows.length">
          <td :colspan="span" class="table-empty">{{ emptyText }}</td>
        </tr>
        <tr v-for="(row, idx) in rows" v-else :key="keyOf(row, idx)" :class="{ 'row-selected': selectable && isSelected(row, idx) }">
          <td v-if="selectable" class="col-select">
            <input type="checkbox" aria-label="Select row" :checked="isSelected(row, idx)" @change="toggle(row, idx)" />
          </td>
          <td
            v-for="col in columns"
            :key="col.key"
            :class="col.align ? `align-${col.align}` : undefined"
          >
            <slot :name="`cell-${col.key}`" :row="row" :value="cellValue(row, col.key)">
              {{ formatCell(row, col) }}
            </slot>
          </td>
          <td v-if="$slots.actions" class="col-actions">
            <slot name="actions" :row="row" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'

export interface DataTableColumn {
  key: string
  label: string
  align?: 'left' | 'right' | 'center'
  format?: (value: unknown, row: Record<string, unknown>) => string
}

const props = withDefaults(
  defineProps<{
    columns: DataTableColumn[]
    rows: Record<string, unknown>[]
    loading?: boolean
    emptyText?: string
    rowKey?: (row: Record<string, unknown>, index: number) => string | number
    /** Show a checkbox column; bind the selected keys with v-model:selected. */
    selectable?: boolean
    selected?: Array<string | number>
  }>(),
  {
    loading: false,
    emptyText: 'No records found.',
    selectable: false,
    selected: () => [],
  },
)

const emit = defineEmits<{ 'update:selected': [value: Array<string | number>] }>()
const slots = useSlots()

const span = computed(() => props.columns.length + (slots.actions ? 1 : 0) + (props.selectable ? 1 : 0))

function keyOf(row: Record<string, unknown>, idx: number): string | number {
  if (props.rowKey) return props.rowKey(row, idx)
  const id = row.id
  return typeof id === 'number' || typeof id === 'string' ? id : idx
}

function isSelected(row: Record<string, unknown>, idx: number): boolean {
  return props.selected.includes(keyOf(row, idx))
}

function toggle(row: Record<string, unknown>, idx: number) {
  const key = keyOf(row, idx)
  emit('update:selected', isSelected(row, idx) ? props.selected.filter((k) => k !== key) : [...props.selected, key])
}

const pageKeys = computed(() => props.rows.map((r, i) => keyOf(r, i)))
const allSelected = computed(() => pageKeys.value.length > 0 && pageKeys.value.every((k) => props.selected.includes(k)))
const someSelected = computed(() => !allSelected.value && pageKeys.value.some((k) => props.selected.includes(k)))

function toggleAll() {
  emit('update:selected', allSelected.value
    ? props.selected.filter((k) => !pageKeys.value.includes(k))
    : [...new Set([...props.selected, ...pageKeys.value])])
}

function cellValue(row: Record<string, unknown>, key: string): unknown {
  return key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object' && part in (acc as object)) {
      return (acc as Record<string, unknown>)[part]
    }
    return undefined
  }, row)
}

function formatCell(row: Record<string, unknown>, col: DataTableColumn): string {
  const value = cellValue(row, col.key)
  if (col.format) return col.format(value, row)
  if (value === null || value === undefined) return '—'
  return String(value)
}
</script>

<style scoped>
.col-select {
  width: 2.25rem;
  text-align: center;
}
.col-select input {
  accent-color: #e1251b;
  cursor: pointer;
}
.row-selected td {
  background: rgba(225, 37, 27, 0.05);
}
</style>
