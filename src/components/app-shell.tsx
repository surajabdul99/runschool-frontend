import { useEffect } from 'react'
import { CalendarCheck, ClipboardList, Globe, GraduationCap, LayoutDashboard, UserRound, Users, Wallet } from 'lucide-react'
import { useLocation } from 'react-router'

import { DashboardShell, type DashboardNavLink } from '@/components/dashboard-shell'
import { YearSelect } from '@/components/year-select'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { fetchCurrentUser } from '@/lib/api'
import { canOpenAnyPage, canOpenPage } from '@/lib/pages'
import { queryClient } from '@/lib/query-client'
import { schoolPath, usesPathTenant } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canManageAcademics, ROLE_LABELS } from '@/types/auth'

export function AppShell() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = useAuthStore((state) => state.schoolSlug)
  const setSession = useAuthStore((state) => state.setSession)
  const clearSession = useAuthStore((state) => state.clearSession)

  useEffect(() => {
    if (!token || !schoolSlug) return
    let cancelled = false
    fetchCurrentUser()
      .then((next) => {
        if (!cancelled) setSession({ token, user: next, schoolSlug })
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [token, schoolSlug, setSession])
  const canManage = canOpenPage(user, 'academics')
  const canSeeStudents = canOpenPage(user, 'students')
  const canPromote = canOpenPage(user, 'promotions')
  const canMarkStudents = canOpenPage(user, 'student_attendance')
  const canMarkStaff = canOpenPage(user, 'staff_attendance')
  const canSeeInsights = canOpenPage(user, 'attendance_insights')
  const canSeeAttendance = canOpenAnyPage(user, [
    'student_attendance',
    'staff_attendance',
    'attendance_insights',
  ])
  const canSetupTests = canOpenPage(user, 'academic_tests')
  const canScore = canOpenPage(user, 'scores')
  const canSeeReports = canOpenPage(user, 'reports')
  const canSetupReports = canOpenPage(user, 'report_card')
  const canSeeScores = canOpenAnyPage(user, ['academic_tests', 'scores', 'reports', 'report_card'])
  const canSetupFees = canOpenPage(user, 'fee_setup')
  const canBillFees = canOpenPage(user, 'fee_billing')
  const canSeeTransactions = canOpenPage(user, 'fee_transactions')
  const canSeeFees = canOpenAnyPage(user, ['fee_setup', 'fee_billing', 'fee_transactions'])
  const canSeeStaff = canOpenPage(user, 'staff')
  const canEditWebsite = canManageAcademics(user?.role)
  const { years, yearId, currentYear, setYearId } = useViewingYear()
  const location = useLocation()
  const showYearFilter = usesYearFilter(location.pathname)
  const attendanceChildren = [
    ...(canMarkStudents
      ? [{ to: schoolPath('/attendance'), label: 'Student attendance', end: true }]
      : []),
    ...(canMarkStaff
      ? [{ to: schoolPath('/attendance/staff'), label: 'Staff attendance', end: true }]
      : []),
    ...(canSeeInsights
      ? [{ to: schoolPath('/attendance/insights'), label: 'Insights', end: true }]
      : []),
  ]
  const scoreChildren = [
    ...(canSetupTests ? [{ to: schoolPath('/marks/tests'), label: 'Academic tests', end: true }] : []),
    ...(canScore ? [{ to: schoolPath('/marks'), label: 'Record scores', end: true }] : []),
    ...(canSeeReports ? [{ to: schoolPath('/marks/reports'), label: 'Reports', end: true }] : []),
    ...(canSetupReports
      ? [{ to: schoolPath('/marks/report-card'), label: 'Report card', end: true }]
      : []),
  ]
  const feeChildren = [
    ...(canSetupFees ? [{ to: schoolPath('/fees'), label: 'Fee setup', end: true }] : []),
    ...(canBillFees ? [{ to: schoolPath('/fees/bills'), label: 'Fee Billing' }] : []),
    ...(canSeeTransactions ? [{ to: schoolPath('/fees/transactions'), label: 'Fee transactions' }] : []),
  ]
  const links: readonly DashboardNavLink[] = [
    { to: schoolPath('/dashboard'), label: 'Dashboard', icon: LayoutDashboard, end: true },
    ...(canManage ? [{ to: schoolPath('/academics'), label: 'Academics', icon: GraduationCap }] : []),
    ...(canSeeStudents
      ? [
          canPromote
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
        ]
      : []),
    ...(canSeeAttendance
      ? [
          {
            to: attendanceChildren[0]?.to ?? schoolPath('/attendance'),
            label: 'Attendance',
            icon: CalendarCheck,
            children: attendanceChildren,
          },
        ]
      : []),
    ...(canSeeScores
      ? [
          {
            to: scoreChildren[0]?.to ?? schoolPath('/marks'),
            label: 'Scores',
            icon: ClipboardList,
            children: scoreChildren,
          },
        ]
      : []),
    ...(canSeeFees
      ? [
          {
            to: feeChildren[0]?.to ?? schoolPath('/fees/bills'),
            label: 'Fees',
            icon: Wallet,
            children: feeChildren,
          },
        ]
      : []),
    ...(canSeeStaff ? [{ to: schoolPath('/staff'), label: 'Staff', icon: Users }] : []),
    ...(canEditWebsite ? [{ to: schoolPath('/website'), label: 'Website', icon: Globe }] : []),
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
