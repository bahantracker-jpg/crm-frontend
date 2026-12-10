<template>
  <span class="pipeline-chip" :class="`pipeline-chip--${stage}`">{{ display }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { lifeStageLabel } from '@/composables/useLifeStages'

const props = defineProps<{ stage: string }>()
const display = computed(() => lifeStageLabel(props.stage))
</script>
