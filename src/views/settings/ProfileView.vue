<template>
  <div class="page">
    <PageHeader title="My profile" subtitle="Update your name and password" />

    <div class="profile-grid">
      <form class="card" @submit.prevent="saveProfile">
        <h3>Profile</h3>
        <div class="form-field"><label>Name</label><input v-model="name" required /></div>
        <div class="form-field">
          <label>Email</label>
          <input :value="auth.user?.email" type="email" disabled />
          <small class="field-hint">Contact an admin to change your email.</small>
        </div>
        <div class="form-field">
          <label>Roles</label>
          <p class="role-readonly">{{ roleNames }}</p>
        </div>
        <div v-if="profileError" class="alert alert-error">{{ profileError }}</div>
        <div class="confirm-actions">
          <button type="submit" class="btn btn-primary" :disabled="busy">Save profile</button>
        </div>
      </form>

      <form class="card" @submit.prevent="savePassword">
        <h3>Change password</h3>
        <div class="form-field">
          <label>Current password</label>
          <input v-model="currentPassword" type="password" autocomplete="current-password" required />
        </div>
        <div class="form-field">
          <label>New password</label>
          <input v-model="newPassword" type="password" minlength="8" autocomplete="new-password" required />
        </div>
        <div class="form-field">
          <label>Confirm new password</label>
          <input v-model="confirmPassword" type="password" minlength="8" autocomplete="new-password" required />
        </div>
        <div v-if="pwError" class="alert alert-error">{{ pwError }}</div>
        <div class="confirm-actions">
          <button type="submit" class="btn btn-primary" :disabled="busy">Update password</button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import PageHeader from '@/components/PageHeader.vue'

const auth = useAuthStore()
const toast = useToastStore()

const name = ref(auth.user?.name ?? '')
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const busy = ref(false)
const profileError = ref('')
const pwError = ref('')

const roleNames = computed(
  () => (auth.user?.roles ?? []).map((r) => r.display_name || r.name).join(', ') || '—',
)

async function saveProfile() {
  busy.value = true
  profileError.value = ''
  try {
    await auth.updateProfile({ name: name.value })
    toast.push('Profile updated', 'success')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    profileError.value = err.response?.data?.message ?? 'Could not update profile'
  } finally {
    busy.value = false
  }
}

async function savePassword() {
  pwError.value = ''
  if (newPassword.value !== confirmPassword.value) {
    pwError.value = 'New password and confirmation do not match.'
    return
  }
  busy.value = true
  try {
    await auth.updateProfile({
      current_password: currentPassword.value,
      password: newPassword.value,
      password_confirmation: confirmPassword.value,
    })
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
    toast.push('Password updated', 'success')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    pwError.value = err.response?.data?.message ?? 'Could not update password'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.profile-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.25rem;
  align-items: start;
}
.card h3 {
  margin-bottom: 1rem;
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--color-border-soft);
}
.field-hint {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.role-readonly {
  margin: 0;
  color: var(--color-text-muted);
}
</style>
