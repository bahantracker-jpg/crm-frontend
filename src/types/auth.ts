export interface AuthRole {
  id: number
  name: string
  display_name?: string | null
}

export interface AuthUser {
  id: number
  name: string
  email: string
  is_active: boolean
  is_super_admin: boolean
  roles: AuthRole[]
  permissions: string[]
}

export interface LoginPayload {
  token: string
  user: AuthUser
}

export interface Impersonator {
  id: number
  name: string
  email: string
  expires_at: string | null
}
