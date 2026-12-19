import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { ClassChip } from '@/components/class-chip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  fetchAcademicYear,
  fetchAcademics,
  fetchCurrentSchool,
  fetchReportCard,
  getErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function ReportCardSection({
  studentId,
  initialTermId = '',
}: {
  studentId: string
  initialTermId?: string
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const [termChoice, setTermChoice] = useState(initialTermId)
  const schoolQuery = useQuery({
    queryKey: ['school', 'current', schoolSlug],
    queryFn: fetchCurrentSchool,
    enabled: Boolean(token && schoolSlug),
  })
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">Report card</h2>
          <p className="mt-1 text-sm text-muted-foreground print:hidden">
            {currentYear ? `${currentYear.name}. The card reads this year's scheme and the scores already saved.` : 'Set a current academic year first.'}
          </p>
          {report ? (
            <p className="mt-1 hidden text-sm text-muted-foreground print:block">
              {schoolQuery.data?.name ?? 'School'} · {report.full_name} · {report.admission_number} · {report.year_name} · {report.term_name}
            </p>
          ) : null}
        </div>
        {report ? (
          <Button type="button" variant="outline" className="print:hidden" onClick={() => window.print()}>
            Print
          </Button>
        ) : null}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 print:hidden">
        {(yearQuery.data?.terms ?? []).map((term) => (
          <ClassChip
            key={term.id}
            label={term.name}
            active={termId === term.id}
            onClick={() => setTermChoice(term.id)}
          />
        ))}
      </div>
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
              <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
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
              </div>
            )}
          </>
        ) : null}
    </div>
  )
}
