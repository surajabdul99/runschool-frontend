import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  downloadStudentReportPdf,
  fetchAcademicYear,
  fetchAcademics,
  fetchReportCard,
  fetchReportCardTemplate,
  getDownloadErrorMessage,
  getErrorMessage,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { ReportCardPreview } from './report-card-preview'
import { previewFromReport } from './report-card-preview-data'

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
  const templateQuery = useQuery({
    queryKey: ['school', 'report-template', schoolSlug],
    queryFn: fetchReportCardTemplate,
    enabled: Boolean(token && schoolSlug),
  })
  const downloadMutation = useMutation({
    mutationFn: () => downloadStudentReportPdf(studentId, termId),
  })

  const report = reportQuery.data
  const template = templateQuery.data
  const preview = report ? previewFromReport(report) : null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-sm font-medium">Report card</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {currentYear
              ? `${currentYear.name}. This card uses the school report card template.`
              : 'Set a current academic year first.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" asChild>
            <Link to={schoolPath('/marks/report-card')}>Report card setup</Link>
          </Button>
          {report && template ? (
            <Button
              type="button"
              variant="outline"
              disabled={downloadMutation.isPending || !termId}
              onClick={() => downloadMutation.mutate()}
            >
              {downloadMutation.isPending ? 'Downloading…' : 'Download PDF'}
            </Button>
          ) : null}
        </div>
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
      {reportQuery.isError || templateQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(reportQuery.error ?? templateQuery.error)}
        </p>
      ) : null}
      {downloadMutation.isError ? <DownloadError error={downloadMutation.error} /> : null}
      {report ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground print:hidden">
          <span>{report.placement ?? 'No placement'}</span>
          {report.is_locked ? <Badge variant="secondary">Issued</Badge> : <Badge variant="outline">Not issued</Badge>}
        </div>
      ) : null}
      {report && !report.scheme_ready ? (
        <p className="text-sm text-muted-foreground print:hidden">
          Assessment weights for this year do not add up to 100.
        </p>
      ) : null}
      {report && report.subjects.length === 0 ? (
        <p className="text-sm text-muted-foreground">This class has no subjects yet.</p>
      ) : null}
      {preview && template && report && report.subjects.length > 0 ? (
        <ReportCardPreview template={template} student={preview.student} subjects={preview.subjects} />
      ) : null}
    </div>
  )
}

function DownloadError({ error }: { error: unknown }) {
  const [message, setMessage] = useState('Something went wrong. Try again.')
  useEffect(() => {
    void getDownloadErrorMessage(error).then(setMessage)
  }, [error])
  return (
    <p className="text-sm text-destructive" role="alert">
      {message}
    </p>
  )
}
