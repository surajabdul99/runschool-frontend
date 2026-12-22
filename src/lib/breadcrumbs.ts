import { canOpenPage } from '@/lib/pages'
import { schoolPath, usesPathTenant } from '@/lib/tenant'
import type { User } from '@/types/auth'

export interface BreadcrumbItem {
  label: string
  to?: string
}

export function schoolPagePath(pathname: string) {
  if (!usesPathTenant()) return pathname
  const parts = pathname.split('/').filter(Boolean)
  return `/${parts.slice(1).join('/')}`
}

export function schoolBreadcrumbs(
  pathname: string,
  user: User | null,
  labels: {
    year?: string
    schoolClass?: string
    student?: string
    staff?: string
    bill?: string
  },
): BreadcrumbItem[] {
  const path = schoolPagePath(pathname)
  const dashboard = { label: 'Dashboard', to: schoolPath('/dashboard') }

  if (path === '/dashboard') return [{ label: 'Dashboard' }]
  if (path === '/website') return [dashboard, { label: 'Website' }]
  if (path === '/academics') return [dashboard, { label: 'Academics' }]
  if (path.startsWith('/academics/years/')) {
    return [
      dashboard,
      { label: 'Academics', to: schoolPath('/academics') },
      { label: labels.year ?? 'Academic year' },
    ]
  }
  if (path.startsWith('/academics/classes/')) {
    return [
      dashboard,
      { label: 'Academics', to: schoolPath('/academics') },
      { label: labels.schoolClass ?? 'Class' },
    ]
  }
  if (path === '/students') return [dashboard, { label: 'Students' }]
  if (path === '/students/promotions') {
    return [
      dashboard,
      { label: 'Students', to: schoolPath('/students') },
      { label: 'Promotions' },
    ]
  }
  if (path.startsWith('/students/')) {
    return [
      dashboard,
      { label: 'Students', to: schoolPath('/students') },
      { label: labels.student ?? 'Student' },
    ]
  }
  if (path === '/attendance') {
    return [dashboard, { label: 'Attendance', to: attendanceHome(user) }, { label: 'Student attendance' }]
  }
  if (path === '/attendance/staff') {
    return [dashboard, { label: 'Attendance', to: attendanceHome(user) }, { label: 'Staff attendance' }]
  }
  if (path === '/attendance/insights') {
    return [dashboard, { label: 'Attendance', to: attendanceHome(user) }, { label: 'Insights' }]
  }
  if (path === '/marks/tests') {
    return [dashboard, { label: 'Scores', to: scoresHome(user) }, { label: 'Academic tests' }]
  }
  if (path === '/marks') {
    return [dashboard, { label: 'Scores', to: scoresHome(user) }, { label: 'Record scores' }]
  }
  if (path === '/marks/reports') {
    return [dashboard, { label: 'Scores', to: scoresHome(user) }, { label: 'Reports' }]
  }
  if (path === '/marks/report-card') {
    return [dashboard, { label: 'Scores', to: scoresHome(user) }, { label: 'Report card' }]
  }
  if (path === '/fees') {
    return [dashboard, { label: 'Fees', to: feesHome(user) }, { label: 'Fee setup' }]
  }
  if (path === '/fees/bills') {
    return [dashboard, { label: 'Fees', to: feesHome(user) }, { label: 'Fee billing' }]
  }
  if (path === '/fees/transactions') {
    return [dashboard, { label: 'Fees', to: feesHome(user) }, { label: 'Fee transactions' }]
  }
  if (path.startsWith('/fees/bills/')) {
    return [
      dashboard,
      { label: 'Fees', to: feesHome(user) },
      { label: 'Fee billing', to: schoolPath('/fees/bills') },
      { label: labels.bill ?? 'Bill' },
    ]
  }
  if (path === '/staff') return [dashboard, { label: 'Staff' }]
  if (path.startsWith('/staff/')) {
    return [dashboard, { label: 'Staff', to: schoolPath('/staff') }, { label: labels.staff ?? 'Staff member' }]
  }
  return [dashboard, { label: 'Page' }]
}

export function platformBreadcrumbs(pathname: string, schoolName?: string): BreadcrumbItem[] {
  const dashboard = { label: 'Dashboard', to: '/platform' }
  if (pathname === '/platform') return [{ label: 'Dashboard' }]
  if (pathname === '/platform/schools') return [dashboard, { label: 'Schools' }]
  if (pathname.startsWith('/platform/schools/')) {
    return [dashboard, { label: 'Schools', to: '/platform/schools' }, { label: schoolName ?? 'School' }]
  }
  if (pathname === '/platform/users') return [dashboard, { label: 'Platform users' }]
  return [dashboard, { label: 'Page' }]
}

function attendanceHome(user: User | null) {
  if (canOpenPage(user, 'student_attendance')) return schoolPath('/attendance')
  if (canOpenPage(user, 'staff_attendance')) return schoolPath('/attendance/staff')
  return schoolPath('/attendance/insights')
}

function scoresHome(user: User | null) {
  if (canOpenPage(user, 'academic_tests')) return schoolPath('/marks/tests')
  if (canOpenPage(user, 'scores')) return schoolPath('/marks')
  if (canOpenPage(user, 'reports')) return schoolPath('/marks/reports')
  return schoolPath('/marks/report-card')
}

function feesHome(user: User | null) {
  if (canOpenPage(user, 'fee_setup')) return schoolPath('/fees')
  if (canOpenPage(user, 'fee_billing')) return schoolPath('/fees/bills')
  return schoolPath('/fees/transactions')
}
