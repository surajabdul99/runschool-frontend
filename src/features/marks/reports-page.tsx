import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'

import { AppDialog } from '@/components/app-dialog'
import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  downloadClassReportPdf,
  exportReports,
  fetchAcademicYear,
  fetchClassReports,
  fetchScheme,
  fetchStudentSummary,
  getDownloadErrorMessage,
  getErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'

import { BlankReportDialog } from './blank-report-dialog'

const statusLabels = {
  no_records: 'No records',
  in_progress: 'In progress',
  complete: 'Complete',
} as const

export function ReportsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'reports')
  const [params, setParams] = useSearchParams()
  const classId = params.get('class') ?? ''
  const termChoice = params.get('term') ?? ''
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [blankOpen, setBlankOpen] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const { year, yearId, classes } = useViewingYear()
  const summaryQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'summary', yearId],
    queryFn: () => fetchStudentSummary(yearId),
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', 'year', schoolSlug, yearId],
    queryFn: () => fetchAcademicYear(yearId),
    enabled: Boolean(token && yearId),
  })
  const schemeQuery = useQuery({
    queryKey: ['school', 'scheme', schoolSlug, yearId],
    queryFn: () => fetchScheme(yearId),
    enabled: Boolean(token && yearId && canManage),
  })
  const terms = yearQuery.data?.terms ?? []
  const defaultTermId = terms.find((term) => term.is_current)?.id ?? terms[0]?.id ?? ''
  const termId = terms.some((term) => term.id === termChoice) ? termChoice : defaultTermId
  const reportsQuery = useQuery({
    queryKey: ['school', 'reports', schoolSlug, classId, termId, q],
    queryFn: () => fetchClassReports(classId, termId, q),
    enabled: Boolean(token && classId && termId),
  })
  const classReportsQuery = useQuery({
    queryKey: ['school', 'reports', schoolSlug, classId, termId, ''],
    queryFn: () => fetchClassReports(classId, termId),
    enabled: Boolean(token && classId && termId),
  })
  const downloadMutation = useMutation({
    mutationFn: () => downloadClassReportPdf(classId, termId),
    onSuccess: () => {
      setDownloadOpen(false)
      setDownloadError('')
    },
    onError: async (error) => {
      setDownloadError(await getDownloadErrorMessage(error))
    },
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

  function setReportParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    setParams(updated)
  }

  const counts = new Map((summaryQuery.data?.classes ?? []).map((item) => [item.class_id, item.count]))
  const reports = reportsQuery.data
  const schemeReady = schemeQuery.data ? schemeQuery.data.weight_total === 100 : true
  const classItems = classReportsQuery.data?.items ?? []
  const completeCount = classItems.filter((item) => item.status === 'complete').length
  const incompleteCount = classItems.length - completeCount

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {year
              ? `${year.name}. Choose a class, then open a student report card.`
              : 'Set a current academic year first.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setBlankOpen(true)}>
            Download blank reports
          </Button>
          <Button type="button" variant="outline" asChild>
            <Link to={schoolPath('/marks/report-card')}>Report card setup</Link>
          </Button>
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search students"
            aria-label="Search students"
            className="w-56"
          />
        </div>
      </div>
      {schemeReady ? null : (
        <p className="text-sm text-muted-foreground">
          Weights must add up to 100 before averages can be shown.{' '}
          <Link className="text-foreground underline" to={schoolPath('/marks/tests')}>
            Open setup tests
          </Link>
        </p>
      )}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {classes.map((item) => {
          const count = counts.get(item.id) ?? 0
          return (
            <ClassChip
              key={item.id}
              label={`${item.name} (${count})`}
              active={classId === item.id}
              disabled={count === 0}
              onClick={() => setReportParam('class', item.id)}
            />
          )
        })}
      </div>
      {classId ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {terms.map((term) => (
              <ClassChip
                key={term.id}
                label={term.is_locked ? `${term.name} · Locked` : term.name}
                active={termId === term.id}
                onClick={() => setReportParam('term', term.id)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ExportButton
              disabled={!classId || !termId}
              onExport={() => exportReports(classId, termId, q)}
            />
            <Button
              type="button"
              disabled={!reports || reports.items.length === 0}
              onClick={() => {
                setDownloadError('')
                setDownloadOpen(true)
              }}
            >
              Download class reports
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Choose a class to see its reports.</p>
      )}
      {reportsQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(reportsQuery.error)}
        </p>
      ) : null}
      {reportsQuery.isPending && classId && termId ? (
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      ) : null}
      {reports ? (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Average</TableHead>
                <TableHead>Tests scored</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    {q ? 'No student matches this search.' : 'No student is placed in this class.'}
                  </TableCell>
                </TableRow>
              ) : (
                reports.items.map((item) => (
                  <TableRow
                    key={item.student_id}
                    className="cursor-pointer"
                    onClick={() =>
                      navigate(schoolPath(`/students/${item.student_id}?tab=records&term=${termId}`))
                    }
                  >
                    <TableCell>{item.admission_number}</TableCell>
                    <TableCell className="font-medium text-primary">{item.full_name}</TableCell>
                    <TableCell>{item.average_score === null ? '—' : item.average_score}</TableCell>
                    <TableCell>
                      {item.completed_tests}/{item.expected_tests}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={item.status === 'complete' ? 'secondary' : 'outline'}>
                          {statusLabels[item.status]}
                        </Badge>
                        {reports.is_locked ? <Badge variant="secondary">Issued</Badge> : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}
      <AppDialog
        open={downloadOpen}
        onOpenChange={setDownloadOpen}
        title="Download report"
        description="Complete report cards are included in one PDF, one page per student."
        actionLabel="Download"
        pending={downloadMutation.isPending}
        pendingLabel="Downloading…"
        error={
          downloadError
          || (completeCount === 0 ? 'No complete report cards for this class and term.' : undefined)
        }
        onAction={() => {
          if (completeCount === 0) return
          downloadMutation.mutate()
        }}
      >
        <div className="flex flex-col gap-2 rounded-lg bg-primary/10 px-3 py-3 text-sm">
          <p>
            <span className="font-medium">Completed reports:</span> {completeCount}
          </p>
          <p>
            <span className="font-medium">Incomplete reports:</span> {incompleteCount}
            {incompleteCount > 0
              ? '. Incomplete cards are left out of the class PDF. Finish score entry, or download a student card from Records.'
              : ''}
          </p>
        </div>
      </AppDialog>
      <BlankReportDialog
        key={blankOpen ? `${classId}-${termId}` : 'closed'}
        open={blankOpen}
        onOpenChange={setBlankOpen}
        initialClassId={classId}
        initialTermId={termId}
      />
    </div>
  )
}
