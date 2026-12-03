import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { Field } from '@/components/field'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { fetchAcademicYear, fetchAcademics, fetchReportCard, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function ReportCardSection({ studentId }: { studentId: string }) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const [termChoice, setTermChoice] = useState('')
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug),
  })
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', 'year', schoolSlug, currentYear?.id],
    queryFn: () => fetchAcademicYear(currentYear?.id ?? ''),
    enabled: Boolean(currentYear?.id),
  })
  const defaultTermId =
    yearQuery.data?.terms.find((term) => term.is_current)?.id ?? yearQuery.data?.terms[0]?.id ?? ''
  const termId = termChoice || defaultTermId
  const reportQuery = useQuery({
    queryKey: ['school', 'report', schoolSlug, studentId, termId],
    queryFn: () => fetchReportCard(studentId, termId),
    enabled: Boolean(token && studentId && termId),
  })

  const report = reportQuery.data
  const columns = report?.subjects[0]?.components ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Report card</CardTitle>
        <CardDescription>
          {currentYear ? `${currentYear.name}. The card reads this year's scheme and the scores already saved.` : 'Set a current academic year first.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Field label="Term" htmlFor="report-term">
          <Select
            id="report-term"
            value={termId}
            onValueChange={setTermChoice}
            placeholder="Choose a term"
            options={(yearQuery.data?.terms ?? []).map((term) => ({ value: term.id, label: term.name }))}
          />
        </Field>
        {reportQuery.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(reportQuery.error)}
          </p>
        ) : null}
        {report ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{report.placement ?? 'No placement'}</span>
              {report.is_locked ? <Badge variant="secondary">Issued</Badge> : <Badge variant="outline">Not issued</Badge>}
            </div>
            {report.scheme_ready ? null : (
              <p className="text-sm text-muted-foreground">Assessment weights for this year do not add up to 100.</p>
            )}
            {report.subjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">This class has no subjects yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    {columns.map((component) => (
                      <TableHead key={component.name}>{component.name}</TableHead>
                    ))}
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.subjects.map((subject) => (
                    <TableRow key={subject.name}>
                      <TableCell className="font-medium">{subject.name}</TableCell>
                      {subject.components.map((component) => (
                        <TableCell key={component.name}>
                          {component.points === null ? '—' : `${component.points}/${component.max_score}`}
                        </TableCell>
                      ))}
                      <TableCell>{subject.total === null ? '—' : subject.total}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </>
        ) : null}
      </CardContent>
    </Card>
  )
}
