import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Device, DeviceCreateInput } from '@/types/device'
import type { Paginated } from '@/types/api'

export const useDevicesStore = defineStore('devices', () => {
  const list = ref<Device[]>([])
  const loading = ref(false)

  async function fetchList(params?: Record<string, string | number>) {
    loading.value = true
    try {
      const data = await unwrapData<Device[] | Paginated<Device>>(api.get('/devices', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function create(payload: DeviceCreateInput) {
    const device = await unwrapData<Device>(api.post('/devices', payload))
    list.value = [device, ...list.value]
    return device
  }

  async function assign(id: number, clientId: number, vehicleId?: number | null) {
    return unwrapData<Device>(
      api.post(`/devices/${id}/assign`, { client_id: clientId, vehicle_id: vehicleId ?? null }),
    )
  }

  async function suspend(id: number, reason?: string) {
    return unwrapData<Device>(api.post(`/devices/${id}/suspend`, { reason: reason ?? 'manual' }))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/devices/${id}`))
    list.value = list.value.filter((d) => d.id !== id)
  }

  return { list, loading, fetchList, create, assign, suspend, destroy }
})
