import { LayoutDashboard, School, Users } from 'lucide-react'

import { DashboardShell, type DashboardNavLink } from '@/components/dashboard-shell'
import { queryClient } from '@/lib/query-client'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

const links: readonly DashboardNavLink[] = [
  { to: '/platform', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/platform/schools', label: 'Schools', icon: School },
  { to: '/platform/users', label: 'Platform users', icon: Users },
]

export function PlatformShell() {
  const admin = usePlatformAuthStore((state) => state.admin)
  const clearSession = usePlatformAuthStore((state) => state.clearSession)

  function signOut() {
    clearSession()
    queryClient.removeQueries({ queryKey: ['platform'] })
  }

  return (
    <DashboardShell
      areaLabel="Super admin"
      links={links}
      name={admin?.full_name ?? ''}
      email={admin?.email ?? ''}
      onSignOut={signOut}
    />
  )
}
