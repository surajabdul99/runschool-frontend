import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  createSubject,
  fetchAcademics,
  fetchSubjects,
  getErrorMessage,
  setClassSubjects,
  updateSubject,
  type SchoolSubject,
} from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function SubjectsCard() {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const [editing, setEditing] = useState<SchoolSubject | null>(null)
  const [creating, setCreating] = useState(false)
  const subjectsQuery = useQuery({
    queryKey: ['school', 'subjects', schoolSlug],
    queryFn: fetchSubjects,
    enabled: Boolean(token && schoolSlug),
  })
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug),
  })
  const classes = academicsQuery.data?.classes ?? []
  const subjects = subjectsQuery.data ?? []

  return (
    <Card>
      <CardHeader>
        <CardTitle>Subjects</CardTitle>
        <CardDescription>Offered to a class. A class only scores the subjects it offers.</CardDescription>
        <CardAction>
          <Button type="button" onClick={() => setCreating(true)}>
            New subject
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {subjectsQuery.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(subjectsQuery.error)}
          </p>
        ) : null}
        {subjects.length === 0 && !subjectsQuery.isPending ? (
          <p className="text-sm text-muted-foreground">No subjects yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead>Classes</TableHead>
                <TableHead className="w-px" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {subjects.map((subject) => (
                <TableRow key={subject.id}>
                  <TableCell className="font-medium">{subject.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {classes
                      .filter((item) => subject.class_ids.includes(item.id))
                      .map((item) => item.name)
                      .join(', ') || 'None'}
                  </TableCell>
                  <TableCell>
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditing(subject)}>
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
      <SubjectDialog
        subject={creating ? null : editing}
        classes={classes}
        subjects={subjects}
        open={creating || editing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreating(false)
            setEditing(null)
          }
        }}
      />
    </Card>
  )
}

function SubjectDialog({
  subject,
  classes,
  subjects,
  open,
  onOpenChange,
}: {
  subject: SchoolSubject | null
  classes: { id: string; name: string }[]
  subjects: SchoolSubject[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<{ name: string }>({ defaultValues: { name: subject?.name ?? '' } })
  const [classIds, setClassIds] = useState<string[]>(subject?.class_ids ?? [])
  const mutation = useMutation({
    mutationFn: async (name: string) => {
      const saved = subject ? await updateSubject(subject.id, name) : await createSubject(name)
      await Promise.all(
        classes.map(async (schoolClass) => {
          const current = subjects
            .filter((item) => item.id !== saved.id && item.class_ids.includes(schoolClass.id))
            .map((item) => item.id)
          const next = classIds.includes(schoolClass.id) ? [...current, saved.id] : current
          const before = subjects.filter((item) => item.class_ids.includes(schoolClass.id)).map((item) => item.id)
          const same = before.length === next.length && before.every((id) => next.includes(id))
          if (!same) await setClassSubjects(schoolClass.id, next)
        }),
      )
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'subjects'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ name: subject?.name ?? '' })
      setClassIds(subject?.class_ids ?? [])
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, subject, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={subject ? 'Edit subject' : 'New subject'}
      description="Choose the classes that offer this subject."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save subject"
      formId="subject-form"
    >
      <form
        id="subject-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          const name = values.name.trim()
          if (!name) {
            form.setError('name', { message: 'Enter a subject name' })
            return
          }
          mutation.mutate(name)
        })}
      >
        <Field label="Name" htmlFor="subject-name" error={form.formState.errors.name?.message}>
          <Input id="subject-name" {...form.register('name')} />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Classes</legend>
          {classes.map((schoolClass) => (
            <label key={schoolClass.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={classIds.includes(schoolClass.id)}
                onChange={(event) => {
                  setClassIds((current) =>
                    event.target.checked
                      ? [...current, schoolClass.id]
                      : current.filter((id) => id !== schoolClass.id),
                  )
                }}
              />
              {schoolClass.name}
            </label>
          ))}
        </fieldset>
      </form>
    </AppDialog>
  )
}
