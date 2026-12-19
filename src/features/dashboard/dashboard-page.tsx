import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { PageHeader } from '@/components/page-header'
import { StatCard, StatGrid } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCedis } from '@/features/fees/money'
import {
  fetchAcademicYear,
  fetchAcademics,
  fetchBills,
  fetchCurrentSchool,
  fetchStudents,
  getErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManageAcademics = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const canReadFees = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const schoolQuery = useQuery({
    queryKey: ['school', 'current', schoolSlug],
    queryFn: fetchCurrentSchool,
    enabled: Boolean(token && schoolSlug),
  })
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManageAcademics),
  })
  const studentsQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 1, ''],
    queryFn: () => fetchStudents(1),
    enabled: Boolean(token && schoolSlug && canManageAcademics),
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
  const school = schoolQuery.data
  const currentTerm = yearQuery.data?.terms.find((term) => term.is_current)
  const nextSteps = nextStepLinks({
    canManageAcademics,
    canReadFees,
    hasYear: Boolean(currentYear),
    pupilCount: studentsQuery.data?.total,
    pupilsToCollect: billsQuery.data?.pupils_to_collect,
  })

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title={school?.name ?? 'Dashboard'}
        description={
          currentYear
            ? `${currentYear.name}${currentTerm ? ` · ${currentTerm.name} is current` : ''}`
            : canManageAcademics
              ? 'Set a current academic year before placing pupils, recording scores, or billing.'
              : 'Fees for the current academic year.'
        }
      />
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
        {canManageAcademics ? (
          <StatCard
            label="Pupils"
            value={studentsQuery.data ? studentsQuery.data.total : '—'}
            to={schoolPath('/students')}
          />
        ) : null}
        {canManageAcademics ? (
          <StatCard
            label="Classes"
            value={academicsQuery.data ? academicsQuery.data.classes.length : '—'}
            to={schoolPath('/academics')}
          />
        ) : null}
        {canReadFees ? (
          <StatCard
            label="To collect now"
            value={billsQuery.data ? formatCedis(billsQuery.data.to_collect_now) : '—'}
            to={schoolPath('/fees/bills')}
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
        <Card>
          <CardHeader>
            <CardTitle>Next</CardTitle>
            <CardDescription>Start with the first item that still needs attention.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {nextSteps.map((step) => (
              <Link
                key={step.to}
                to={step.to}
                className="rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted"
              >
                {step.label}
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function nextStepLinks({
  canManageAcademics,
  canReadFees,
  hasYear,
  pupilCount,
  pupilsToCollect,
}: {
  canManageAcademics: boolean
  canReadFees: boolean
  hasYear: boolean
  pupilCount: number | undefined
  pupilsToCollect: number | undefined
}) {
  const steps: { to: string; label: string }[] = []
  if (canManageAcademics && !hasYear) {
    steps.push({ to: schoolPath('/academics'), label: 'Set the current academic year' })
  }
  if (canManageAcademics && pupilCount === 0) {
    steps.push({ to: schoolPath('/students'), label: 'Add the first pupil' })
  }
  if (canManageAcademics && hasYear) {
    steps.push({ to: schoolPath('/marks'), label: 'Record scores for the current term' })
  }
  if (canReadFees && pupilsToCollect !== undefined && pupilsToCollect > 0) {
    steps.push({
      to: schoolPath('/fees/bills'),
      label: `${pupilsToCollect} ${pupilsToCollect === 1 ? 'pupil still owes' : 'pupils still owe'} fees now`,
    })
  }
  return steps
}
