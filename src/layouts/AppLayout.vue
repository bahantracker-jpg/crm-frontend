<template>
  <div class="app-shell" :class="{ 'sidebar-collapsed': sidebarCollapsed, 'sidebar-open': mobileOpen }">
    <div v-if="mobileOpen" class="mobile-overlay" aria-hidden="true" @click="mobileOpen = false" />

    <aside class="sidebar">
      <div class="sidebar-brand">
        <div class="brand-mark" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 28 28" fill="none">
            <path d="M11 5h6.2a4.6 4.6 0 0 1 1 9.1 5 5 0 0 1-1.2 9.9H11V5Z" fill="#fff" />
            <line x1="2" y1="11" x2="8" y2="11" stroke="#fff" stroke-width="2" stroke-linecap="round" />
            <line x1="1" y1="16" x2="9" y2="16" stroke="#fff" stroke-width="2" stroke-linecap="round" />
          </svg>
        </div>
        <div class="brand-copy">
          <span class="brand-name">bahantracker</span>
          <span class="brand-tag">Fleet CRM</span>
        </div>
        <button type="button" class="sidebar-toggle" :aria-label="sidebarCollapsed ? 'Expand' : 'Collapse'" @click="toggleCollapse">
          <AppIcon :name="sidebarCollapsed ? 'chevron-right' : 'chevron-left'" />
        </button>
      </div>

      <nav class="sidebar-nav">
        <section v-for="section in sections" :key="section.id" class="nav-section">
          <p class="nav-group-label">{{ section.label }}</p>
          <RouterLink
            v-for="link in section.links"
            :key="link.to"
            :to="link.to"
            class="nav-item"
            @click="mobileOpen = false"
          >
            <AppIcon :name="link.icon" class="nav-icon" />
            <span class="nav-label">{{ link.label }}</span>
          </RouterLink>
        </section>
      </nav>

      <div class="sidebar-footer">
        <RouterLink v-if="auth.user" to="/profile" class="user-card" title="Edit my profile" @click="mobileOpen = false">
          <div class="user-avatar">{{ auth.user.name.charAt(0).toUpperCase() }}</div>
          <div class="user-meta">
            <span class="user-name">{{ auth.user.name }}</span>
            <span class="user-email">{{ auth.user.email }}</span>
          </div>
        </RouterLink>
        <button type="button" class="logout-btn" @click="handleLogout">
          <AppIcon name="logout" />
          <span class="nav-label">Sign out</span>
        </button>
      </div>
    </aside>

    <div class="main-area">
      <header class="app-topbar">
        <button type="button" class="mobile-menu-btn" aria-label="Menu" @click="mobileOpen = !mobileOpen">
          <AppIcon name="menu" />
        </button>
        <div class="topbar-spacer" />
        <div v-if="auth.user" class="topbar-user">
          <span class="topbar-user-name">{{ auth.user.name }}</span>
        </div>
      </header>
      <div v-if="auth.impersonator" class="impersonation-bar" role="status">
        <span>
          You are signed in as <strong>{{ auth.user?.name }}</strong>
          — everything you do is recorded under {{ auth.impersonator.name }}.
          <template v-if="auth.impersonator.expires_at"> Ends at {{ new Date(auth.impersonator.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}.</template>
        </span>
        <button type="button" class="btn btn-sm impersonation-bar__btn" @click="auth.stopImpersonation()">Return to my account</button>
      </div>
      <main class="app-main">
        <RouterView :key="$route.path" />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import { useNavSections } from '@/composables/useNav'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const { sections } = useNavSections()

const sidebarCollapsed = ref(false)
const mobileOpen = ref(false)

function toggleCollapse() {
  sidebarCollapsed.value = !sidebarCollapsed.value
}

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}
</script>

<style scoped>
.impersonation-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.6rem 1.25rem;
  background: #e1251b;
  color: #fff;
  font-size: 0.875rem;
}
.impersonation-bar__btn {
  background: #fff;
  color: #e1251b;
  border: 0;
  font-weight: 600;
  white-space: nowrap;
}
</style>
