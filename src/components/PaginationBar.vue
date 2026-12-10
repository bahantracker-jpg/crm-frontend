<template>
  <nav v-if="meta.last_page > 1" class="pager" aria-label="Pagination">
    <button type="button" class="btn btn-secondary btn-sm" :disabled="meta.current_page <= 1" @click="$emit('page', meta.current_page - 1)">Prev</button>
    <span class="pager-info">Page {{ meta.current_page }} of {{ meta.last_page }}</span>
    <button type="button" class="btn btn-secondary btn-sm" :disabled="meta.current_page >= meta.last_page" @click="$emit('page', meta.current_page + 1)">Next</button>
  </nav>
</template>

<script setup lang="ts">
import type { PageMeta } from '@/composables/useListQuery'

defineProps<{ meta: PageMeta }>()
defineEmits<{ page: [number] }>()
</script>

<style scoped>
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 0.8rem;
}
.pager-info {
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
</style>
