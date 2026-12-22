import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  exportScores,
  fetchAcademicYear,
  fetchScoreSheet,
  fetchStudentSummary,
  fetchSubjects,
  getErrorMessage,
  saveScoreSheet,
  type ScoreSheet,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'

export function ScoresPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'scores')
  const [params, setParams] = useSearchParams()
  const classId = params.get('class') ?? ''
  const termChoice = params.get('term') ?? ''
  const subjectId = params.get('subject') ?? ''
  const { year, yearId, classes } = useViewingYear()
  const subjectsQuery = useQuery({
    queryKey: ['school', 'subjects', schoolSlug],
    queryFn: fetchSubjects,
    enabled: Boolean(token && schoolSlug && canManage),
  })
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
  const terms = yearQuery.data?.terms ?? []
  const defaultTermId = terms.find((term) => term.is_current)?.id ?? terms[0]?.id ?? ''
  const termId = terms.some((term) => term.id === termChoice) ? termChoice : defaultTermId
  const offered = (subjectsQuery.data ?? []).filter((subject) => subject.class_ids.includes(classId))
  const ready = Boolean(classId && termId && subjectId)
  const sheetQuery = useQuery({
    queryKey: ['school', 'scores', schoolSlug, classId, termId, subjectId],
    queryFn: () => fetchScoreSheet(classId, termId, subjectId),
    enabled: Boolean(token && ready),
  })
  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  function setScoreParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    if (key === 'class') updated.delete('subject')
    setParams(updated)
  }

  const sheet = sheetQuery.data
  const selectedClass = classes.find((item) => item.id === classId)
  const selectedSubject = offered.find((item) => item.id === subjectId)
  const counts = new Map((summaryQuery.data?.classes ?? []).map((item) => [item.class_id, item.count]))

  return (
    <div className="flex w-full flex-col gap-4">
      <div>
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">Score collection</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {year
            ? `${year.name}. Choose a class, then a subject.`
            : 'Set a current academic year first.'}
        </p>
      </div>
      {classes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No classes are assigned to you yet.</p>
      ) : null}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {classes.map((item) => {
          const count = counts.get(item.id) ?? 0
          return (
            <ClassChip
              key={item.id}
              label={`${item.name} (${count})`}
              active={classId === item.id}
              disabled={count === 0}
              onClick={() => setScoreParam('class', item.id)}
            />
          )
        })}
      </div>
      {classId ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {terms.map((term) => (
            <ClassChip
              key={term.id}
              label={term.is_locked ? `${term.name} · Locked` : term.name}
              active={termId === term.id}
              onClick={() => setScoreParam('term', term.id)}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Choose a class to see its subjects.</p>
      )}
      {classId && !subjectId ? (
        offered.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {selectedClass?.name ?? 'This class'} has no subjects yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offered.map((subject) => (
              <button
                key={subject.id}
                type="button"
                onClick={() => setScoreParam('subject', subject.id)}
                className="rounded-xl border bg-card px-4 py-4 text-left transition-colors hover:bg-muted"
              >
                <p className="font-medium">{subject.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">Enter scores</p>
              </button>
            ))}
          </div>
        )
      ) : null}
      {subjectId ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="self-start text-sm text-muted-foreground hover:underline"
            onClick={() => setScoreParam('subject', '')}
          >
            {selectedSubject?.name ?? 'Subject'} · Back to subjects
          </button>
          <ExportButton
            disabled={!ready}
            onExport={() => exportScores(classId, termId, subjectId)}
          />
        </div>
      ) : null}
      {sheetQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(sheetQuery.error)}
        </p>
      ) : null}
      {sheet ? (
        <ScoreEditor
          key={`${classId}:${termId}:${subjectId}:${sheetQuery.dataUpdatedAt}`}
          sheet={sheet}
          termId={termId}
          subjectId={subjectId}
        />
      ) : null}
    </div>
  )
}

function ScoreEditor({ sheet, termId, subjectId }: { sheet: ScoreSheet; termId: string; subjectId: string }) {
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const next: Record<string, string> = {}
    for (const student of sheet.students) {
      for (const score of student.scores) {
        next[`${student.student_id}:${score.component_id}`] = score.points === null ? '' : String(score.points)
      }
    }
    return next
  })
  const saveMutation = useMutation({
    meta: { success: 'Scores saved' },
    mutationFn: () => {
      const entries = Object.entries(draft).flatMap(([key, value]) => {
        if (value.trim() === '') return []
        const [studentId, componentId] = key.split(':')
        return [{ student_id: studentId, component_id: componentId, points: Number(value) }]
      })
      return saveScoreSheet({ term_id: termId, subject_id: subjectId, entries })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'scores', schoolSlug] })
    },
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-medium">
            Enter scores
            {sheet.is_locked ? <Badge variant="secondary">Locked</Badge> : null}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {sheet.scheme_ready ? (
              'Empty cells stay empty. The total appears when every test for that student is filled.'
            ) : (
              <>
                Weights must add up to 100 before these scores can be saved.{' '}
                <Link className="text-foreground underline" to={schoolPath('/marks/tests')}>
                  Open setup tests
                </Link>
              </>
            )}
          </p>
        </div>
        <Button
          type="button"
          disabled={sheet.is_locked || !sheet.scheme_ready || saveMutation.isPending || sheet.students.length === 0}
          onClick={() => saveMutation.mutate()}
        >
          {saveMutation.isPending ? 'Saving…' : 'Save scores'}
        </Button>
      </div>
        {saveMutation.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(saveMutation.error)}
          </p>
        ) : null}
        {sheet.students.length === 0 ? (
          <p className="text-sm text-muted-foreground">No students are placed in this class.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                {sheet.components.map((component) => (
                  <TableHead key={component.id}>
                    {component.test_type_name ? `${component.name} · ${component.test_type_name}` : component.name}
                    <span className="block font-normal text-muted-foreground">of {component.max_score}</span>
                  </TableHead>
                ))}
                <TableHead>Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sheet.students.map((student) => (
                <TableRow key={student.student_id}>
                  <TableCell>{student.admission_number}</TableCell>
                  <TableCell className="font-medium">{student.full_name}</TableCell>
                  {sheet.components.map((component) => {
                    const key = `${student.student_id}:${component.id}`
                    return (
                      <TableCell key={component.id}>
                        <Input
                          inputMode="numeric"
                          className="w-20"
                          disabled={sheet.is_locked}
                          value={draft[key] ?? ''}
                          onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
                        />
                      </TableCell>
                    )
                  })}
                  <TableCell className="font-medium">{pupilTotal(sheet, student.student_id, draft)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        )}
    </div>
  )
}

function pupilTotal(sheet: ScoreSheet, studentId: string, draft: Record<string, string>) {
  if (!sheet.scheme_ready || sheet.components.length === 0) return '—'
  let total = 0
  for (const component of sheet.components) {
    const value = draft[`${studentId}:${component.id}`]?.trim() ?? ''
    if (value === '') return '—'
    const points = Number(value)
    if (!Number.isFinite(points) || component.max_score === 0) return '—'
    total += (points / component.max_score) * component.weight
  }
  return String(Math.round(total * 10) / 10)
}
