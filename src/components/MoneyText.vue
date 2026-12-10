<template>
  <span class="money-text" :class="{ negative: numeric < 0 }">{{ formatted }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { formatMoney } from '@/composables/useMoney'

const props = defineProps<{
  value: number | string | null | undefined
}>()

const numeric = computed(() => {
  const n = typeof props.value === 'string' ? parseFloat(props.value) : (props.value ?? 0)
  return Number.isNaN(n) ? 0 : n
})

const formatted = computed(() => formatMoney(numeric.value))
</script>
