<template>
  <StatusBadge :status="status" :label="INVOICE_STATUS_LABELS[status]" />
</template>

<script setup lang="ts">
import { INVOICE_STATUS_LABELS } from '@/constants/options'
import StatusBadge from '@/components/StatusBadge.vue'

defineProps<{ status: string }>()
</script>
