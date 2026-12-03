import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { PlatformAdmin } from '@/types/auth'

interface PlatformSession {
  token: string
  admin: PlatformAdmin
}

interface PlatformAuthState {
  token: string | null
  admin: PlatformAdmin | null
  hasHydrated: boolean
  setSession: (session: PlatformSession) => void
  clearSession: () => void
  setHasHydrated: (value: boolean) => void
}

export const usePlatformAuthStore = create<PlatformAuthState>()(
  persist(
    (set) => ({
      token: null,
      admin: null,
      hasHydrated: false,
      setSession: (session) => set(session),
      clearSession: () => set({ token: null, admin: null }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: 'runschool-platform-auth',
      partialize: (state) => ({
        token: state.token,
        admin: state.admin,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHasHydrated(true)
          return
        }
        usePlatformAuthStore.setState({ hasHydrated: true })
      },
    },
  ),
)
