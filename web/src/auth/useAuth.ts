import { useSyncExternalStore } from 'react'
import { api, authStore } from '../api/client'
import type { AuthResponse, Role } from '../api/types'

export function useAuth() {
  const auth = useSyncExternalStore(authStore.subscribe, authStore.get)

  return {
    user: auth?.user ?? null,
    isAuthenticated: auth !== null,
    hasRole: (...roles: Role[]) => !!auth && auth.user.roles.some((r) => roles.includes(r)),
    canManage: !!auth && auth.user.roles.some((r) => r === 'Admin' || r === 'Manager'),
    async login(email: string, password: string) {
      const result = await api<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } })
      authStore.set(result)
    },
    logout: () => authStore.set(null),
  }
}
