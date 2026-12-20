import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Navigate } from 'react-router'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  fetchReportCardTemplate,
  fetchScheme,
  getErrorMessage,
  saveReportCardTemplate,
  type ReportCardTemplate,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { BlankReportDialog } from './blank-report-dialog'
import { ReportCardPreview, type ReportCardPreviewSubject } from './report-card-preview'

const sampleSubjects: ReportCardPreviewSubject[] = [
  {
    name: 'English',
    total: 74,
    components: [
      { name: 'Class exercise', max_score: 40, points: 32 },
      { name: 'Exam', max_score: 100, points: 70 },
    ],
  },
  {
    name: 'Mathematics',
    total: 81,
    components: [
      { name: 'Class exercise', max_score: 40, points: 36 },
      { name: 'Exam', max_score: 100, points: 78 },
    ],
  },
]

const sampleStudent = {
  first_name: 'Ama',
  last_name: 'Mensah',
  admission_number: 'ACP-000',
  guardian_name: 'Efua Mensah',
  placement: 'Basic 1',
  year_name: '2026/2027',
  term_name: 'Term 1',
}

export function ReportCardSetupPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'report_card')
  const queryClient = useQueryClient()
  const [headerOpen, setHeaderOpen] = useState(false)
  const [columnOpen, setColumnOpen] = useState(false)
  const [sectionOpen, setSectionOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [blankOpen, setBlankOpen] = useState(false)
  const [columnName, setColumnName] = useState('')
  const [sectionName, setSectionName] = useState('')
  const templateQuery = useQuery({
    queryKey: ['school', 'report-template', schoolSlug],
    queryFn: fetchReportCardTemplate,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const { year } = useViewingYear()
  const schemeQuery = useQuery({
    queryKey: ['school', 'scheme', schoolSlug, year?.id],
    queryFn: () => fetchScheme(year?.id ?? ''),
    enabled: Boolean(token && year?.id && canManage),
  })
  const saveMutation = useMutation({
    mutationFn: saveReportCardTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'report-template'] })
      setHeaderOpen(false)
      setColumnOpen(false)
      setSectionOpen(false)
      setColumnName('')
      setSectionName('')
    },
  })

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const template = templateQuery.data
  const subjects = previewSubjects(schemeQuery.data?.components ?? [])
  const student = { ...sampleStudent, year_name: year?.name ?? sampleStudent.year_name }

  function save(next: ReportCardTemplate) {
    saveMutation.mutate(next)
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Setup your report card</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This template is used for every student report card. Blank columns and sections stay empty so they can be filled after print.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setBlankOpen(true)}>
          Download blank reports
        </Button>
      </div>
      {templateQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(templateQuery.error)}
        </p>
      ) : null}
      {saveMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(saveMutation.error)}
        </p>
      ) : null}
      {templateQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {template ? (
        <>
          {template.additional_columns.length > 0 || template.additional_sections.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {template.additional_columns.map((column) => (
                <button
                  key={`column-${column}`}
                  type="button"
                  className="rounded-full border px-3 py-1 text-sm hover:bg-muted"
                  onClick={() =>
                    save({
                      ...template,
                      additional_columns: template.additional_columns.filter((item) => item !== column),
                    })
                  }
                >
                  {column} · Remove
                </button>
              ))}
              {template.additional_sections.map((section) => (
                <button
                  key={`section-${section}`}
                  type="button"
                  className="rounded-full border px-3 py-1 text-sm hover:bg-muted"
                  onClick={() =>
                    save({
                      ...template,
                      additional_sections: template.additional_sections.filter((item) => item !== section),
                    })
                  }
                >
                  {section} · Remove
                </button>
              ))}
            </div>
          ) : null}
          <ReportCardPreview
            template={template}
            sample
            student={student}
            subjects={subjects}
            onEditHeader={() => setHeaderOpen(true)}
            scoreAction={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={template.additional_columns.length >= 4}
                onClick={() => setColumnOpen(true)}
              >
                Add Column
              </Button>
            }
            sectionAction={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={template.additional_sections.length >= 8}
                onClick={() => setSectionOpen(true)}
              >
                Add New Section
              </Button>
            }
          />
          <div className="flex justify-end">
            <Button type="button" onClick={() => setPreviewOpen(true)}>
              Preview
            </Button>
          </div>
          <BlankReportDialog
            key={blankOpen ? 'open' : 'closed'}
            open={blankOpen}
            onOpenChange={setBlankOpen}
          />
          <HeaderDialog
            open={headerOpen}
            template={template}
            pending={saveMutation.isPending}
            error={saveMutation.error}
            onOpenChange={setHeaderOpen}
            onSave={save}
          />
          <NameDialog
            open={columnOpen}
            title="Add column"
            description="This blank column is printed on the score table for writing after print."
            label="Column name"
            value={columnName}
            pending={saveMutation.isPending}
            error={saveMutation.error}
            onOpenChange={setColumnOpen}
            onChange={setColumnName}
            onSave={() => {
              if (!columnName.trim()) return
              save({ ...template, additional_columns: [...template.additional_columns, columnName.trim()] })
            }}
          />
          <NameDialog
            open={sectionOpen}
            title="Add section"
            description="This blank section is printed under the scores for comments or remarks."
            label="Section name"
            value={sectionName}
            pending={saveMutation.isPending}
            error={saveMutation.error}
            onOpenChange={setSectionOpen}
            onChange={setSectionName}
            onSave={() => {
              if (!sectionName.trim()) return
              save({
                ...template,
                additional_sections: [...template.additional_sections, sectionName.trim()],
              })
            }}
          />
          <AppDialog
            open={previewOpen}
            onOpenChange={setPreviewOpen}
            title="Report card preview"
            description="This is how a printed student report card will look."
            cancelLabel="Close"
            size="lg"
          >
            <ReportCardPreview template={template} sample student={student} subjects={subjects} />
          </AppDialog>
        </>
      ) : null}
    </div>
  )
}

function previewSubjects(
  components: { name: string; max_score: number }[],
): ReportCardPreviewSubject[] {
  if (components.length === 0) return sampleSubjects
  return ['English', 'Mathematics'].map((name, index) => ({
    name,
    total: 70 + index * 6,
    components: components.map((component, componentIndex) => ({
      name: component.name,
      max_score: component.max_score,
      points: Math.max(component.max_score - 8 - componentIndex, 0),
    })),
  }))
}

function HeaderDialog({
  open,
  template,
  pending,
  error,
  onOpenChange,
  onSave,
}: {
  open: boolean
  template: ReportCardTemplate
  pending: boolean
  error: unknown
  onOpenChange: (open: boolean) => void
  onSave: (template: ReportCardTemplate) => void
}) {
  const [draft, setDraft] = useState(template)
  const [logoError, setLogoError] = useState('')

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(template)
          setLogoError('')
        }
        onOpenChange(next)
      }}
      title="School header"
      description="These details print at the top of every report card."
      actionLabel="Save header"
      pending={pending}
      error={error ? getErrorMessage(error) : logoError || undefined}
      formId="report-header-form"
      size="lg"
    >
      <form
        id="report-header-form"
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          onSave(draft)
        }}
      >
        <Field label="School name" htmlFor="report-school-name">
          <Input
            id="report-school-name"
            value={draft.school_name}
            onChange={(event) => setDraft({ ...draft, school_name: event.target.value })}
          />
        </Field>
        <Field label="Email" htmlFor="report-email">
          <Input
            id="report-email"
            value={draft.email}
            onChange={(event) => setDraft({ ...draft, email: event.target.value })}
          />
        </Field>
        <Field label="Location" htmlFor="report-location">
          <Input
            id="report-location"
            value={draft.location}
            onChange={(event) => setDraft({ ...draft, location: event.target.value })}
          />
        </Field>
        <Field label="Phone" htmlFor="report-phone">
          <Input
            id="report-phone"
            value={draft.phone_number}
            onChange={(event) => setDraft({ ...draft, phone_number: event.target.value })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address" htmlFor="report-address">
            <Input
              id="report-address"
              value={draft.address}
              onChange={(event) => setDraft({ ...draft, address: event.target.value })}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Logo" htmlFor="report-logo" error={logoError}>
            <Input
              id="report-logo"
              type="file"
              accept="image/png,image/jpeg"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                if (file.size > 200_000) {
                  setLogoError('Use a logo smaller than 200 KB.')
                  return
                }
                const reader = new FileReader()
                reader.onload = () => {
                  setLogoError('')
                  setDraft((current) => ({ ...current, logo: String(reader.result ?? '') }))
                }
                reader.readAsDataURL(file)
              }}
            />
          </Field>
          {draft.logo ? (
            <Button
              type="button"
              variant="ghost"
              className="mt-2"
              onClick={() => setDraft({ ...draft, logo: '' })}
            >
              Remove logo
            </Button>
          ) : null}
        </div>
      </form>
    </AppDialog>
  )
}

function NameDialog({
  open,
  title,
  description,
  label,
  value,
  pending,
  error,
  onOpenChange,
  onChange,
  onSave,
}: {
  open: boolean
  title: string
  description: string
  label: string
  value: string
  pending: boolean
  error: unknown
  onOpenChange: (open: boolean) => void
  onChange: (value: string) => void
  onSave: () => void
}) {
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      actionLabel="Add"
      pending={pending}
      error={error ? getErrorMessage(error) : undefined}
      formId="report-name-form"
    >
      <form
        id="report-name-form"
        onSubmit={(event) => {
          event.preventDefault()
          onSave()
        }}
      >
        <Field label={label} htmlFor="report-name">
          <Input id="report-name" value={value} onChange={(event) => onChange(event.target.value)} />
        </Field>
      </form>
    </AppDialog>
  )
}
