<template>
  <Teleport to="body">
    <div v-if="open" class="confirm-backdrop" role="presentation" @click.self="cancel">
      <p class="confirm-panel" role="alertdialog" :aria-labelledby="titleId">
        <span :id="titleId" class="confirm-title">{{ title }}</span>
        <span v-if="message" class="confirm-message">{{ message }}</span>
        <span class="confirm-actions">
          <button type="button" class="btn btn-secondary" @click="cancel">{{ cancelLabel }}</button>
          <button type="button" class="btn btn-danger" @click="confirm">{{ confirmLabel }}</button>
        </span>
      </p>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useId } from 'vue'

defineProps<{
  open: boolean
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
}>()

const emit = defineEmits<{ confirm: []; cancel: [] }>()
const titleId = useId()

function confirm() {
  emit('confirm')
}

function cancel() {
  emit('cancel')
}
</script>
