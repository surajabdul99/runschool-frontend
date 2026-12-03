import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate } from 'react-router'

import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  fetchAcademicYear,
  fetchAcademics,
  fetchScoreSheet,
  fetchSubjects,
  getErrorMessage,
  saveScoreSheet,
  type ScoreSheet,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function ScoresPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const [classId, setClassId] = useState('')
  const [termChoice, setTermChoice] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const subjectsQuery = useQuery({
    queryKey: ['school', 'subjects', schoolSlug],
    queryFn: fetchSubjects,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', 'year', schoolSlug, currentYear?.id],
    queryFn: () => fetchAcademicYear(currentYear?.id ?? ''),
    enabled: Boolean(token && currentYear?.id),
  })
  const defaultTermId =
    yearQuery.data?.terms.find((term) => term.is_current)?.id ?? yearQuery.data?.terms[0]?.id ?? ''
  const termId = termChoice || defaultTermId
  const offered = (subjectsQuery.data ?? []).filter((subject) => subject.class_ids.includes(classId))
  const ready = Boolean(classId && termId && subjectId)
  const sheetQuery = useQuery({
    queryKey: ['school', 'scores', schoolSlug, classId, termId, subjectId],
    queryFn: () => fetchScoreSheet(classId, termId, subjectId),
    enabled: Boolean(token && ready),
  })
  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const sheet = sheetQuery.data

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Record scores" />
      <p className="text-sm text-muted-foreground">
        {currentYear ? currentYear.name : 'Set a current academic year first.'}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Mark book</CardTitle>
          <CardDescription>One class, one term, and one subject. A locked term cannot be edited.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field label="Class" htmlFor="score-class">
            <Select
              id="score-class"
              value={classId}
              onValueChange={(value) => {
                setClassId(value)
                setSubjectId('')
              }}
              placeholder="Choose a class"
              options={(academicsQuery.data?.classes ?? []).map((item) => ({ value: item.id, label: item.name }))}
            />
          </Field>
          <Field label="Term" htmlFor="score-term">
            <Select
              id="score-term"
              value={termId}
              onValueChange={setTermChoice}
              placeholder="Choose a term"
              options={(yearQuery.data?.terms ?? []).map((item) => ({ value: item.id, label: item.name }))}
            />
          </Field>
          <Field label="Subject" htmlFor="score-subject">
            <Select
              id="score-subject"
              value={subjectId}
              onValueChange={setSubjectId}
              placeholder="Choose a subject"
              disabled={!classId}
              options={offered.map((item) => ({ value: item.id, label: item.name }))}
            />
          </Field>
        </CardContent>
      </Card>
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Enter scores
          {sheet.is_locked ? <Badge variant="secondary">Locked</Badge> : null}
        </CardTitle>
        <CardDescription>
          {sheet.scheme_ready ? (
            'Empty cells stay empty. The total appears when every test for that pupil is filled.'
          ) : (
            <>
              Weights must add up to 100 before these scores can be saved.{' '}
              <Link className="text-foreground underline" to={schoolPath('/marks/tests')}>
                Open academic tests
              </Link>
            </>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {saveMutation.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(saveMutation.error)}
          </p>
        ) : null}
        {sheet.students.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pupils are placed in this class.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pupil</TableHead>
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
                  <TableCell>
                    <p className="font-medium">{student.full_name}</p>
                    <p className="text-xs text-muted-foreground">{student.admission_number}</p>
                  </TableCell>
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
        )}
        <Button
          type="button"
          className="self-start"
          disabled={sheet.is_locked || !sheet.scheme_ready || saveMutation.isPending || sheet.students.length === 0}
          onClick={() => saveMutation.mutate()}
        >
          {saveMutation.isPending ? 'Saving…' : 'Save scores'}
        </Button>
      </CardContent>
    </Card>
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
