import { type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarCheck,
  ClipboardList,
  EyeOff,
  GraduationCap,
  LayoutGrid,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '@/features/academics/dates'
import { formatCedis } from '@/features/fees/money'
import { fetchDashboard, getErrorMessage, type SchoolDashboard } from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
import {
  dashboardChartKey,
  dashboardChartLabels,
  emptyHiddenCharts,
  useDashboardChartStore,
  type DashboardChartId,
} from '@/stores/dashboard-chart-store'

import {
  AttendanceTrendChart,
  CompareBars,
  CompositionBar,
  DonutChart,
  FeeClassChart,
  GaugeChart,
  HorizontalBars,
  ProgressMeter,
  RateRows,
  ScoreColumns,
  StatusTiles,
} from './dashboard-charts'

export function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const chartKey = schoolSlug && user ? dashboardChartKey(schoolSlug, user.id) : ''
  const hiddenCharts = useDashboardChartStore((state) =>
    chartKey ? (state.hiddenByKey[chartKey] ?? emptyHiddenCharts) : emptyHiddenCharts,
  )
  const hideChart = useDashboardChartStore((state) => state.hideChart)
  const showChart = useDashboardChartStore((state) => state.showChart)
  const showAllCharts = useDashboardChartStore((state) => state.showAll)
  const canManageAcademics = canOpenPage(user, 'academics')
  const dashboardQuery = useQuery({
    queryKey: ['school', 'dashboard', schoolSlug],
    queryFn: fetchDashboard,
    enabled: Boolean(token && schoolSlug),
  })
  const dashboard = dashboardQuery.data
  const nextSteps = nextStepLinks({
    canManageAcademics,
    canMarkAttendance: canOpenPage(user, 'student_attendance'),
    canMarkStaff: canOpenPage(user, 'staff_attendance'),
    canSeeStudents: canOpenPage(user, 'students'),
    canSetupTests: canOpenPage(user, 'academic_tests'),
    canScore: canOpenPage(user, 'scores'),
    canSeeReports: canOpenPage(user, 'reports'),
    canBillFees: canOpenPage(user, 'fee_billing'),
    dashboard,
  })
  const shortcuts = [
    ...(canOpenPage(user, 'students')
      ? [{ to: schoolPath('/students'), label: 'Students', hint: 'Open a student record', icon: UserRound }]
      : []),
    ...(canOpenPage(user, 'student_attendance')
      ? [{ to: schoolPath('/attendance'), label: 'Attendance', hint: 'Mark today’s roll', icon: CalendarCheck }]
      : []),
    ...(canOpenPage(user, 'scores')
      ? [{ to: schoolPath('/marks'), label: 'Scores', hint: 'Enter class marks', icon: ClipboardList }]
      : []),
    ...(canOpenPage(user, 'reports')
      ? [{ to: schoolPath('/marks/reports'), label: 'Reports', hint: 'Review report cards', icon: GraduationCap }]
      : []),
    ...(canOpenPage(user, 'fee_billing')
      ? [{ to: schoolPath('/fees/bills'), label: 'Collect fees', hint: 'Record a payment', icon: Wallet }]
      : []),
  ]

  return (
    <div className="flex w-full flex-col gap-5">
      <section className="overflow-hidden rounded-2xl bg-primary px-5 py-6 text-primary-foreground sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-primary-foreground/75">{greeting()}, {user?.full_name ?? 'there'}</p>
            <h1 className="mt-1 font-brand text-3xl leading-tight font-[560] tracking-tight sm:text-4xl">
              {dashboard?.school_name ?? 'Daily summary'}
            </h1>
            <p className="mt-2 text-sm text-primary-foreground/80">
              {dashboard
                ? [
                    formatLongDay(dashboard.day),
                    dashboard.year_name,
                    dashboard.term_name ? `${dashboard.term_name} is current` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : 'Loading today’s school picture.'}
            </p>
          </div>
          {dashboard?.attendance ? (
            <div className="rounded-xl bg-primary-foreground/10 px-4 py-3">
              <p className="text-xs text-primary-foreground/70">Attendance today</p>
              <p className="mt-1 text-2xl font-[560] tabular-nums">
                {attendanceRate(dashboard.attendance.present, dashboard.attendance.total)}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {dashboardQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Dashboard is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(dashboardQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => dashboardQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {dashboardQuery.isPending ? <DashboardSkeleton /> : null}

      {dashboard ? (
        <>
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline">
                  <LayoutGrid className="size-4" />
                  Charts
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Visible charts</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {availableCharts(dashboard).map((chartId) => (
                  <DropdownMenuCheckboxItem
                    key={chartId}
                    checked={!hiddenCharts.includes(chartId)}
                    onCheckedChange={(checked) => {
                      if (!chartKey) return
                      if (checked) showChart(chartKey, chartId)
                      else hideChart(chartKey, chartId)
                    }}
                  >
                    {dashboardChartLabels[chartId]}
                  </DropdownMenuCheckboxItem>
                ))}
                {hiddenCharts.length > 0 ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => {
                        if (chartKey) showAllCharts(chartKey)
                      }}
                    >
                      Show all charts
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {dashboard.students ? (
              <KpiCard
                label="Students"
                value={dashboard.students.total}
                hint={
                  dashboard.students.unplaced > 0
                    ? `${dashboard.students.unplaced} not placed`
                    : 'Placed for this year'
                }
                icon={<Users className="size-4" />}
                to={schoolPath('/students')}
              />
            ) : null}
            {dashboard.attendance ? (
              <KpiCard
                label="Present today"
                value={dashboard.attendance.present}
                hint={`${dashboard.attendance.absent} absent · ${dashboard.attendance.unmarked} not marked`}
                icon={<CalendarCheck className="size-4" />}
                to={schoolPath('/attendance')}
              />
            ) : null}
            {dashboard.staff_attendance ? (
              <KpiCard
                label="Staff present"
                value={dashboard.staff_attendance.present}
                hint={`${dashboard.staff_attendance.unmarked} staff not marked`}
                icon={<UserRound className="size-4" />}
                to={schoolPath('/attendance/staff')}
              />
            ) : null}
            {dashboard.fees ? (
              <KpiCard
                label="Collected this year"
                value={formatCedis(dashboard.fees.collected)}
                hint={`${collectionRate(dashboard.fees.collected, dashboard.fees.billed)} of billed fees`}
                icon={<Wallet className="size-4" />}
                to={schoolPath('/fees/transactions')}
              />
            ) : null}
            {dashboard.fees ? (
              <KpiCard
                label="Still to pay"
                value={formatCedis(dashboard.fees.still_to_pay)}
                hint={`${formatCedis(dashboard.fees.to_collect_now)} due now`}
                icon={<Wallet className="size-4" />}
                to={schoolPath('/fees/bills?status=due')}
              />
            ) : null}
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            {chartVisible(hiddenCharts, 'students_by_class') && dashboard.students ? (
              <ChartCard
                title="Students by class"
                description="Current academic year placement"
                onHide={() => chartKey && hideChart(chartKey, 'students_by_class')}
              >
                <HorizontalBars
                  data={dashboard.students.classes.map((item) => ({
                    name: item.name,
                    value: item.count,
                  }))}
                  valueLabel="Students"
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'attendance_today') && dashboard.attendance ? (
              <ChartCard
                title="Attendance today"
                description="Present, absent, and not marked"
                onHide={() => chartKey && hideChart(chartKey, 'attendance_today')}
              >
                <DonutChart
                  data={[
                    { name: 'Present', value: dashboard.attendance.present, color: 'oklch(0.42 0.08 158)' },
                    { name: 'Absent', value: dashboard.attendance.absent, color: 'oklch(0.58 0.14 35)' },
                    { name: 'Not marked', value: dashboard.attendance.unmarked, color: 'oklch(0.72 0.12 85)' },
                  ]}
                  centerValue={attendanceRate(dashboard.attendance.present, dashboard.attendance.total)}
                  centerLabel="present"
                />
                <Legend
                  items={[
                    { label: 'Present', value: dashboard.attendance.present, color: 'bg-chart-1' },
                    { label: 'Absent', value: dashboard.attendance.absent, color: 'bg-chart-3' },
                    { label: 'Not marked', value: dashboard.attendance.unmarked, color: 'bg-chart-2' },
                  ]}
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'fee_collection') && dashboard.fees ? (
              <ChartCard
                title="Fee collection"
                description="Cash collected against remaining balance"
                onHide={() => chartKey && hideChart(chartKey, 'fee_collection')}
              >
                <GaugeChart
                  value={
                    dashboard.fees.billed > 0
                      ? Math.round((dashboard.fees.collected / dashboard.fees.billed) * 100)
                      : 0
                  }
                  label="collected"
                />
                <Legend
                  items={[
                    { label: 'Collected', value: formatCedis(dashboard.fees.collected), color: 'bg-chart-1' },
                    { label: 'Discounted', value: formatCedis(dashboard.fees.discounted), color: 'bg-chart-4' },
                    { label: 'Still to pay', value: formatCedis(dashboard.fees.still_to_pay), color: 'bg-chart-2' },
                  ]}
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'staff_attendance_today') && dashboard.staff_attendance ? (
              <ChartCard
                title="Staff attendance today"
                description="Present, absent, and not marked"
                onHide={() => chartKey && hideChart(chartKey, 'staff_attendance_today')}
              >
                <StatusTiles
                  items={[
                    { label: 'Present', value: dashboard.staff_attendance.present, tone: 'green' },
                    { label: 'Absent', value: dashboard.staff_attendance.absent, tone: 'clay' },
                    { label: 'Not marked', value: dashboard.staff_attendance.unmarked, tone: 'gold' },
                  ]}
                />
                <p className="mt-3 text-sm text-muted-foreground">
                  {attendanceRate(
                    dashboard.staff_attendance.present,
                    dashboard.staff_attendance.total,
                  )}{' '}
                  of {dashboard.staff_attendance.total} staff marked present
                </p>
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'report_progress') && dashboard.reports ? (
              <ChartCard
                title="Report progress"
                description="Current term report cards"
                onHide={() => chartKey && hideChart(chartKey, 'report_progress')}
              >
                <CompositionBar
                  data={[
                    {
                      name: 'Complete',
                      value: dashboard.reports.complete,
                      color: 'oklch(0.42 0.08 158)',
                      display: String(dashboard.reports.complete),
                    },
                    {
                      name: 'In progress',
                      value: dashboard.reports.in_progress,
                      color: 'oklch(0.55 0.08 220)',
                      display: String(dashboard.reports.in_progress),
                    },
                    {
                      name: 'No records',
                      value: dashboard.reports.no_records,
                      color: 'oklch(0.72 0.12 85)',
                      display: String(dashboard.reports.no_records),
                    },
                  ]}
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'promotions') && dashboard.promotions ? (
              <ChartCard
                title="Promotions"
                description={
                  dashboard.promotions.to_year_name
                    ? `Moved into ${dashboard.promotions.to_year_name}`
                    : 'Next academic year is not set'
                }
                onHide={() => chartKey && hideChart(chartKey, 'promotions')}
              >
                <ProgressMeter
                  done={dashboard.promotions.promoted}
                  remaining={dashboard.promotions.pending}
                  doneLabel="Promoted"
                  remainingLabel="Pending"
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'payments_by_method') && dashboard.payment_methods ? (
              <ChartCard
                title="Payments by method"
                description="Cash and bank collections this year"
                onHide={() => chartKey && hideChart(chartKey, 'payments_by_method')}
              >
                <CompareBars
                  items={[
                    {
                      name: 'Cash',
                      value: dashboard.payment_methods.cash,
                      display: formatCedis(dashboard.payment_methods.cash),
                      color: 'oklch(0.42 0.08 158)',
                    },
                    {
                      name: 'Bank',
                      value: dashboard.payment_methods.bank,
                      display: formatCedis(dashboard.payment_methods.bank),
                      color: 'oklch(0.55 0.08 220)',
                    },
                  ]}
                />
              </ChartCard>
            ) : null}
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            {chartVisible(hiddenCharts, 'attendance_week') && dashboard.attendance ? (
              <ChartCard
                title="Attendance this week"
                description="Daily roll for the last seven days"
                onHide={() => chartKey && hideChart(chartKey, 'attendance_week')}
              >
                <AttendanceTrendChart
                  data={dashboard.attendance.trend.map((item) => ({
                    label: shortDay(item.day),
                    present: item.present,
                    absent: item.absent,
                    unmarked: item.unmarked,
                  }))}
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'fees_by_class') && dashboard.fees ? (
              <ChartCard
                title="Fees by class"
                description="Collected and still to pay, in cedis"
                onHide={() => chartKey && hideChart(chartKey, 'fees_by_class')}
              >
                {dashboard.fees.classes.some((item) => item.collected > 0 || item.outstanding > 0) ? (
                  <FeeClassChart
                    data={dashboard.fees.classes
                      .filter((item) => item.collected > 0 || item.outstanding > 0)
                      .map((item) => ({
                        name: item.name,
                        collected: item.collected / 100,
                        outstanding: item.outstanding / 100,
                      }))}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No class fee balances yet.</p>
                )}
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'attendance_by_class') && dashboard.attendance ? (
              <ChartCard
                title="Attendance by class"
                description="Share of today’s class roll marked present"
                onHide={() => chartKey && hideChart(chartKey, 'attendance_by_class')}
              >
                <RateRows
                  data={dashboard.attendance.classes
                    .filter((item) => item.total > 0)
                    .map((item) => ({
                      name: item.name,
                      value: Math.round((item.present / item.total) * 100),
                    }))}
                />
              </ChartCard>
            ) : null}
            {chartVisible(hiddenCharts, 'average_score_by_class') && dashboard.reports ? (
              <ChartCard
                title="Average score by class"
                description="Mean of complete report averages this term"
                onHide={() => chartKey && hideChart(chartKey, 'average_score_by_class')}
              >
                {dashboard.reports.classes.some((item) => item.average !== null) ? (
                  <ScoreColumns
                    data={dashboard.reports.classes
                      .filter((item) => item.average !== null)
                      .map((item) => ({
                        name: item.name,
                        value: item.average ?? 0,
                      }))}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No complete class averages yet.</p>
                )}
              </ChartCard>
            ) : null}
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Needs attention</CardTitle>
                <CardDescription>Open the next school task from here.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {nextSteps.length === 0 ? (
                  <div className="rounded-xl bg-[oklch(0.42_0.08_158_/_0.12)] px-3 py-3 text-sm text-[oklch(0.38_0.07_158)]">
                    Nothing is waiting today.
                  </div>
                ) : (
                  nextSteps.map((step) => (
                    <Link
                      key={step.to + step.label}
                      to={step.to}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-opacity hover:opacity-90',
                        attentionTone[step.tone].row,
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-lg',
                          attentionTone[step.tone].icon,
                        )}
                      >
                        <step.icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1 font-medium">{step.label}</span>
                      <Badge className={attentionTone[step.tone].badge}>Open</Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
            {dashboard.fees ? (
              <Card>
                <CardHeader>
                  <CardTitle>Recent payments</CardTitle>
                  <CardDescription>Latest cash and bank collections this year.</CardDescription>
                </CardHeader>
                <CardContent>
                  {dashboard.fees.recent.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>Fee</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dashboard.fees.recent.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <p className="font-medium">{item.student_name}</p>
                              <p className="text-xs text-muted-foreground">{formatDate(item.paid_on)}</p>
                            </TableCell>
                            <TableCell>{item.fee_name}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatCedis(item.amount)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <CardTitle>Today’s classes</CardTitle>
                  <CardDescription>Attendance by class for the current year.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  {(dashboard.attendance?.classes ?? [])
                    .filter((item) => item.total > 0)
                    .map((item) => (
                      <div key={item.class_id} className="flex items-center justify-between text-sm">
                        <span>{item.name}</span>
                        <span className="text-muted-foreground">
                          {item.present} present · {item.unmarked} not marked
                        </span>
                      </div>
                    ))}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {shortcuts.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-xl border bg-card px-4 py-4 transition-colors hover:bg-muted"
              >
                <item.icon className="size-4 text-primary" />
                <p className="mt-3 font-medium">{item.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{item.hint}</p>
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  )
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  to,
}: {
  label: string
  value: ReactNode
  hint: string
  icon: ReactNode
  to: string
}) {
  return (
    <Link to={to} className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardDescription>{label}</CardDescription>
            <span className="rounded-lg bg-primary/10 p-2 text-primary">{icon}</span>
          </div>
          <CardTitle className="text-2xl leading-none font-[560] tracking-tight tabular-nums">
            {value}
          </CardTitle>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </CardHeader>
      </Card>
    </Link>
  )
}

function ChartCard({
  title,
  description,
  onHide,
  children,
}: {
  title: string
  description: string
  onHide: () => void
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onHide}>
            <EyeOff className="size-4" />
            Hide
          </Button>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function chartVisible(hidden: DashboardChartId[], chartId: DashboardChartId) {
  return !hidden.includes(chartId)
}

function availableCharts(dashboard: SchoolDashboard): DashboardChartId[] {
  const charts: DashboardChartId[] = []
  if (dashboard.students) charts.push('students_by_class')
  if (dashboard.attendance) {
    charts.push('attendance_today', 'attendance_week', 'attendance_by_class')
  }
  if (dashboard.fees) charts.push('fee_collection', 'fees_by_class')
  if (dashboard.staff_attendance) charts.push('staff_attendance_today')
  if (dashboard.reports) charts.push('report_progress', 'average_score_by_class')
  if (dashboard.promotions) charts.push('promotions')
  if (dashboard.payment_methods) charts.push('payments_by_method')
  return charts
}

function Legend({
  items,
}: {
  items: { label: string; value: ReactNode; color: string }[]
}) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {items.map((item) => (
        <div key={item.label} className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <span className={cn('size-2.5 rounded-full', item.color)} />
            {item.label}
          </span>
          <span className="tabular-nums">{item.value}</span>
        </div>
      ))}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
      <div className="h-28 animate-pulse rounded-xl bg-muted" />
    </div>
  )
}

const attentionTone = {
  gold: {
    row: 'bg-[oklch(0.72_0.12_85_/_0.18)] text-[oklch(0.38_0.06_75)]',
    icon: 'bg-[oklch(0.72_0.12_85)] text-[oklch(0.28_0.04_75)]',
    badge: 'border-transparent bg-[oklch(0.72_0.12_85)] text-[oklch(0.28_0.04_75)]',
  },
  clay: {
    row: 'bg-[oklch(0.58_0.14_35_/_0.14)] text-[oklch(0.42_0.1_35)]',
    icon: 'bg-[oklch(0.58_0.14_35)] text-white',
    badge: 'border-transparent bg-[oklch(0.58_0.14_35)] text-white',
  },
  green: {
    row: 'bg-[oklch(0.42_0.08_158_/_0.12)] text-[oklch(0.32_0.06_158)]',
    icon: 'bg-[oklch(0.42_0.08_158)] text-white',
    badge: 'border-transparent bg-[oklch(0.42_0.08_158)] text-white',
  },
  blue: {
    row: 'bg-[oklch(0.55_0.08_220_/_0.14)] text-[oklch(0.35_0.06_220)]',
    icon: 'bg-[oklch(0.55_0.08_220)] text-white',
    badge: 'border-transparent bg-[oklch(0.55_0.08_220)] text-white',
  },
} as const

type AttentionTone = keyof typeof attentionTone

function nextStepLinks({
  canManageAcademics,
  canMarkAttendance,
  canMarkStaff,
  canSeeStudents,
  canSetupTests,
  canScore,
  canSeeReports,
  canBillFees,
  dashboard,
}: {
  canManageAcademics: boolean
  canMarkAttendance: boolean
  canMarkStaff: boolean
  canSeeStudents: boolean
  canSetupTests: boolean
  canScore: boolean
  canSeeReports: boolean
  canBillFees: boolean
  dashboard: SchoolDashboard | undefined
}) {
  const steps: { to: string; label: string; tone: AttentionTone; icon: LucideIcon }[] = []
  if (!dashboard) return steps
  if (canManageAcademics && !dashboard.year_name) {
    steps.push({
      to: schoolPath('/academics'),
      label: 'Set the current academic year',
      tone: 'blue',
      icon: GraduationCap,
    })
  }
  if (canSeeStudents && dashboard.students?.total === 0) {
    steps.push({
      to: schoolPath('/students'),
      label: 'Add the first student',
      tone: 'green',
      icon: Users,
    })
  }
  const unmarkedToday = dashboard.attendance?.unmarked
  if (canMarkAttendance && unmarkedToday !== undefined && unmarkedToday > 0) {
    steps.push({
      to: schoolPath('/attendance'),
      label: `${unmarkedToday} ${unmarkedToday === 1 ? 'student is' : 'students are'} not marked for today`,
      tone: 'gold',
      icon: CalendarCheck,
    })
  }
  const unmarkedStaff = dashboard.staff_attendance?.unmarked
  if (canMarkStaff && unmarkedStaff !== undefined && unmarkedStaff > 0) {
    steps.push({
      to: schoolPath('/attendance/staff'),
      label: `${unmarkedStaff} ${unmarkedStaff === 1 ? 'staff member is' : 'staff members are'} not marked for today`,
      tone: 'clay',
      icon: UserRound,
    })
  }
  const unplaced = dashboard.students?.unplaced
  if (canSeeStudents && unplaced !== undefined && unplaced > 0) {
    steps.push({
      to: schoolPath('/students?unplaced=1'),
      label: `${unplaced} ${unplaced === 1 ? 'student is' : 'students are'} not placed in a class`,
      tone: 'blue',
      icon: Users,
    })
  }
  const weightTotal = dashboard.scheme_weight_total
  if (canSetupTests && dashboard.year_name && weightTotal !== undefined && weightTotal !== 100) {
    steps.push({
      to: schoolPath('/marks/tests'),
      label: `Test weights add up to ${weightTotal}%. Setup tests needs 100%.`,
      tone: 'blue',
      icon: ClipboardList,
    })
  }
  if (canScore && dashboard.year_name && weightTotal === 100) {
    steps.push({
      to: schoolPath('/marks'),
      label: 'Record scores for the current term',
      tone: 'green',
      icon: ClipboardList,
    })
  }
  if (canSeeReports && dashboard.year_name && weightTotal === 100) {
    steps.push({
      to: schoolPath('/marks/reports'),
      label: 'Review report cards for the current term',
      tone: 'green',
      icon: GraduationCap,
    })
  }
  const pupilsToCollect = dashboard.fees?.pupils_to_collect
  if (canBillFees && pupilsToCollect !== undefined && pupilsToCollect > 0) {
    steps.push({
      to: schoolPath('/fees/bills?status=due'),
      label: `${pupilsToCollect} ${pupilsToCollect === 1 ? 'student still owes' : 'students still owe'} fees now`,
      tone: 'clay',
      icon: Wallet,
    })
  }
  return steps
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function formatLongDay(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

function shortDay(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(new Date(year, month - 1, day))
}

function attendanceRate(present: number, total: number) {
  if (total === 0) return '—'
  return `${Math.round((present / total) * 100)}%`
}

function collectionRate(collected: number, billed: number) {
  if (billed <= 0) return '—'
  return `${Math.round((collected / billed) * 100)}%`
}
