import type { ReportCard } from '@/lib/api'

import type { ReportCardPreviewStudent, ReportCardPreviewSubject } from './report-card-preview'

export function previewFromReport(report: ReportCard): {
  student: ReportCardPreviewStudent
  subjects: ReportCardPreviewSubject[]
} {
  return {
    student: {
      first_name: report.first_name,
      last_name: report.last_name,
      admission_number: report.admission_number,
      guardian_name: report.guardian_name,
      placement: report.placement,
      year_name: report.year_name,
      term_name: report.term_name,
    },
    subjects: report.subjects.map((subject) => ({
      name: subject.name,
      total: subject.total,
      components: subject.components.map((component) => ({
        name: component.name,
        max_score: component.max_score,
        points: component.points,
      })),
    })),
  }
}
