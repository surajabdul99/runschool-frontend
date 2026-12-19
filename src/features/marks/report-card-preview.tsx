import type { ReactNode } from 'react'

import type { ReportCardTemplate } from '@/lib/api'

export interface ReportCardPreviewSubject {
  name: string
  total: number | null
  components: { name: string; max_score: number; points: number | null }[]
}

export interface ReportCardPreviewStudent {
  first_name: string
  last_name: string
  admission_number: string
  guardian_name: string | null
  placement: string | null
  year_name: string
  term_name: string
}

export function ReportCardPreview({
  template,
  student,
  subjects,
  sample = false,
  onEditHeader,
  scoreAction,
  sectionAction,
}: {
  template: ReportCardTemplate
  student: ReportCardPreviewStudent
  subjects: ReportCardPreviewSubject[]
  sample?: boolean
  onEditHeader?: () => void
  scoreAction?: ReactNode
  sectionAction?: ReactNode
}) {
  const columns = subjects[0]?.components ?? []
  const address = [template.location, template.address].filter(Boolean).join(', ')
  const editing = Boolean(onEditHeader)

  return (
    <article className="relative overflow-hidden rounded-xl border bg-white p-5 text-foreground print:rounded-none print:border-0 print:p-0">
      {sample ? (
        <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-5xl font-semibold tracking-tight text-foreground/10 -rotate-[35deg]">
          Sample data
        </p>
      ) : null}
      {editing ? (
        <SectionBar title="Header">
          <button type="button" className="text-sm font-medium text-primary" onClick={onEditHeader}>
            Edit Header
          </button>
        </SectionBar>
      ) : null}
      <header className="flex flex-col items-center gap-4 border-b pb-4 sm:flex-row">
        {template.logo ? (
          <img src={template.logo} alt="" className="size-24 shrink-0 object-contain" />
        ) : editing ? (
          <button
            type="button"
            className="flex size-24 shrink-0 items-center justify-center rounded-lg border border-dashed bg-muted text-sm text-muted-foreground"
            onClick={onEditHeader}
          >
            Add logo
          </button>
        ) : (
          <div className="flex size-24 shrink-0 items-center justify-center rounded-lg border bg-muted text-xl font-semibold">
            {template.school_name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1 text-center">
          <h2 className="text-lg font-[560] tracking-tight">{template.school_name}</h2>
          <p className="mt-2 rounded-sm bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            Terminal Report Card - {student.term_name}
          </p>
          {address ? <p className="mt-2 text-sm font-medium">Address: {address}</p> : null}
          <p className="mt-1 flex flex-wrap justify-center gap-3 text-sm font-medium">
            {template.email ? <span>{template.email}</span> : null}
            {template.phone_number ? <span>{template.phone_number}</span> : null}
          </p>
          {editing && !address && !template.email && !template.phone_number ? (
            <button type="button" className="mt-2 text-sm font-medium text-primary" onClick={onEditHeader}>
              Add Details
            </button>
          ) : null}
        </div>
      </header>
      {editing ? <SectionBar title="Student" /> : null}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-b py-4 text-sm">
        <Info label="Student Name" value={`${student.first_name} ${student.last_name}`} />
        <Info label="Term" value={student.term_name} />
        <Info label="Guardian Name" value={student.guardian_name ?? '—'} />
        <Info label="Class" value={student.placement ?? '—'} />
        <Info label="Student ID" value={student.admission_number} />
        <Info label="Academic Year" value={student.year_name} />
      </dl>
      {scoreAction ? <SectionBar title="Score Sheet">{scoreAction}</SectionBar> : null}
      <div className="overflow-x-auto py-4">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="border px-2 py-2 text-left font-medium uppercase">Subjects</th>
              {columns.map((component) => (
                <th key={component.name} className="border px-2 py-2 text-center font-medium">
                  <span className="block">{component.name}</span>
                  <span className="block text-xs font-medium">(OUT of {component.max_score})</span>
                </th>
              ))}
              <th className="border px-2 py-2 text-center font-medium">%</th>
              {template.additional_columns.map((column) => (
                <th key={column} className="border px-2 py-2 text-center font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject) => (
              <tr key={subject.name}>
                <td className="border px-2 py-2 font-medium">{subject.name}</td>
                {subject.components.map((component) => (
                  <td key={component.name} className="border px-2 py-2 text-center">
                    {component.points === null ? '' : component.points}
                  </td>
                ))}
                <td className="border px-2 py-2 text-center">
                  {subject.total === null ? '' : subject.total}
                </td>
                {template.additional_columns.map((column) => (
                  <td key={column} className="h-9 border px-2 py-2" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sectionAction || template.additional_sections.length > 0 ? (
        <>
          {sectionAction ? <SectionBar title="Additional Section">{sectionAction}</SectionBar> : null}
          {template.additional_sections.length > 0 ? (
            <div className="grid gap-3 border-t pt-4 sm:grid-cols-2">
              {template.additional_sections.map((section) => (
                <div key={section} className="min-h-12 rounded-lg bg-muted px-3 py-2">
                  <p className="text-sm font-medium">{section}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Blank sections print under the scores for comments written after print.
            </p>
          )}
        </>
      ) : null}
    </article>
  )
}

function SectionBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 pt-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  )
}
