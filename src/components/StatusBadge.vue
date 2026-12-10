<template>
  <span class="status-badge" :class="`status-badge--${variant}`">{{ label }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  status: string
  label?: string
}>()

const label = computed(() => props.label ?? props.status.replace(/_/g, ' '))

const variant = computed(() => {
  const s = props.status.toLowerCase()
  if (['paid', 'approved', 'customer', 'resolved', 'active', 'prepaid', 'personal'].includes(s)) return 'success'
  if (s === 'postpaid') return 'warning'
  if (['in_stock', 'assigned'].includes(s)) return 'warning'
  if (['partial', 'pending', 'open', 'sent', 'subscriber'].includes(s)) return 'warning'
  if (['void', 'rejected', 'discontinued', 'inactive', 'overdue'].includes(s)) return 'danger'
  if (['draft', 'lead', 'registered'].includes(s)) return 'muted'
  return 'default'
})
</script>
