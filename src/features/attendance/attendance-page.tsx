import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate, useSearchParams } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate } from '@/features/academics/dates'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  exportStudentAttendance,
  fetchAttendanceHistory,
  fetchAttendanceRoll,
  fetchStudentSummary,
  getErrorMessage,
  saveAttendanceRoll,
  type AttendanceMark,
  type AttendanceRoll,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'

export function AttendancePage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'student_attendance')
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'history' ? 'history' : 'mark'
  const classId = params.get('class') ?? ''
  const q = params.get('q') ?? ''
  const markFilter = params.get('mark')
  const [draft, setDraft] = useState(q)
  const { year, yearId, isCurrentYear, classes } = useViewingYear()
  const fallbackDay = year ? defaultDayForYear(year.starts_on, year.ends_on) : todayIso()
  const chosenDay = params.get('day') ?? ''
  const day =
    year && chosenDay && chosenDay >= year.starts_on && chosenDay <= year.ends_on
      ? chosenDay
      : fallbackDay
  const chosenFrom = params.get('from') ?? ''
  const chosenTo = params.get('to') ?? ''
  const rawFrom =
    year && chosenFrom && chosenFrom >= year.starts_on && chosenFrom <= year.ends_on
      ? chosenFrom
      : shiftIso(day, -6)
  const dateFrom = year && rawFrom < year.starts_on ? year.starts_on : rawFrom
  const dateTo =
    year && chosenTo && chosenTo >= year.starts_on && chosenTo <= year.ends_on ? chosenTo : day
  const summaryQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'summary', yearId],
    queryFn: () => fetchStudentSummary(yearId),
    enabled: Boolean(token && schoolSlug && canManage),
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.trim() === q) return
      const updated = new URLSearchParams(params)
      if (draft.trim()) updated.set('q', draft.trim())
      else updated.delete('q')
      setParams(updated)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, params, setParams])

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  function setAttendanceParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    setParams(updated)
  }

  const counts = new Map((summaryQuery.data?.classes ?? []).map((item) => [item.class_id, item.count]))

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Student attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {year
              ? isCurrentYear
                ? `${year.name}. Mark a class for the day, then review earlier records.`
                : `${year.name}. Review attendance recorded for this year.`
              : 'Set a current academic year first.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === 'history' ? (
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Search students"
              aria-label="Search students"
              className="w-56"
            />
          ) : null}
          <ExportButton
            disabled={view === 'mark' && !classId}
            onExport={() =>
              view === 'history'
                ? exportStudentAttendance({
                    dateFrom,
                    dateTo,
                    classId,
                    mark: markFilter === 'PRESENT' || markFilter === 'ABSENT' ? markFilter : '',
                    q,
                    yearId,
                  })
                : exportStudentAttendance({ day, classId, yearId })
            }
          />
        </div>
      </div>
      <div className="flex gap-2">
        <ClassChip label="Mark roll" active={view === 'mark'} onClick={() => setAttendanceParam('view', '')} />
        <ClassChip
          label="History"
          active={view === 'history'}
          onClick={() => setAttendanceParam('view', 'history')}
        />
      </div>
      {view === 'mark' ? (
        <MarkRoll
          classId={classId}
          day={day}
          yearId={yearId}
          canMark={isCurrentYear}
          counts={counts}
          classes={classes}
          onClass={(value) => setAttendanceParam('class', value)}
          onDay={(value) => setAttendanceParam('day', value)}
        />
      ) : (
        <AttendanceHistory
          classId={classId}
          dateFrom={dateFrom}
          dateTo={dateTo}
          mark={markFilter === 'PRESENT' || markFilter === 'ABSENT' ? markFilter : ''}
          q={q}
          yearId={yearId}
          counts={counts}
          classes={classes}
          onClass={(value) => setAttendanceParam('class', value)}
          onFrom={(value) => setAttendanceParam('from', value)}
          onTo={(value) => setAttendanceParam('to', value)}
          onMark={(value) => setAttendanceParam('mark', value)}
        />
      )}
    </div>
  )
}

function MarkRoll({
  classId,
  day,
  yearId,
  canMark,
  counts,
  classes,
  onClass,
  onDay,
}: {
  classId: string
  day: string
  yearId: string
  canMark: boolean
  counts: Map<string, number>
  classes: { id: string; name: string }[]
  onClass: (value: string) => void
  onDay: (value: string) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const rollQuery = useQuery({
    queryKey: ['school', 'attendance', schoolSlug, classId, day, yearId],
    queryFn: () => fetchAttendanceRoll(classId, day, yearId),
    enabled: Boolean(classId && day && yearId),
  })
  const roll = rollQuery.data

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Date
          <Input type="date" value={day} max={todayIso()} onChange={(event) => onDay(event.target.value)} className="w-44" />
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {classes.map((item) => {
          const count = counts.get(item.id) ?? 0
          return (
            <ClassChip
              key={item.id}
              label={`${item.name} (${count})`}
              active={classId === item.id}
              disabled={count === 0}
              onClick={() => onClass(item.id)}
            />
          )
        })}
      </div>
      {!classId ? <p className="text-sm text-muted-foreground">Choose a class to mark the roll.</p> : null}
      {rollQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(rollQuery.error)}
        </p>
      ) : null}
      {rollQuery.isPending && classId ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {roll ? (
        <RollEditor
          key={`${classId}:${day}:${yearId}:${rollQuery.dataUpdatedAt}`}
          roll={roll}
          classId={classId}
          day={day}
          canMark={canMark}
        />
      ) : null}
    </>
  )
}

function RollEditor({
  roll,
  classId,
  day,
  canMark,
}: {
  roll: AttendanceRoll
  classId: string
  day: string
  canMark: boolean
}) {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, AttendanceMark | null>>(() =>
    Object.fromEntries(roll.items.map((item) => [item.student_id, item.mark])),
  )
  const saveMutation = useMutation({
    meta: { success: 'Attendance saved' },
    mutationFn: saveAttendanceRoll,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'attendance'] })
    },
  })
  const marked = useMemo(
    () => Object.values(drafts).filter((value) => value === 'PRESENT' || value === 'ABSENT').length,
    [drafts],
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {roll.class_name} · {formatDate(roll.day)} · {roll.present} present · {roll.absent} absent · {roll.unmarked} not marked
        </p>
        {canMark ? (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setDrafts(Object.fromEntries(roll.items.map((item) => [item.student_id, 'PRESENT'])))
            }
          >
            Mark all present
          </Button>
          <Button
            type="button"
            disabled={marked === 0 || saveMutation.isPending}
            onClick={() =>
              saveMutation.mutate({
                class_id: classId,
                day,
                entries: roll.items
                  .filter((item) => drafts[item.student_id])
                  .map((item) => ({
                    student_id: item.student_id,
                    mark: drafts[item.student_id] as AttendanceMark,
                  })),
              })
            }
          >
            Save roll
          </Button>
        </div>
        ) : null}
      </div>
      {saveMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(saveMutation.error)}
        </p>
      ) : null}
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Mark</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roll.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground">
                  No student is placed in this class.
                </TableCell>
              </TableRow>
            ) : (
              roll.items.map((item) => (
                <TableRow key={item.student_id}>
                  <TableCell>{item.admission_number}</TableCell>
                  <TableCell className="font-medium">{item.full_name}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <ClassChip
                        label="Present"
                        active={drafts[item.student_id] === 'PRESENT'}
                        disabled={!canMark}
                        onClick={() =>
                          setDrafts((current) => ({ ...current, [item.student_id]: 'PRESENT' }))
                        }
                      />
                      <ClassChip
                        label="Absent"
                        tone="danger"
                        active={drafts[item.student_id] === 'ABSENT'}
                        disabled={!canMark}
                        onClick={() =>
                          setDrafts((current) => ({ ...current, [item.student_id]: 'ABSENT' }))
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function AttendanceHistory({
  classId,
  dateFrom,
  dateTo,
  mark,
  q,
  yearId,
  counts,
  classes,
  onClass,
  onFrom,
  onTo,
  onMark,
}: {
  classId: string
  dateFrom: string
  dateTo: string
  mark: AttendanceMark | ''
  q: string
  yearId: string
  counts: Map<string, number>
  classes: { id: string; name: string }[]
  onClass: (value: string) => void
  onFrom: (value: string) => void
  onTo: (value: string) => void
  onMark: (value: string) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const historyQuery = useQuery({
    queryKey: [
      'school',
      'attendance',
      'history',
      schoolSlug,
      classId,
      dateFrom,
      dateTo,
      mark,
      q,
      yearId,
    ],
    queryFn: () =>
      fetchAttendanceHistory({
        date_from: dateFrom,
        date_to: dateTo,
        class_id: classId,
        mark: mark || undefined,
        q,
        year_id: yearId,
      }),
    enabled: Boolean(dateFrom && dateTo && yearId),
  })
  const history = historyQuery.data

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          From
          <Input type="date" value={dateFrom} onChange={(event) => onFrom(event.target.value)} className="w-44" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <Input type="date" value={dateTo} onChange={(event) => onTo(event.target.value)} className="w-44" />
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <ClassChip label="All classes" active={!classId} onClick={() => onClass('')} />
        {classes.map((item) => {
          const count = counts.get(item.id) ?? 0
          return (
            <ClassChip
              key={item.id}
              label={`${item.name} (${count})`}
              active={classId === item.id}
              disabled={count === 0}
              onClick={() => onClass(item.id)}
            />
          )
        })}
      </div>
      <div className="flex gap-2">
        <ClassChip label="All marks" active={!mark} onClick={() => onMark('')} />
        <ClassChip label="Present" active={mark === 'PRESENT'} onClick={() => onMark('PRESENT')} />
        <ClassChip
          label="Absent"
          tone="danger"
          active={mark === 'ABSENT'}
          onClick={() => onMark('ABSENT')}
        />
      </div>
      {historyQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(historyQuery.error)}
        </p>
      ) : null}
      {historyQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {history ? (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Date</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Mark</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    No attendance records match these filters.
                  </TableCell>
                </TableRow>
              ) : (
                history.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.day)}</TableCell>
                    <TableCell>{item.admission_number}</TableCell>
                    <TableCell className="font-medium">{item.full_name}</TableCell>
                    <TableCell>{item.class_name}</TableCell>
                    <TableCell>
                      <Badge variant={item.mark === 'PRESENT' ? 'secondary' : 'destructive'}>
                        {item.mark === 'PRESENT' ? 'Present' : 'Absent'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </>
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
