import { CalendarCheck, ClipboardList, GraduationCap, LayoutDashboard, UserRound, Users, Wallet } from 'lucide-react'
import { useLocation } from 'react-router'

import { DashboardShell, type DashboardNavLink } from '@/components/dashboard-shell'
import { YearSelect } from '@/components/year-select'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { queryClient } from '@/lib/query-client'
import { schoolPath, usesPathTenant } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canManageAcademics, canTeach, ROLE_LABELS } from '@/types/auth'

export function AppShell() {
  const user = useAuthStore((state) => state.user)
  const clearSession = useAuthStore((state) => state.clearSession)
  const canManage = canManageAcademics(user?.role)
  const canTeachStudents = canTeach(user?.role)
  const canReadFees = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const { years, yearId, currentYear, setYearId } = useViewingYear()
  const location = useLocation()
  const showYearFilter = usesYearFilter(location.pathname)
  const links: readonly DashboardNavLink[] = [
    { to: schoolPath('/dashboard'), label: 'Dashboard', icon: LayoutDashboard, end: true },
    ...(canManage
      ? [{ to: schoolPath('/academics'), label: 'Academics', icon: GraduationCap }]
      : []),
    ...(canTeachStudents
      ? [
          canManage
            ? {
                to: schoolPath('/students'),
                label: 'Students',
                icon: UserRound,
                children: [
                  { to: schoolPath('/students'), label: 'Students', end: true },
                  { to: schoolPath('/students/promotions'), label: 'Promotions', end: true },
                ],
              }
            : { to: schoolPath('/students'), label: 'Students', icon: UserRound },
          canManage
            ? {
                to: schoolPath('/attendance'),
                label: 'Attendance',
                icon: CalendarCheck,
                children: [
                  { to: schoolPath('/attendance'), label: 'Student attendance', end: true },
                  { to: schoolPath('/attendance/staff'), label: 'Staff attendance', end: true },
                  { to: schoolPath('/attendance/insights'), label: 'Insights', end: true },
                ],
              }
            : {
                to: schoolPath('/attendance'),
                label: 'Attendance',
                icon: CalendarCheck,
                children: [
                  { to: schoolPath('/attendance'), label: 'Student attendance', end: true },
                  { to: schoolPath('/attendance/insights'), label: 'Insights', end: true },
                ],
              },
          {
            to: canManage ? schoolPath('/marks/tests') : schoolPath('/marks'),
            label: 'Scores',
            icon: ClipboardList,
            children: canManage
              ? [
                  { to: schoolPath('/marks/tests'), label: 'Academic tests', end: true },
                  { to: schoolPath('/marks'), label: 'Record scores', end: true },
                  { to: schoolPath('/marks/reports'), label: 'Reports', end: true },
                  { to: schoolPath('/marks/report-card'), label: 'Report card', end: true },
                ]
              : [
                  { to: schoolPath('/marks'), label: 'Record scores', end: true },
                  { to: schoolPath('/marks/reports'), label: 'Reports', end: true },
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
                  { to: schoolPath('/fees/transactions'), label: 'Fee transactions' },
                ],
              }
            : {
                to: schoolPath('/fees/bills'),
                label: 'Fees',
                icon: Wallet,
                children: [
                  { to: schoolPath('/fees/bills'), label: 'Fee Billing' },
                  { to: schoolPath('/fees/transactions'), label: 'Fee transactions' },
                ],
              },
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
      contextLabel={
        !showYearFilter && currentYear ? `Current year · ${currentYear.name}` : undefined
      }
      contextControl={
        showYearFilter && years.length > 0 ? (
          <label className="flex items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
            Academic year
            <YearSelect id="shell-academic-year" years={years} value={yearId} onValueChange={setYearId} />
          </label>
        ) : undefined
      }
      links={links}
      name={user?.full_name ?? ''}
      email={user?.email ?? ''}
      onSignOut={signOut}
    />
  )
}

function usesYearFilter(pathname: string) {
  const path = schoolPagePath(pathname)
  if (
    path === '/students' ||
    path === '/attendance' ||
    path === '/attendance/staff' ||
    path === '/attendance/insights' ||
    path === '/fees' ||
    path === '/fees/bills' ||
    path === '/fees/transactions'
  ) {
    return true
  }
  if (path.startsWith('/students/') && path !== '/students/promotions') return true
  if (path === '/marks' || path.startsWith('/marks/')) return true
  if (path.startsWith('/academics/classes/')) return true
  return false
}

function schoolPagePath(pathname: string) {
  if (!usesPathTenant()) return pathname
  const parts = pathname.split('/').filter(Boolean)
  return `/${parts.slice(1).join('/')}`
}
