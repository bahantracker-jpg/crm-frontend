<template>
  <div class="page">
    <PageHeader title="Pipeline" subtitle="Clients grouped by life stage" />
    <div v-if="loading" class="card">Loading…</div>
    <div v-else class="pipeline-board">
      <article v-for="stage in PIPELINE_STAGES" :key="stage" class="pipeline-column">
        <h3>{{ lifeStageLabel(stage) }} <small>({{ byStage[stage]?.length ?? 0 }})</small></h3>
        <RouterLink
          v-for="client in byStage[stage] ?? []"
          :key="client.id"
          :to="`/clients/${client.id}`"
          class="pipeline-card"
        >
          {{ client.name }}
          <PipelineChip :stage="client.life_stage" />
        </RouterLink>
      </article>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useClientsStore } from '@/stores/clients'
import PageHeader from '@/components/PageHeader.vue'
import PipelineChip from '@/components/PipelineChip.vue'
import { PIPELINE_STAGES, lifeStageLabel } from '@/composables/useLifeStages'
import type { Client, ClientLifeStage } from '@/types/client'

const clients = useClientsStore()
const loading = ref(true)

const byStage = computed(() => {
  const map: Partial<Record<ClientLifeStage, Client[]>> = {}
  for (const c of clients.list) {
    const stage = c.life_stage
    if (!map[stage]) map[stage] = []
    map[stage]!.push(c)
  }
  return map
})

onMounted(async () => {
  await clients.fetchList()
  loading.value = false
})
</script>
