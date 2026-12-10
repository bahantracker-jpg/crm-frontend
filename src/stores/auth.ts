import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api, { unwrapData } from '@/api/client'
import type { AuthUser, Impersonator, LoginPayload } from '@/types/auth'

const TOKEN_KEY = 'auth_token'
/** The admin's own token, parked while they are signed in as someone else. */
export const ORIGINAL_TOKEN_KEY = 'auth_token_original'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem(TOKEN_KEY))
  const user = ref<AuthUser | null>(null)
  const impersonator = ref<Impersonator | null>(null)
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
    const payload = await unwrapData<{ user: AuthUser; impersonator?: Impersonator | null }>(api.get('/auth/me'))
    user.value = payload.user
    impersonator.value = payload.impersonator ?? null
  }

  /** Sign in as another user. The admin's own token is kept so they can return. */
  async function impersonate(userId: number) {
    const data = await unwrapData<{ token: string }>(api.post(`/users/${userId}/impersonate`))
    if (token.value) localStorage.setItem(ORIGINAL_TOKEN_KEY, token.value)
    localStorage.setItem(TOKEN_KEY, data.token)
    // Full reload so every store/cache starts clean as the other user.
    window.location.href = '/'
  }

  async function stopImpersonation() {
    try {
      await api.post('/auth/impersonation/stop')
    } catch {
      // token may already be expired — returning still works
    }
    const original = localStorage.getItem(ORIGINAL_TOKEN_KEY)
    localStorage.removeItem(ORIGINAL_TOKEN_KEY)
    if (original) {
      localStorage.setItem(TOKEN_KEY, original)
      window.location.href = '/settings/users'
    } else {
      localStorage.removeItem(TOKEN_KEY)
      window.location.href = '/login'
    }
  }

  async function updateProfile(payload: {
    name?: string
    current_password?: string
    password?: string
    password_confirmation?: string
  }) {
    const data = await unwrapData<{ user: AuthUser }>(api.patch('/auth/profile', payload))
    user.value = data.user
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } finally {
      token.value = null
      user.value = null
      impersonator.value = null
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(ORIGINAL_TOKEN_KEY)
    }
  }

  return { token, user, impersonator, isAuthenticated, login, fetchMe, updateProfile, logout, impersonate, stopImpersonation }
})
