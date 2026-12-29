<template>
  <button type="button" class="btn btn-secondary" @click="back">Back</button>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const props = defineProps<{ fallback: string }>()
const router = useRouter()

/** Return to wherever the user came from (e.g. the client dashboard); use the list page only on a direct visit. */
function back() {
  if (window.history.state?.back) router.back()
  else router.push(props.fallback)
}
</script>
