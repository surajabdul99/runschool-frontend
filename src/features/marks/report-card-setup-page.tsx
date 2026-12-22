import { useEffect, useState } from 'react'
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

type ItemKind = 'column' | 'section'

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
  const [renameTarget, setRenameTarget] = useState<{ kind: ItemKind; name: string } | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [removeTarget, setRemoveTarget] = useState<{ kind: ItemKind; name: string } | null>(null)
  const [saved, setSaved] = useState(false)
  const [nameError, setNameError] = useState('')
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
    meta: { success: 'Report card saved' },
    mutationFn: saveReportCardTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'report-template'] })
      setHeaderOpen(false)
      setColumnOpen(false)
      setSectionOpen(false)
      setColumnName('')
      setSectionName('')
      setRenameTarget(null)
      setRenameValue('')
      setRemoveTarget(null)
      setSaved(true)
    },
  })

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 2000)
    return () => window.clearTimeout(timer)
  }, [saved])

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const template = templateQuery.data
  const subjects = previewSubjects(schemeQuery.data?.components ?? [])
  const student = { ...sampleStudent, year_name: year?.name ?? sampleStudent.year_name }

  function save(next: ReportCardTemplate) {
    setSaved(false)
    saveMutation.mutate(next)
  }

  function itemsFor(kind: ItemKind, current: ReportCardTemplate) {
    return kind === 'column' ? current.additional_columns : current.additional_sections
  }

  function withItems(kind: ItemKind, current: ReportCardTemplate, items: string[]) {
    return kind === 'column'
      ? { ...current, additional_columns: items }
      : { ...current, additional_sections: items }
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
        <div className="flex flex-wrap items-center gap-2">
          {saveMutation.isPending ? (
            <p className="text-sm text-muted-foreground">Saving…</p>
          ) : saved ? (
            <p className="text-sm text-muted-foreground">Saved</p>
          ) : null}
          <Button type="button" variant="outline" onClick={() => setBlankOpen(true)}>
            Download blank reports
          </Button>
        </div>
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
          <ReportCardPreview
            template={template}
            sample
            student={student}
            subjects={subjects}
            onEditHeader={() => setHeaderOpen(true)}
            scoreAction={
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {template.additional_columns.length} of 4 columns
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={template.additional_columns.length >= 4 || saveMutation.isPending}
                  onClick={() => setColumnOpen(true)}
                >
                  Add column
                </Button>
              </div>
            }
            sectionAction={
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {template.additional_sections.length} of 8 sections
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={template.additional_sections.length >= 8 || saveMutation.isPending}
                  onClick={() => setSectionOpen(true)}
                >
                  Add section
                </Button>
              </div>
            }
            columnActions={{
              onRename: (name) => {
                setRenameTarget({ kind: 'column', name })
                setRenameValue(name)
              },
              onMove: (name, direction) =>
                save(withItems('column', template, moveItem(template.additional_columns, name, direction))),
              onRemove: (name) => setRemoveTarget({ kind: 'column', name }),
            }}
            sectionItemActions={{
              onRename: (name) => {
                setRenameTarget({ kind: 'section', name })
                setRenameValue(name)
              },
              onMove: (name, direction) =>
                save(
                  withItems('section', template, moveItem(template.additional_sections, name, direction)),
                ),
              onRemove: (name) => setRemoveTarget({ kind: 'section', name }),
            }}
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
            onOpenChange={(open) => {
              setColumnOpen(open)
              if (!open) setNameError('')
            }}
            onChange={setColumnName}
            localError={nameError}
            onSave={() => {
              const name = columnName.trim()
              if (!name) {
                setNameError('Enter a column name.')
                return
              }
              if (hasName(template.additional_columns, name)) {
                setNameError('Each column name can be used once.')
                return
              }
              setNameError('')
              save({ ...template, additional_columns: [...template.additional_columns, name] })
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
            onOpenChange={(open) => {
              setSectionOpen(open)
              if (!open) setNameError('')
            }}
            onChange={setSectionName}
            localError={nameError}
            onSave={() => {
              const name = sectionName.trim()
              if (!name) {
                setNameError('Enter a section name.')
                return
              }
              if (hasName(template.additional_sections, name)) {
                setNameError('Each section name can be used once.')
                return
              }
              setNameError('')
              save({
                ...template,
                additional_sections: [...template.additional_sections, name],
              })
            }}
          />
          <NameDialog
            open={Boolean(renameTarget)}
            title={renameTarget?.kind === 'section' ? 'Rename section' : 'Rename column'}
            description="The new name prints on every student report card."
            label={renameTarget?.kind === 'section' ? 'Section name' : 'Column name'}
            actionLabel="Save name"
            value={renameValue}
            pending={saveMutation.isPending}
            error={saveMutation.error}
            onOpenChange={(open) => {
              if (!open) {
                setRenameTarget(null)
                setRenameValue('')
                setNameError('')
              }
            }}
            onChange={setRenameValue}
            localError={nameError}
            onSave={() => {
              if (!renameTarget) return
              const name = renameValue.trim()
              if (!name) {
                setNameError(renameTarget.kind === 'section' ? 'Enter a section name.' : 'Enter a column name.')
                return
              }
              const current = itemsFor(renameTarget.kind, template)
              if (hasName(current, name, renameTarget.name)) {
                setNameError(
                  renameTarget.kind === 'section'
                    ? 'Each section name can be used once.'
                    : 'Each column name can be used once.',
                )
                return
              }
              setNameError('')
              save(
                withItems(
                  renameTarget.kind,
                  template,
                  current.map((item) => (item === renameTarget.name ? name : item)),
                ),
              )
            }}
          />
          <AppDialog
            open={Boolean(removeTarget)}
            onOpenChange={(open) => {
              if (!open) setRemoveTarget(null)
            }}
            title={removeTarget?.kind === 'section' ? 'Remove section' : 'Remove column'}
            description={
              removeTarget
                ? `${removeTarget.name} will no longer print on student report cards.`
                : undefined
            }
            actionLabel="Remove"
            destructive
            pending={saveMutation.isPending}
            error={saveMutation.error ? getErrorMessage(saveMutation.error) : undefined}
            onAction={() => {
              if (!removeTarget) return
              save(
                withItems(
                  removeTarget.kind,
                  template,
                  itemsFor(removeTarget.kind, template).filter((item) => item !== removeTarget.name),
                ),
              )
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

function hasName(items: string[], name: string, ignore?: string) {
  const key = name.toLowerCase()
  return items.some((item) => item !== ignore && item.toLowerCase() === key)
}

function moveItem(items: string[], name: string, direction: -1 | 1) {
  const index = items.indexOf(name)
  const target = index + direction
  if (index < 0 || target < 0 || target >= items.length) return items
  const next = [...items]
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  return next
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
            <div className="mt-3 flex items-center gap-3">
              <img src={draft.logo} alt="" className="size-16 rounded-lg border object-contain" />
              <Button
                type="button"
                variant="ghost"
                onClick={() => setDraft({ ...draft, logo: '' })}
              >
                Remove logo
              </Button>
            </div>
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
  actionLabel = 'Add',
  localError,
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
  actionLabel?: string
  localError?: string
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
      actionLabel={actionLabel}
      pending={pending}
      error={localError || (error ? getErrorMessage(error) : undefined)}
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
