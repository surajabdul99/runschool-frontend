import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  addStandardClasses,
  createClass,
  deleteClass,
  fetchAcademics,
  getErrorMessage,
  moveClass,
  updateClass,
  type AcademicClass,
  type AcademicSetup,
  type AcademicYear,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { SubjectsCard } from '@/features/marks/subjects-card'

import { formatRange } from './dates'
import { YearDialog } from './year-dialog'

const classSchema = z.object({
  name: z.string().trim().min(1, 'Enter a class name').max(40, 'Use 40 characters or fewer'),
})

type ClassValues = z.infer<typeof classSchema>

function useRefreshAcademics() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] })
}

export function AcademicsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const [params, setParams] = useSearchParams()
  const [creatingYear, setCreatingYear] = useState(false)
  const tab = params.get('tab') ?? 'years'
  const canManage = canOpenPage(user, 'academics')
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManage),
  })

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const setup = academicsQuery.data

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">Academics</h1>
        {tab === 'years' ? (
          <Button type="button" onClick={() => setCreatingYear(true)}>
            New academic year
          </Button>
        ) : null}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b">
        {[
          { id: 'years', label: 'Academic years' },
          { id: 'classes', label: 'Classes' },
          { id: 'subjects', label: 'Subjects' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              const updated = new URLSearchParams(params)
              if (item.id === 'years') updated.delete('tab')
              else updated.set('tab', item.id)
              setParams(updated)
            }}
            className={
              tab === item.id
                ? 'border-b-2 border-primary px-3 py-2 text-sm font-medium'
                : 'px-3 py-2 text-sm text-muted-foreground hover:text-foreground'
            }
          >
            {item.label}
          </button>
        ))}
      </div>
      {academicsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {academicsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Academics are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(academicsQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => academicsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {setup ? (
        <>
          {tab === 'classes' ? <ClassesSection setup={setup} /> : null}
          {tab === 'subjects' ? <SubjectsCard /> : null}
          {tab !== 'classes' && tab !== 'subjects' ? <YearsSection years={setup.years} /> : null}
          <YearDialog
            year={null}
            years={setup.years}
            open={creatingYear}
            onOpenChange={setCreatingYear}
            onCreated={(year) => navigate(schoolPath(`/academics/years/${year.id}`))}
          />
        </>
      ) : null}
    </div>
  )
}

function YearsSection({ years }: { years: AcademicYear[] }) {
  const navigate = useNavigate()
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Open a year to set its three terms.</p>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Name</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {years.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground">
                  No academic year yet.
                </TableCell>
              </TableRow>
            ) : (
              years.map((year) => (
                <TableRow
                  key={year.id}
                  className="cursor-pointer"
                  onClick={() => navigate(schoolPath(`/academics/years/${year.id}`))}
                >
                  <TableCell className="font-medium text-primary">{year.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatRange(year.starts_on, year.ends_on)}
                  </TableCell>
                  <TableCell>
                    {year.is_current ? <Badge variant="secondary">Current</Badge> : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}

function ClassesSection({ setup }: { setup: AcademicSetup }) {
  const refresh = useRefreshAcademics()
  const [creating, setCreating] = useState(false)
  const [addingStandard, setAddingStandard] = useState(false)
  const missing = missingClasses(setup)
  const standardMutation = useMutation({
    meta: { success: 'Standard classes added' },
    mutationFn: addStandardClasses,
    onSuccess: async () => {
      setAddingStandard(false)
      await refresh()
    },
  })

  const navigate = useNavigate()

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">The forms students will be placed in.</p>
        <div className="flex flex-wrap gap-2">
          {missing.length > 0 ? (
            <Button type="button" variant="outline" onClick={() => setAddingStandard(true)}>
              Add standard classes
            </Button>
          ) : null}
          <Button type="button" onClick={() => setCreating(true)}>
            New class
          </Button>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Name</TableHead>
              <TableHead>Sections</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {setup.classes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className="text-muted-foreground">
                  No classes yet. Add the standard classes, or create one.
                </TableCell>
              </TableRow>
            ) : (
              setup.classes.map((schoolClass, index) => (
                <TableRow
                  key={schoolClass.id}
                  className="cursor-pointer"
                  onClick={() => navigate(schoolPath(`/academics/classes/${schoolClass.id}`))}
                >
                  <TableCell className="font-medium text-primary">{schoolClass.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {schoolClass.sections.length > 0
                      ? schoolClass.sections.map((section) => section.label).join(', ')
                      : 'One group'}
                  </TableCell>
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <ClassActions
                      schoolClass={schoolClass}
                      isFirst={index === 0}
                      isLast={index === setup.classes.length - 1}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <ClassDialog open={creating} schoolClass={null} onOpenChange={setCreating} />
      <ConfirmDialog
        open={addingStandard}
        title="Add standard classes?"
        description={`This adds ${nameList(missing)}. Classes you already have stay as they are.`}
        confirmLabel="Add classes"
        pending={standardMutation.isPending}
        error={standardMutation.isError ? getErrorMessage(standardMutation.error) : undefined}
        onConfirm={() => standardMutation.mutate()}
        onOpenChange={setAddingStandard}
      />
    </section>
  )
}

function ClassDialog({
  schoolClass,
  open,
  onOpenChange,
}: {
  schoolClass: AcademicClass | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const refresh = useRefreshAcademics()
  const fieldId = schoolClass ? `class-${schoolClass.id}-name` : 'create-class-name'
  const form = useForm<ClassValues>({
    resolver: zodResolver(classSchema),
    defaultValues: { name: schoolClass?.name ?? '' },
  })
  const mutation = useMutation({
    meta: { success: schoolClass ? 'Class updated' : 'Class added' },
    mutationFn: (values: ClassValues) => {
      const name = values.name.trim()
      if (schoolClass) return updateClass(schoolClass.id, name)
      return createClass(name)
    },
    onSuccess: async () => {
      form.reset({ name: '' })
      onOpenChange(false)
      await refresh()
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ name: schoolClass?.name ?? '' })
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, schoolClass, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={schoolClass ? 'Edit class' : 'New class'}
      description="Use the name teachers and families already use."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={schoolClass ? 'Save class' : 'Create class'}
      formId={schoolClass ? `edit-class-${schoolClass.id}` : 'create-class-form'}
      size="sm"
    >
      <form
        id={schoolClass ? `edit-class-${schoolClass.id}` : 'create-class-form'}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Name" htmlFor={fieldId} error={form.formState.errors.name?.message}>
          <Input id={fieldId} autoComplete="off" {...form.register('name')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function ClassActions({
  schoolClass,
  isFirst,
  isLast,
}: {
  schoolClass: AcademicClass
  isFirst: boolean
  isLast: boolean
}) {
  const refresh = useRefreshAcademics()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const moveMutation = useMutation({
    meta: { success: 'Class moved' },
    mutationFn: (direction: 'up' | 'down') => moveClass(schoolClass.id, direction),
    onSuccess: refresh,
  })
  const deleteMutation = useMutation({
    meta: { success: 'Class deleted' },
    mutationFn: () => deleteClass(schoolClass.id),
    onSuccess: async () => {
      setDeleting(false)
      await refresh()
    },
  })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${schoolClass.name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>
          <DropdownMenuItem disabled={isFirst} onSelect={() => moveMutation.mutate('up')}>
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isLast} onSelect={() => moveMutation.mutate('down')}>
            Move down
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ClassDialog schoolClass={schoolClass} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={deleting}
        title={`Delete ${schoolClass.name}?`}
        description="This removes the class and its sections."
        confirmLabel="Delete"
        destructive
        pending={deleteMutation.isPending}
        error={deleteMutation.isError ? getErrorMessage(deleteMutation.error) : undefined}
        onConfirm={() => deleteMutation.mutate()}
        onOpenChange={setDeleting}
      />
    </>
  )
}


function missingClasses(setup: AcademicSetup) {
  const have = new Set(setup.classes.map((item) => item.name.toLowerCase()))
  return setup.suggested_classes.filter((name) => !have.has(name.toLowerCase()))
}

function nameList(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`
}
