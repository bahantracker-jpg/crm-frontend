import { computed } from 'vue'
import { useAuthStore } from '@/stores/auth'

export function usePermissions() {
  const auth = useAuthStore()
  const isSuperAdmin = computed(() => auth.user?.is_super_admin ?? false)

  function hasPermission(slug: string): boolean {
    if (isSuperAdmin.value) return true
    return auth.user?.permissions?.includes(slug) ?? false
  }

  function canAccessModule(base: string): boolean {
    return hasPermission(`${base}.access`)
  }

  function canCreate(base: string): boolean {
    return hasPermission(`${base}.create`)
  }

  function canEdit(base: string): boolean {
    return hasPermission(`${base}.edit`)
  }

  function canDestroy(base: string): boolean {
    return hasPermission(`${base}.destroy`)
  }

  return { isSuperAdmin, hasPermission, canAccessModule, canCreate, canEdit, canDestroy }
}
