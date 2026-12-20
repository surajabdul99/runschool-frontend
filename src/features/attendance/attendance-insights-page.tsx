import { useQuery } from '@tanstack/react-query'
import { Navigate, useSearchParams } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { AttendanceTrendChart, DonutChart } from '@/features/dashboard/dashboard-charts'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { fetchAttendanceInsights, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'
import { ROLE_LABELS, type Role } from '@/types/auth'

export function AttendanceInsightsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canView = canOpenPage(user, 'attendance_insights')
  const canSeeStaff = canOpenPage(user, 'staff_attendance')
  const [params, setParams] = useSearchParams()
  const classId = params.get('class') ?? ''
  const { year, yearId, classes } = useViewingYear()
  const fallbackTo = year ? defaultDayForYear(year.starts_on, year.ends_on) : todayIso()
  const chosenTo = params.get('to') ?? ''
  const dateTo =
    year && chosenTo && chosenTo >= year.starts_on && chosenTo <= year.ends_on ? chosenTo : fallbackTo
  const chosenFrom = params.get('from') ?? ''
  const rawFrom =
    year && chosenFrom && chosenFrom >= year.starts_on && chosenFrom <= year.ends_on
      ? chosenFrom
      : shiftIso(dateTo, -6)
  const dateFrom = year && rawFrom < year.starts_on ? year.starts_on : rawFrom
  const insightsQuery = useQuery({
    queryKey: ['school', 'attendance', 'insights', schoolSlug, yearId, dateFrom, dateTo, classId],
    queryFn: () =>
      fetchAttendanceInsights({
        date_from: dateFrom,
        date_to: dateTo,
        class_id: classId,
        year_id: yearId,
      }),
    enabled: Boolean(token && schoolSlug && canView && yearId && dateFrom && dateTo),
  })

  if (!canView) return <Navigate to={schoolPath('/dashboard')} replace />

  function setInsightParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    setParams(updated)
  }

  const insights = insightsQuery.data
  const marked = (insights?.present ?? 0) + (insights?.absent ?? 0)

  return (
    <div className="flex w-full flex-col gap-4">
      <div>
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">Attendance insights</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {year
            ? `${year.name}. Present, absent, and not marked across the selected dates.`
            : 'Set a current academic year first.'}
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          From
          <Input
            type="date"
            value={dateFrom}
            min={year?.starts_on}
            max={dateTo}
            onChange={(event) => setInsightParam('from', event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <Input
            type="date"
            value={dateTo}
            min={dateFrom}
            max={year ? defaultDayForYear(year.starts_on, year.ends_on) : undefined}
            onChange={(event) => setInsightParam('to', event.target.value)}
          />
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ClassChip label="All classes" active={!classId} onClick={() => setInsightParam('class', '')} />
        {classes.map((item) => (
          <ClassChip
            key={item.id}
            label={item.name}
            active={classId === item.id}
            onClick={() => setInsightParam('class', item.id)}
          />
        ))}
      </div>
      {insightsQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(insightsQuery.error)}
        </p>
      ) : null}
      {insightsQuery.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : null}
      {insights ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <InsightStat
              label="Attendance rate"
              value={insights.attendance_rate === null ? '—' : `${insights.attendance_rate}%`}
              hint={`${marked} marked student days`}
            />
            <InsightStat label="Present" value={String(insights.present)} hint="Student days present" />
            <InsightStat label="Absent" value={String(insights.absent)} hint="Student days absent" />
            <InsightStat
              label="Not marked"
              value={String(insights.unmarked)}
              hint="Student days without a mark"
            />
          </div>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Marked attendance</CardTitle>
                <CardDescription>Present and absent across the selected dates.</CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  data={[
                    { name: 'Present', value: insights.present, color: 'oklch(0.42 0.08 158)' },
                    { name: 'Absent', value: insights.absent, color: 'oklch(0.58 0.14 35)' },
                    { name: 'Not marked', value: insights.unmarked, color: 'oklch(0.72 0.12 85)' },
                  ]}
                  centerValue={
                    insights.attendance_rate === null ? '—' : `${insights.attendance_rate}%`
                  }
                  centerLabel="present"
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Daily roll</CardTitle>
                <CardDescription>How the selected dates moved day by day.</CardDescription>
              </CardHeader>
              <CardContent>
                <AttendanceTrendChart
                  data={insights.days.map((item) => ({
                    label: shortDay(item.day),
                    present: item.present,
                    absent: item.absent,
                    unmarked: item.unmarked,
                  }))}
                />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Classes</CardTitle>
              <CardDescription>Attendance rate uses marked days only.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Class</TableHead>
                    <TableHead>Present</TableHead>
                    <TableHead>Absent</TableHead>
                    <TableHead>Not marked</TableHead>
                    <TableHead>Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {insights.classes.map((item) => (
                    <TableRow key={item.class_id}>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.present}</TableCell>
                      <TableCell>{item.absent}</TableCell>
                      <TableCell>{item.unmarked}</TableCell>
                      <TableCell>
                        {item.attendance_rate === null ? '—' : `${item.attendance_rate}%`}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Students</CardTitle>
              <CardDescription>Students with the most absences come first.</CardDescription>
            </CardHeader>
            <CardContent>
              {insights.students.length === 0 ? (
                <p className="text-sm text-muted-foreground">No students are placed in this view.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Present</TableHead>
                      <TableHead>Absent</TableHead>
                      <TableHead>Not marked</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {insights.students.map((item) => (
                      <TableRow key={item.student_id}>
                        <TableCell>
                          <p className="font-medium">{item.full_name}</p>
                          <p className="text-xs text-muted-foreground">{item.admission_number}</p>
                        </TableCell>
                        <TableCell>{item.class_name}</TableCell>
                        <TableCell>{item.present}</TableCell>
                        <TableCell>{item.absent}</TableCell>
                        <TableCell>{item.unmarked}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
          {canSeeStaff && insights.staff ? (
            <Card>
              <CardHeader>
                <CardTitle>Staff</CardTitle>
                <CardDescription>
                  {insights.staff.present} present · {insights.staff.absent} absent ·{' '}
                  {insights.staff.unmarked} not marked
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Present</TableHead>
                      <TableHead>Absent</TableHead>
                      <TableHead>Not marked</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {insights.staff.people.map((item) => (
                      <TableRow key={item.user_id}>
                        <TableCell>{item.full_name}</TableCell>
                        <TableCell>{ROLE_LABELS[item.role as Role] ?? item.role}</TableCell>
                        <TableCell>{item.present}</TableCell>
                        <TableCell>{item.absent}</TableCell>
                        <TableCell>{item.unmarked}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

function InsightStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl leading-none font-[560] tracking-tight tabular-nums">
          {value}
        </CardTitle>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardHeader>
    </Card>
  )
}

function defaultDayForYear(startsOn: string, endsOn: string) {
  const today = todayIso()
  if (today < startsOn) return startsOn
  if (today > endsOn) return endsOn
  return today
}

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function shiftIso(value: string, days: number) {
  const [year, month, day] = value.split('-').map(Number)
  const shifted = new Date(year, month - 1, day + days)
  const nextMonth = String(shifted.getMonth() + 1).padStart(2, '0')
  const nextDay = String(shifted.getDate()).padStart(2, '0')
  return `${shifted.getFullYear()}-${nextMonth}-${nextDay}`
}

function shortDay(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' }).format(
    new Date(year, month - 1, day),
  )
}
