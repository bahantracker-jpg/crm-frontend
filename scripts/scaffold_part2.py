#!/usr/bin/env python3
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1] / "src"

def w(rel, content):
    p = ROOT / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(content.strip() + "\n", encoding="utf-8")

# STORES
w("stores/toast.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([])
  let seq = 0

  function push(message: string, kind: ToastKind = 'info', ms = 4000) {
    const id = ++seq
    items.value.push({ id, message, kind })
    window.setTimeout(() => {
      items.value = items.value.filter((t) => t.id !== id)
    }, ms)
  }

  return { items, push }
})
""")

w("stores/auth.ts", """
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { AuthUser, LoginPayload } from '@/types/auth'

const TOKEN_KEY = 'auth_token'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<AuthUser | null>(null)
  const isAuthenticated = computed(() => !!token.value)

  async function login(email: string, password: string) {
    const payload = await unwrapData<LoginPayload>(
      api.post('/auth/login', { email, password }),
    )
    token.value = payload.token
    user.value = payload.user
    localStorage.setItem(TOKEN_KEY, payload.token)
  }

  async function fetchMe() {
    if (!token.value) return
    const payload = await unwrapData<{ user: AuthUser }>(api.get('/auth/me'))
    user.value = payload.user
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      token.value = null
      user.value = null
      localStorage.removeItem(TOKEN_KEY)
    }
  }

  return { token, user, isAuthenticated, login, fetchMe, logout }
})
""")

w("stores/dashboard.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { DashboardSummary } from '@/types/dashboard'

export const useDashboardStore = defineStore('dashboard', () => {
  const summary = ref<DashboardSummary | null>(null)
  const loading = ref(false)

  async function fetchSummary() {
    loading.value = true
    try {
      summary.value = await unwrapData<DashboardSummary>(api.get('/dashboard'))
    } finally {
      loading.value = false
    }
  }

  return { summary, loading, fetchSummary }
})
""")

w("stores/clients.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Client, ClientBalance } from '@/types/client'
import type { Paginated } from '@/types/api'

export const useClientsStore = defineStore('clients', () => {
  const list = ref<Client[]>([])
  const current = ref<Client | null>(null)
  const balance = ref<ClientBalance | null>(null)
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Client[] | Paginated<Client>>(api.get('/clients', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number) {
    loading.value = true
    try {
      current.value = await unwrapData<Client>(api.get(`/clients/${id}`))
    } finally {
      loading.value = false
    }
  }

  async function fetchBalance(id: number) {
    balance.value = await unwrapData<ClientBalance>(api.get(`/clients/${id}/balance`))
  }

  async function create(payload: Partial<Client>) {
    return unwrapData<Client>(api.post('/clients', payload))
  }

  async function update(id: number, payload: Partial<Client>) {
    return unwrapData<Client>(api.put(`/clients/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/clients/${id}`))
  }

  return { list, current, balance, loading, fetchList, fetchOne, fetchBalance, create, update, destroy }
})
""")

w("stores/products.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Product } from '@/types/product'
import type { Paginated } from '@/types/api'

export const useProductsStore = defineStore('products', () => {
  const list = ref<Product[]>([])
  const loading = ref(false)

  async function fetchList() {
    loading.value = true
    try {
      const data = await unwrapData<Product[] | Paginated<Product>>(api.get('/products'))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function create(payload: Partial<Product>) {
    return unwrapData<Product>(api.post('/products', payload))
  }

  async function update(id: number, payload: Partial<Product>) {
    return unwrapData<Product>(api.put(`/products/${id}`, payload))
  }

  async function destroy(id: number) {
    await unwrapData(api.delete(`/products/${id}`))
  }

  return { list, loading, fetchList, create, update, destroy }
})
""")

w("stores/invoices.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Invoice } from '@/types/invoice'
import type { Paginated } from '@/types/api'

export const useInvoicesStore = defineStore('invoices', () => {
  const list = ref<Invoice[]>([])
  const current = ref<Invoice | null>(null)
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Invoice[] | Paginated<Invoice>>(api.get('/invoices', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number) {
    loading.value = true
    try {
      current.value = await unwrapData<Invoice>(api.get(`/invoices/${id}`))
    } finally {
      loading.value = false
    }
  }

  async function create(payload: unknown) {
    return unwrapData<Invoice>(api.post('/invoices', payload))
  }

  async function update(id: number, payload: unknown) {
    return unwrapData<Invoice>(api.put(`/invoices/${id}`, payload))
  }

  return { list, current, loading, fetchList, fetchOne, create, update }
})
""")

w("stores/payments.ts", """
import { defineStore } from 'pinia'
import { ref } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { Payment } from '@/types/payment'
import type { Paginated } from '@/types/api'

export const usePaymentsStore = defineStore('payments', () => {
  const list = ref<Payment[]>([])
  const loading = ref(false)

  async function fetchList(params?: Record<string, string>) {
    loading.value = true
    try {
      const data = await unwrapData<Payment[] | Paginated<Payment>>(api.get('/payments', { params }))
      list.value = Array.isArray(data) ? data : (data.data ?? [])
    } finally {
      loading.value = false
    }
  }

  async function create(payload: unknown) {
    return unwrapData<Payment>(api.post('/payments', payload))
  }

  async function approve(id: number) {
    return unwrapData<Payment>(api.post(`/payments/${id}/approve`))
  }

  async function voidPayment(id: number) {
    return unwrapData<Payment>(api.post(`/payments/${id}/void`))
  }

  return { list, loading, fetchList, create, approve, voidPayment }
})
""")

w("stores/tickets.ts", """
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
      current.value = await unwrapData<Ticket>(api.get(`/tickets/${id}`))
      const commentsData = await unwrapData<TicketComment[]>(api.get(`/tickets/${id}/comments`))
      comments.value = commentsData
    } finally {
      loading.value = false
    }
  }

  async function addComment(id: number, body: string) {
    return unwrapData<TicketComment>(api.post(`/tickets/${id}/comments`, { body }))
  }

  return { list, current, comments, loading, fetchList, fetchOne, addComment }
})
""")

print("stores ok")
