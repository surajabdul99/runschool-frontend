import type { Role, User } from '@/types/auth'

export const SCHOOL_PAGES = [
  'dashboard',
  'academics',
  'students',
  'promotions',
  'student_attendance',
  'staff_attendance',
  'attendance_insights',
  'academic_tests',
  'scores',
  'reports',
  'report_card',
  'fee_setup',
  'fee_billing',
  'fee_transactions',
  'staff',
] as const

export type SchoolPage = (typeof SCHOOL_PAGES)[number]

export const PAGE_LABELS: Record<SchoolPage, string> = {
  dashboard: 'Dashboard',
  academics: 'Academics',
  students: 'Students',
  promotions: 'Promotions',
  student_attendance: 'Student attendance',
  staff_attendance: 'Staff attendance',
  attendance_insights: 'Attendance insights',
  academic_tests: 'Academic tests',
  scores: 'Record scores',
  reports: 'Reports',
  report_card: 'Report card',
  fee_setup: 'Fee setup',
  fee_billing: 'Fee billing',
  fee_transactions: 'Fee transactions',
  staff: 'Staff',
}

export const PAGE_GROUPS: { label: string; pages: SchoolPage[] }[] = [
  { label: 'School', pages: ['dashboard'] },
  { label: 'Academics', pages: ['academics'] },
  { label: 'Students', pages: ['students', 'promotions'] },
  {
    label: 'Attendance',
    pages: ['student_attendance', 'staff_attendance', 'attendance_insights'],
  },
  { label: 'Scores', pages: ['academic_tests', 'scores', 'reports', 'report_card'] },
  { label: 'Fees', pages: ['fee_setup', 'fee_billing', 'fee_transactions'] },
  { label: 'Staff', pages: ['staff'] },
]

const ROLE_PAGES: Record<Role, SchoolPage[]> = {
  PROPRIETOR: [...SCHOOL_PAGES],
  HEADMASTER: [
    'dashboard',
    'academics',
    'students',
    'promotions',
    'student_attendance',
    'staff_attendance',
    'attendance_insights',
    'academic_tests',
    'scores',
    'reports',
    'report_card',
  ],
  ACCOUNTANT: ['dashboard', 'fee_setup', 'fee_billing', 'fee_transactions'],
  TEACHER: ['dashboard', 'students', 'student_attendance', 'attendance_insights', 'scores', 'reports'],
  PARENT: ['dashboard'],
}

export function defaultPagesForRole(role: Role): SchoolPage[] {
  return [...ROLE_PAGES[role]]
}

export function pagesForUser(user?: User | null): SchoolPage[] {
  if (!user) return []
  if (user.role === 'PROPRIETOR') return defaultPagesForRole('PROPRIETOR')
  if (user.pages?.length) {
    return user.pages.filter((page): page is SchoolPage =>
      SCHOOL_PAGES.includes(page as SchoolPage),
    )
  }
  return defaultPagesForRole(user.role)
}

export function canOpenPage(user: User | null | undefined, page: SchoolPage) {
  return pagesForUser(user).includes(page)
}

export function canOpenAnyPage(user: User | null | undefined, pages: SchoolPage[]) {
  const allowed = pagesForUser(user)
  return pages.some((page) => allowed.includes(page))
}
