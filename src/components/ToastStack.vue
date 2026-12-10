<template>
  <Teleport to="body">
    <ul class="toast-stack" aria-live="polite">
      <li v-for="t in toast.items" :key="t.id" :class="['toast', `toast--${t.kind}`]">{{ t.message }}</li>
    </ul>
  </Teleport>
</template>

<script setup lang="ts">
import { useToastStore } from '@/stores/toast'

const toast = useToastStore()
</script>
