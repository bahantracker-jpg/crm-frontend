<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-wordmark">
        <span class="login-brand" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
            <path d="M11 5h6.2a4.6 4.6 0 0 1 1 9.1 5 5 0 0 1-1.2 9.9H11V5Z" fill="#fff" />
            <path d="M15 5h2.2a4.6 4.6 0 0 1 0 9.2H15M15 14.2h2.8a5 5 0 0 1 0 9.8H15" stroke="#e1251b" stroke-width="1.4" />
            <line x1="2" y1="11" x2="8" y2="11" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
            <line x1="1" y1="16" x2="9" y2="16" stroke="#e1251b" stroke-width="2" stroke-linecap="round" />
          </svg>
        </span>
        <span class="login-name">bahantracker</span>
      </div>
      <h1>Fleet CRM built for telematics operators</h1>
      <p class="hero-sub">
        Clients, devices, billing, and live GPS fixes in one place — with correct money math and role-based access.
      </p>
      <ul>
        <li>Prepaid and postpaid with automatic device activation</li>
        <li>Invoice calculator with VAT and processing fees</li>
        <li>Reports you can export to CSV</li>
      </ul>
    </section>

    <section class="login-panel">
      <form class="login-card" @submit.prevent="handleLogin">
        <h2>Sign in</h2>
        <p style="color: var(--color-text-muted); margin: 0 0 1.25rem; font-size: 0.92rem">Sign in to your bahantracker workspace</p>

        <div v-if="error" class="alert alert-error">{{ error }}</div>

        <div class="form-field">
          <label for="email">Email</label>
          <input id="email" v-model="email" type="email" required autocomplete="username" />
        </div>
        <div class="form-field">
          <label for="password">Password</label>
          <input id="password" v-model="password" type="password" required autocomplete="current-password" />
        </div>

        <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 0.25rem" :disabled="loading">
          <span v-if="loading" class="btn-spinner" />
          {{ loading ? 'Signing in…' : 'Continue' }}
        </button>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const email = ref('admin@mytrack.test')
const password = ref('password')
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  loading.value = true
  error.value = ''
  try {
    await auth.login(email.value, password.value)
    router.push('/')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    error.value = err.response?.data?.message ?? 'Login failed. Check credentials and API URL.'
  } finally {
    loading.value = false
  }
}
</script>
