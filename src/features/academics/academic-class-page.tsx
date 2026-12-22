import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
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
  createSection,
  deleteSection,
  fetchClass,
  fetchStudents,
  getErrorMessage,
  moveSection,
  updateSection,
  type AcademicSection,
} from '@/lib/api'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

const sectionSchema = z.object({
  name: z.string().trim().min(1, 'Enter a section name').max(20, 'Use 20 characters or fewer'),
})

type SectionValues = z.infer<typeof sectionSchema>

export function AcademicClassPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const { classId = '' } = useParams()
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'academics')
  const { yearId } = useViewingYear()
  const classQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug, 'class', classId],
    queryFn: () => fetchClass(classId),
    enabled: Boolean(token && schoolSlug && classId && canManage),
  })
  const pupilsQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'class', classId, yearId],
    queryFn: () => fetchStudents(1, '', classId, false, 50, yearId),
    enabled: Boolean(token && schoolSlug && classId && canManage && canOpenPage(user, 'students')),
  })

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const schoolClass = classQuery.data

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to={schoolPath('/academics')} className="text-sm text-muted-foreground hover:underline">
        Academics
      </Link>
      {classQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {classQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Class is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(classQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => classQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {schoolClass ? (
        <>
          <div className="rounded-md bg-muted px-4 py-3">
            <h1 className="text-lg font-[560] tracking-tight">{schoolClass.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {schoolClass.sections.length === 0
                ? 'This class is one group.'
                : schoolClass.sections.map((section) => section.label).join(', ')}
            </p>
          </div>
          <SectionsCard classId={schoolClass.id} className={schoolClass.name} sections={schoolClass.sections} />
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium">Students</h2>
            {pupilsQuery.isPending ? <div className="h-24 animate-pulse rounded-xl bg-muted" /> : null}
            {pupilsQuery.data ? (
              <div className="overflow-hidden rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/60 hover:bg-muted/60">
                      <TableHead>ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Class</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pupilsQuery.data.items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-muted-foreground">
                          No student is placed in this class.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pupilsQuery.data.items.map((student) => (
                        <TableRow
                          key={student.id}
                          className="cursor-pointer"
                          onClick={() => navigate(schoolPath(`/students/${student.id}`))}
                        >
                          <TableCell>{student.admission_number}</TableCell>
                          <TableCell className="font-medium text-primary">
                            {student.first_name} {student.last_name}
                          </TableCell>
                          <TableCell>{student.placement ?? schoolClass.name}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  )
}

function SectionsCard({
  classId,
  className,
  sections,
}: {
  classId: string
  className: string
  sections: AcademicSection[]
}) {
  const [creating, setCreating] = useState(false)

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">Sections</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Split {className} when students sit in more than one group. A reads as {className}A.
          </p>
        </div>
        <Button type="button" onClick={() => setCreating(true)}>
          New section
        </Button>
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Name</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-muted-foreground">
                  This class is one group.
                </TableCell>
              </TableRow>
            ) : (
              sections.map((section, index) => (
                <TableRow key={section.id}>
                  <TableCell>
                    <p className="font-medium">{section.label}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{section.name}</p>
                  </TableCell>
                  <TableCell>
                    <SectionActions
                      classId={classId}
                      sections={sections}
                      section={section}
                      isFirst={index === 0}
                      isLast={index === sections.length - 1}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <SectionDialog
        classId={classId}
        sections={sections}
        section={null}
        open={creating}
        onOpenChange={setCreating}
      />
    </section>
  )
}

function SectionActions({
  classId,
  sections,
  section,
  isFirst,
  isLast,
}: {
  classId: string
  sections: AcademicSection[]
  section: AcademicSection
  isFirst: boolean
  isLast: boolean
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] })
  const moveMutation = useMutation({
    meta: { success: 'Section moved' },
    mutationFn: (direction: 'up' | 'down') => moveSection(classId, section.id, direction),
    onSuccess: refresh,
  })
  const deleteMutation = useMutation({
    meta: { success: 'Section deleted' },
    mutationFn: () => deleteSection(classId, section.id),
    onSuccess: async () => {
      setDeleting(false)
      await refresh()
    },
  })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${section.label}`}>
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
      <SectionDialog
        classId={classId}
        sections={sections}
        section={section}
        open={editing}
        onOpenChange={setEditing}
      />
      <ConfirmDialog
        open={deleting}
        title={`Delete ${section.label}?`}
        description="This removes the section."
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

function SectionDialog({
  classId,
  sections,
  section,
  open,
  onOpenChange,
}: {
  classId: string
  sections: AcademicSection[]
  section: AcademicSection | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const fieldId = section ? `section-${section.id}-name` : 'create-section-name'
  const form = useForm<SectionValues>({
    resolver: zodResolver(sectionSchema),
    defaultValues: { name: section?.name ?? '' },
  })
  const mutation = useMutation({
    meta: { success: section ? 'Section updated' : 'Section added' },
    mutationFn: (values: SectionValues) => {
      const name = values.name.trim()
      if (section) return updateSection(classId, section.id, name)
      return createSection(classId, name)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'academics'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ name: section?.name ?? '' })
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, section, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={section ? 'Edit section' : 'New section'}
      description="Use a short name such as A or B."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={section ? 'Save section' : 'Create section'}
      formId={section ? `edit-section-${section.id}` : 'create-section-form'}
      size="sm"
    >
      <form
        id={section ? `edit-section-${section.id}` : 'create-section-form'}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          const folded = values.name.trim().toLowerCase()
          const duplicate = sections.find(
            (item) => item.id !== section?.id && item.name.toLowerCase() === folded,
          )
          if (duplicate) {
            form.setError('name', { message: 'A section with this name already exists.' })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Name" htmlFor={fieldId} error={form.formState.errors.name?.message}>
          <Input id={fieldId} autoComplete="off" {...form.register('name')} />
        </Field>
      </form>
    </AppDialog>
  )
}
