import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { StatCard, StatGrid } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCedis } from '@/features/fees/money'
import {
  fetchAcademicYear,
  fetchAcademics,
  fetchAttendanceSummary,
  fetchStaffAttendanceSummary,
  fetchBills,
  fetchCurrentSchool,
  fetchScheme,
  fetchStudentSummary,
  getErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canManageAcademics as isAcademicManager, canTeach } from '@/types/auth'

export function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManageAcademics = isAcademicManager(user?.role)
  const canTeachStudents = canTeach(user?.role)
  const canReadFees = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const schoolQuery = useQuery({
    queryKey: ['school', 'current', schoolSlug],
    queryFn: fetchCurrentSchool,
    enabled: Boolean(token && schoolSlug),
  })
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canTeachStudents),
  })
  const summaryQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'summary'],
    queryFn: () => fetchStudentSummary(),
    enabled: Boolean(token && schoolSlug && canTeachStudents),
  })
  const billsQuery = useQuery({
    queryKey: ['school', 'fees', 'bills', schoolSlug, 1],
    queryFn: () => fetchBills(1),
    enabled: Boolean(token && schoolSlug && canReadFees),
  })
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', 'year', schoolSlug, currentYear?.id],
    queryFn: () => fetchAcademicYear(currentYear?.id ?? ''),
    enabled: Boolean(token && currentYear?.id),
  })
  const schemeQuery = useQuery({
    queryKey: ['school', 'scheme', schoolSlug, currentYear?.id],
    queryFn: () => fetchScheme(currentYear?.id ?? ''),
    enabled: Boolean(token && currentYear?.id && canTeachStudents),
  })
  const today = todayIso()
  const attendanceQuery = useQuery({
    queryKey: ['school', 'attendance', 'summary', schoolSlug, today],
    queryFn: () => fetchAttendanceSummary(today),
    enabled: Boolean(token && schoolSlug && canTeachStudents && currentYear),
  })
  const staffAttendanceQuery = useQuery({
    queryKey: ['school', 'attendance', 'staff', 'summary', schoolSlug, today],
    queryFn: () => fetchStaffAttendanceSummary(today),
    enabled: Boolean(token && schoolSlug && canManageAcademics && currentYear),
  })
  const school = schoolQuery.data
  const currentTerm = yearQuery.data?.terms.find((term) => term.is_current)
  const nextSteps = nextStepLinks({
    canManageAcademics,
    canTeachStudents,
    canReadFees,
    hasYear: Boolean(currentYear),
    pupilCount: summaryQuery.data?.total,
    unplaced: summaryQuery.data?.unplaced,
    weightTotal: schemeQuery.data?.weight_total,
    pupilsToCollect: billsQuery.data?.pupils_to_collect,
    unmarkedToday: attendanceQuery.data?.unmarked,
    unmarkedStaff: staffAttendanceQuery.data?.unmarked,
  })
  const shortcuts = [
    ...(canTeachStudents
      ? [
          { to: schoolPath('/students'), label: 'Students', hint: 'Find a student and open the record' },
          { to: schoolPath('/attendance'), label: 'Student attendance', hint: 'Mark today’s roll for a class' },
          ...(canManageAcademics
            ? [{ to: schoolPath('/attendance/staff'), label: 'Staff attendance', hint: 'Mark today’s staff roll' }]
            : []),
          { to: schoolPath('/marks'), label: 'Score collection', hint: 'Enter marks for a class and subject' },
          ...(canManageAcademics
            ? [{ to: schoolPath('/marks/tests'), label: 'Setup tests', hint: 'Set this year’s tests and weights' }]
            : []),
          { to: schoolPath('/marks/reports'), label: 'Reports', hint: 'Open a class and review report cards' },
        ]
      : []),
    ...(canReadFees
      ? [{ to: schoolPath('/fees/bills'), label: 'Fees collection', hint: 'Find a student and record a payment' }]
      : []),
  ]

  return (
    <div className="flex w-full flex-col gap-4">
      <div>
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">{school?.name ?? 'Daily summary'}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {currentYear
            ? `${currentYear.name}${currentTerm ? ` · ${currentTerm.name} is current` : ''}`
            : canManageAcademics
              ? 'Set a current academic year before placing students, recording scores, or billing.'
              : canTeachStudents
                ? 'Your assigned classes for the current academic year.'
                : 'Fees for the current academic year.'}
        </p>
      </div>
      {schoolQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>School details are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(schoolQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => schoolQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      <StatGrid>
        {canTeachStudents ? (
          <StatCard
            label="Students"
            value={summaryQuery.data ? summaryQuery.data.total : '—'}
            to={schoolPath('/students')}
          />
        ) : null}
        {canManageAcademics ? (
          <StatCard
            label="Not placed"
            value={summaryQuery.data ? summaryQuery.data.unplaced : '—'}
            to={schoolPath('/students?unplaced=1')}
          />
        ) : null}
        {canTeachStudents ? (
          <StatCard
            label="Present today"
            value={attendanceQuery.data ? attendanceQuery.data.present : '—'}
            to={schoolPath('/attendance')}
          />
        ) : null}
        {canTeachStudents ? (
          <StatCard
            label="Not marked today"
            value={attendanceQuery.data ? attendanceQuery.data.unmarked : '—'}
            to={schoolPath('/attendance')}
          />
        ) : null}
        {canManageAcademics ? (
          <StatCard
            label="Staff not marked"
            value={staffAttendanceQuery.data ? staffAttendanceQuery.data.unmarked : '—'}
            to={schoolPath('/attendance/staff')}
          />
        ) : null}
        {canReadFees ? (
          <StatCard
            label="To collect now"
            value={billsQuery.data ? formatCedis(billsQuery.data.to_collect_now) : '—'}
            to={schoolPath('/fees/bills?status=due')}
          />
        ) : null}
        {canReadFees ? (
          <StatCard
            label="Still to pay this year"
            value={billsQuery.data ? formatCedis(billsQuery.data.still_to_pay) : '—'}
            to={schoolPath('/fees/bills')}
          />
        ) : null}
      </StatGrid>
      {nextSteps.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">Needs attention</h2>
          {nextSteps.map((step) => (
            <Link
              key={step.to + step.label}
              to={step.to}
              className="rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted"
            >
              {step.label}
            </Link>
          ))}
        </section>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2">
        {shortcuts.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="rounded-xl border px-4 py-4 transition-colors hover:bg-muted"
          >
            <p className="font-medium">{item.label}</p>
            <p className="mt-1 text-sm text-muted-foreground">{item.hint}</p>
          </Link>
        ))}
      </section>
    </div>
  )
}

function nextStepLinks({
  canManageAcademics,
  canTeachStudents,
  canReadFees,
  hasYear,
  pupilCount,
  unplaced,
  weightTotal,
  pupilsToCollect,
  unmarkedToday,
  unmarkedStaff,
}: {
  canManageAcademics: boolean
  canTeachStudents: boolean
  canReadFees: boolean
  hasYear: boolean
  pupilCount: number | undefined
  unplaced: number | undefined
  weightTotal: number | undefined
  pupilsToCollect: number | undefined
  unmarkedToday: number | undefined
  unmarkedStaff: number | undefined
}) {
  const steps: { to: string; label: string }[] = []
  if (canManageAcademics && !hasYear) {
    steps.push({ to: schoolPath('/academics'), label: 'Set the current academic year' })
  }
  if (canManageAcademics && pupilCount === 0) {
    steps.push({ to: schoolPath('/students'), label: 'Add the first student' })
  }
  if (canTeachStudents && unmarkedToday !== undefined && unmarkedToday > 0) {
    steps.push({
      to: schoolPath('/attendance'),
      label: `${unmarkedToday} ${unmarkedToday === 1 ? 'student is' : 'students are'} not marked for today`,
    })
  }
  if (canManageAcademics && unmarkedStaff !== undefined && unmarkedStaff > 0) {
    steps.push({
      to: schoolPath('/attendance/staff'),
      label: `${unmarkedStaff} ${unmarkedStaff === 1 ? 'staff member is' : 'staff members are'} not marked for today`,
    })
  }
  if (canManageAcademics && unplaced !== undefined && unplaced > 0) {
    steps.push({
      to: schoolPath('/students?unplaced=1'),
      label: `${unplaced} ${unplaced === 1 ? 'student is' : 'students are'} not placed in a class`,
    })
  }
  if (canManageAcademics && hasYear && weightTotal !== undefined && weightTotal !== 100) {
    steps.push({
      to: schoolPath('/marks/tests'),
      label: `Test weights add up to ${weightTotal}%. Setup tests needs 100%.`,
    })
  }
  if (canTeachStudents && hasYear && weightTotal === 100) {
    steps.push({ to: schoolPath('/marks'), label: 'Record scores for the current term' })
    steps.push({ to: schoolPath('/marks/reports'), label: 'Review report cards for the current term' })
  }
  if (canReadFees && pupilsToCollect !== undefined && pupilsToCollect > 0) {
    steps.push({
      to: schoolPath('/fees/bills?status=due'),
      label: `${pupilsToCollect} ${pupilsToCollect === 1 ? 'student still owes' : 'students still owe'} fees now`,
    })
  }
  return steps
}

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
