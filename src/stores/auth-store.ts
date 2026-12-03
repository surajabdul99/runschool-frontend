import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type { User } from '@/types/auth'

interface Session {
  token: string
  user: User
  schoolSlug: string
}

interface AuthState {
  token: string | null
  user: User | null
  schoolSlug: string | null
  hasHydrated: boolean
  setSession: (session: Session) => void
  clearSession: () => void
  setHasHydrated: (value: boolean) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      schoolSlug: null,
      hasHydrated: false,
      setSession: (session) => set(session),
      clearSession: () => set({ token: null, user: null, schoolSlug: null }),
      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: 'runschool-auth',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        schoolSlug: state.schoolSlug,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHasHydrated(true)
          return
        }
        useAuthStore.setState({ hasHydrated: true })
      },
    },
  ),
)
