<template>
  <Teleport to="body">
    <Transition name="sp">
      <div v-if="open" class="sp" @keydown.esc.stop="emit('close')">
        <div class="sp__scrim" @click="!persistent && emit('close')" />
        <aside ref="panel" class="sp__panel" :class="{ 'sp__panel--wide': wide }" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
          <header class="sp__head">
            <div>
              <h2>{{ title }}</h2>
              <p v-if="subtitle">{{ subtitle }}</p>
            </div>
            <button type="button" class="sp__close" aria-label="Close panel" @click="emit('close')">×</button>
          </header>
          <div class="sp__body"><slot /></div>
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{
  open: boolean
  title: string
  subtitle?: string
  /** Wide layout for the invoice builder. */
  wide?: boolean
  /** Clicking the dimmed background does not close it (forms with unsaved work). */
  persistent?: boolean
}>()
const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)

watch(
  () => props.open,
  async (v) => {
    document.body.style.overflow = v ? 'hidden' : ''
    if (v) {
      await nextTick()
      panel.value?.focus()
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  document.body.style.overflow = ''
})
</script>

<style scoped>
.sp {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  justify-content: flex-end;
}
.sp__scrim {
  position: absolute;
  inset: 0;
  background: rgba(20, 20, 24, 0.42);
}
.sp__panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: min(620px, 100vw);
  height: 100%;
  background: var(--color-bg);
  box-shadow: var(--shadow-lg);
  outline: none;
}
.sp__panel--wide {
  width: min(1180px, 100vw);
}
.sp__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.5rem;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}
.sp__head h2 {
  margin: 0;
  font-size: 1.25rem;
}
.sp__head p {
  margin: 0.15rem 0 0;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}
.sp__close {
  flex: none;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: transparent;
  font-size: 1.5rem;
  line-height: 1;
  color: var(--color-text-muted);
  cursor: pointer;
}
.sp__close:hover {
  background: var(--brand-soft);
  color: var(--brand);
}
.sp__body {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem 1.5rem 2rem;
}
.sp-enter-active,
.sp-leave-active {
  transition: opacity 180ms ease;
}
.sp-enter-active .sp__panel,
.sp-leave-active .sp__panel {
  transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.sp-enter-from,
.sp-leave-to {
  opacity: 0;
}
.sp-enter-from .sp__panel,
.sp-leave-to .sp__panel {
  transform: translateX(32px);
}
@media (prefers-reduced-motion: reduce) {
  .sp-enter-active,
  .sp-leave-active,
  .sp-enter-active .sp__panel,
  .sp-leave-active .sp__panel {
    transition: none;
  }
}
</style>
