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
  exportStaffAttendance,
  fetchStaffAttendanceHistory,
  fetchStaffAttendanceRoll,
  getErrorMessage,
  saveStaffAttendanceRoll,
  type AttendanceMark,
  type StaffAttendanceRoll,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'
import { ROLE_LABELS, type Role } from '@/types/auth'

export function StaffAttendancePage() {
  const user = useAuthStore((state) => state.user)
  const canManage = canOpenPage(user, 'staff_attendance')
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'history' ? 'history' : 'mark'
  const q = params.get('q') ?? ''
  const markFilter = params.get('mark')
  const [draft, setDraft] = useState(q)
  const { year, yearId, isCurrentYear } = useViewingYear()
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

  function setParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Staff attendance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {year
              ? isCurrentYear
                ? `${year.name}. Mark staff for the day, then review earlier records.`
                : `${year.name}. Review staff attendance recorded for this year.`
              : 'Set a current academic year first.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {view === 'history' ? (
            <Input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Search staff"
              aria-label="Search staff"
              className="w-56"
            />
          ) : null}
          <ExportButton
            onExport={() =>
              view === 'history'
                ? exportStaffAttendance({
                    dateFrom,
                    dateTo,
                    mark: markFilter === 'PRESENT' || markFilter === 'ABSENT' ? markFilter : '',
                    q,
                    yearId,
                  })
                : exportStaffAttendance({ day, yearId })
            }
          />
        </div>
      </div>
      <div className="flex gap-2">
        <ClassChip label="Mark roll" active={view === 'mark'} onClick={() => setParam('view', '')} />
        <ClassChip label="History" active={view === 'history'} onClick={() => setParam('view', 'history')} />
      </div>
      {view === 'mark' ? (
        <StaffRoll day={day} yearId={yearId} canMark={isCurrentYear} onDay={(value) => setParam('day', value)} />
      ) : (
        <StaffHistory
          dateFrom={dateFrom}
          dateTo={dateTo}
          mark={markFilter === 'PRESENT' || markFilter === 'ABSENT' ? markFilter : ''}
          q={q}
          yearId={yearId}
          onFrom={(value) => setParam('from', value)}
          onTo={(value) => setParam('to', value)}
          onMark={(value) => setParam('mark', value)}
        />
      )}
    </div>
  )
}

function StaffRoll({
  day,
  yearId,
  canMark,
  onDay,
}: {
  day: string
  yearId: string
  canMark: boolean
  onDay: (value: string) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const rollQuery = useQuery({
    queryKey: ['school', 'attendance', 'staff', schoolSlug, day, yearId],
    queryFn: () => fetchStaffAttendanceRoll(day, yearId),
    enabled: Boolean(day && yearId),
  })
  const roll = rollQuery.data

  return (
    <>
      <label className="flex w-44 flex-col gap-1 text-sm">
        Date
        <Input type="date" value={day} max={todayIso()} onChange={(event) => onDay(event.target.value)} />
      </label>
      {rollQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(rollQuery.error)}
        </p>
      ) : null}
      {rollQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {roll ? (
        <StaffRollEditor key={`${day}:${yearId}:${rollQuery.dataUpdatedAt}`} roll={roll} day={day} canMark={canMark} />
      ) : null}
    </>
  )
}

type StaffDraft = {
  mark: AttendanceMark | null
  check_in: string
  check_out: string
}

function StaffRollEditor({
  roll,
  day,
  canMark,
}: {
  roll: StaffAttendanceRoll
  day: string
  canMark: boolean
}) {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, StaffDraft>>(() =>
    Object.fromEntries(
      roll.items.map((item) => [
        item.user_id,
        { mark: item.mark, check_in: item.check_in ?? '', check_out: item.check_out ?? '' },
      ]),
    ),
  )
  const saveMutation = useMutation({
    meta: { success: 'Staff attendance saved' },
    mutationFn: saveStaffAttendanceRoll,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'attendance', 'staff'] })
    },
  })
  const marked = useMemo(
    () => Object.values(drafts).filter((item) => item.mark === 'PRESENT' || item.mark === 'ABSENT').length,
    [drafts],
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {formatDate(roll.day)} · {roll.present} present · {roll.absent} absent · {roll.unmarked} not marked
        </p>
        {canMark ? (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setDrafts(
                  Object.fromEntries(
                    roll.items.map((item) => [
                      item.user_id,
                      { mark: 'PRESENT', check_in: drafts[item.user_id]?.check_in ?? '', check_out: drafts[item.user_id]?.check_out ?? '' },
                    ]),
                  ),
                )
              }
            >
              Mark all present
            </Button>
            <Button
              type="button"
              disabled={marked === 0 || saveMutation.isPending}
              onClick={() =>
                saveMutation.mutate({
                  day,
                  entries: roll.items
                    .filter((item) => drafts[item.user_id]?.mark)
                    .map((item) => ({
                      user_id: item.user_id,
                      mark: drafts[item.user_id].mark as AttendanceMark,
                      check_in:
                        drafts[item.user_id].mark === 'PRESENT'
                          ? drafts[item.user_id].check_in.slice(0, 5) || null
                          : null,
                      check_out:
                        drafts[item.user_id].mark === 'PRESENT'
                          ? drafts[item.user_id].check_out.slice(0, 5) || null
                          : null,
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
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Mark</TableHead>
              <TableHead>Check in</TableHead>
              <TableHead>Check out</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roll.items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  No active staff yet.
                </TableCell>
              </TableRow>
            ) : (
              roll.items.map((item) => {
                const draft = drafts[item.user_id]
                const present = draft?.mark === 'PRESENT'
                return (
                  <TableRow key={item.user_id}>
                    <TableCell className="font-medium">{item.full_name}</TableCell>
                    <TableCell>{ROLE_LABELS[item.role as Role] ?? item.role}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <ClassChip
                          label="Present"
                          active={present}
                          disabled={!canMark}
                          onClick={() =>
                            setDrafts((current) => ({
                              ...current,
                              [item.user_id]: { ...current[item.user_id], mark: 'PRESENT' },
                            }))
                          }
                        />
                        <ClassChip
                          label="Absent"
                          tone="danger"
                          active={draft?.mark === 'ABSENT'}
                          disabled={!canMark}
                          onClick={() =>
                            setDrafts((current) => ({
                              ...current,
                              [item.user_id]: { mark: 'ABSENT', check_in: '', check_out: '' },
                            }))
                          }
                        />
                      </div>
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        value={draft?.check_in ?? ''}
                        disabled={!canMark || !present}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [item.user_id]: { ...current[item.user_id], check_in: event.target.value },
                          }))
                        }
                        className="w-32"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="time"
                        value={draft?.check_out ?? ''}
                        disabled={!canMark || !present}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [item.user_id]: { ...current[item.user_id], check_out: event.target.value },
                          }))
                        }
                        className="w-32"
                      />
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

function StaffHistory({
  dateFrom,
  dateTo,
  mark,
  q,
  yearId,
  onFrom,
  onTo,
  onMark,
}: {
  dateFrom: string
  dateTo: string
  mark: AttendanceMark | ''
  q: string
  yearId: string
  onFrom: (value: string) => void
  onTo: (value: string) => void
  onMark: (value: string) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const historyQuery = useQuery({
    queryKey: ['school', 'attendance', 'staff', 'history', schoolSlug, dateFrom, dateTo, mark, q, yearId],
    queryFn: () =>
      fetchStaffAttendanceHistory({
        date_from: dateFrom,
        date_to: dateTo,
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
          <Input type="date" value={dateFrom} onChange={(event) => onFrom(event.target.value)} className="w-40" />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          To
          <Input type="date" value={dateTo} onChange={(event) => onTo(event.target.value)} className="w-40" />
        </label>
      </div>
      <div className="flex gap-2">
        <ClassChip label="All marks" active={!mark} onClick={() => onMark('')} />
        <ClassChip label="Present" active={mark === 'PRESENT'} onClick={() => onMark('PRESENT')} />
        <ClassChip label="Absent" tone="danger" active={mark === 'ABSENT'} onClick={() => onMark('ABSENT')} />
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
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Mark</TableHead>
                <TableHead>Check in</TableHead>
                <TableHead>Check out</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    No staff attendance records match these filters.
                  </TableCell>
                </TableRow>
              ) : (
                history.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.day)}</TableCell>
                    <TableCell className="font-medium">{item.full_name}</TableCell>
                    <TableCell>{ROLE_LABELS[item.role as Role] ?? item.role}</TableCell>
                    <TableCell>
                      <Badge variant={item.mark === 'PRESENT' ? 'secondary' : 'destructive'}>
                        {item.mark === 'PRESENT' ? 'Present' : 'Absent'}
                      </Badge>
                    </TableCell>
                    <TableCell>{item.check_in ?? '—'}</TableCell>
                    <TableCell>{item.check_out ?? '—'}</TableCell>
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
