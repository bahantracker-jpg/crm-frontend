import axios, { type AxiosResponse } from 'axios'
import type { ApiEnvelope } from '@/types/api'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // An expired "sign in as" session drops back to the admin's own account, not to the login page.
      const original = localStorage.getItem('auth_token_original')
      if (original) {
        localStorage.setItem('auth_token', original)
        localStorage.removeItem('auth_token_original')
        window.location.href = '/settings/users'
        return Promise.reject(error)
      }
      localStorage.removeItem('auth_token')
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  },
)

export async function unwrapData<T>(promise: Promise<AxiosResponse<ApiEnvelope<T>>>): Promise<T> {
  const { data } = await promise
  return data.data
}

/** First useful message from an API error (validation errors win over the generic message). */
export function errorMessage(e: unknown, fallback: string): string {
  if (!axios.isAxiosError(e)) return fallback
  if (e.response?.status === 403) return 'You do not have permission to do this. Ask an admin.'
  const body = e.response?.data as { message?: string; errors?: Record<string, string[]> | null } | undefined
  return Object.values(body?.errors ?? {})[0]?.[0] ?? body?.message ?? fallback
}

export default api
