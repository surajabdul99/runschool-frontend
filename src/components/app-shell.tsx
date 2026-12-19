import { CalendarCheck, ClipboardList, GraduationCap, LayoutDashboard, UserRound, Users, Wallet } from 'lucide-react'

import { useQuery } from '@tanstack/react-query'

import { DashboardShell, type DashboardNavLink } from '@/components/dashboard-shell'
import { fetchAcademics } from '@/lib/api'
import { queryClient } from '@/lib/query-client'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { ROLE_LABELS } from '@/types/auth'

export function AppShell() {
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManageAcademics = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const canReadFees = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManageAcademics),
  })
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const links: readonly DashboardNavLink[] = [
    { to: schoolPath('/dashboard'), label: 'Dashboard', icon: LayoutDashboard, end: true },
    ...(canManageAcademics
      ? [
          { to: schoolPath('/academics'), label: 'Academics', icon: GraduationCap },
          { to: schoolPath('/students'), label: 'Students', icon: UserRound },
          { to: schoolPath('/attendance'), label: 'Attendance', icon: CalendarCheck },
          {
            to: schoolPath('/marks/tests'),
            label: 'Scores',
            icon: ClipboardList,
            children: [
              { to: schoolPath('/marks/tests'), label: 'Academic tests', end: true },
              { to: schoolPath('/marks'), label: 'Record scores', end: true },
              { to: schoolPath('/marks/reports'), label: 'Reports', end: true },
              { to: schoolPath('/marks/report-card'), label: 'Report card', end: true },
            ],
          },
        ]
      : []),
    ...(canReadFees
      ? [
          user?.role === 'PROPRIETOR'
            ? {
                to: schoolPath('/fees'),
                label: 'Fees',
                icon: Wallet,
                end: true,
                children: [
                  { to: schoolPath('/fees'), label: 'Fee setup', end: true },
                  { to: schoolPath('/fees/bills'), label: 'Fee Billing' },
                ],
              }
            : { to: schoolPath('/fees'), label: 'Fees', icon: Wallet },
        ]
      : []),
    ...(user?.role === 'PROPRIETOR'
      ? [{ to: schoolPath('/staff'), label: 'Staff', icon: Users }]
      : []),
  ]

  function signOut() {
    clearSession()
    queryClient.removeQueries({ queryKey: ['school'] })
  }

  return (
    <DashboardShell
      areaLabel={user ? ROLE_LABELS[user.role] : 'School'}
      contextLabel={currentYear ? `Current year · ${currentYear.name}` : undefined}
      links={links}
      name={user?.full_name ?? ''}
      email={user?.email ?? ''}
      onSignOut={signOut}
    />
  )
}
