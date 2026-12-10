import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Ticket, TicketComment } from '@/types/ticket'
import type { Paginated } from '@/types/api'

export const useTicketsStore = defineStore('tickets', () => {
  const list = ref<Ticket[]>([])
  const current = ref<Ticket | null>(null)
  const comments = ref<TicketComment[]>([])
  const loading = ref(false)

  async function fetchList() {
    loading.value = true
    try {
      const data = await unwrapData<Ticket[] | Paginated<Ticket>>(api.get('/tickets'))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number) {
    loading.value = true
    try {
      const ticket = await unwrapData<Ticket & { comments?: TicketComment[] }>(
        api.get(`/tickets/${id}`),
      )
      current.value = ticket
      comments.value = ticket.comments ?? []
    } finally {
      loading.value = false
    }
  }

  async function addComment(id: number, body: string) {
    return unwrapData<TicketComment>(api.post(`/tickets/${id}/comments`, { body }))
  }

  async function assign(id: number, assignedTo: number) {
    return unwrapData<Ticket>(api.post(`/tickets/${id}/assign`, { assigned_to: assignedTo }))
  }

  async function update(id: number, payload: Record<string, unknown>) {
    return unwrapData<Ticket>(api.put(`/tickets/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/tickets/${id}`))
    list.value = list.value.filter((t) => t.id !== id)
  }

  return { list, current, comments, loading, fetchList, fetchOne, addComment, assign, update, destroy }
})
