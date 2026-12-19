import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { PageControls } from '@/components/page-controls'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '@/features/academics/dates'
import {
  STUDENT_PAGE_SIZE,
  createStudent,
  fetchStudentSummary,
  fetchStudents,
  updateStudent,
  getErrorMessage,
  type Sex,
  type StudentListItem,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

const sexes = ['MALE', 'FEMALE'] as const satisfies readonly Sex[]

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name').max(60, 'Use 60 characters or fewer'),
  lastName: z.string().trim().min(1, 'Enter a last name').max(60, 'Use 60 characters or fewer'),
  sex: z.enum(sexes, { error: 'Choose sex' }),
  dateOfBirth: z.string(),
  admissionNumber: z.string().trim().min(1, 'Enter an admission number').max(20, 'Use 20 characters or fewer'),
})

type StudentValues = z.infer<typeof studentSchema>

const sexLabels: Record<Sex, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
}

export function StudentsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<StudentListItem | null>(null)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const classId = params.get('class') ?? ''
  const unplaced = params.get('unplaced') === '1'
  const [draft, setDraft] = useState(q)
  const canManage = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const studentsQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, page, q, classId, unplaced],
    queryFn: () => fetchStudents(page, q, classId, unplaced),
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const summaryQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'summary'],
    queryFn: fetchStudentSummary,
    enabled: Boolean(token && schoolSlug && canManage),
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.trim() === q) return
      const updated = new URLSearchParams(params)
      if (draft.trim()) updated.set('q', draft.trim())
      else updated.delete('q')
      updated.set('page', '1')
      setParams(updated)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, params, setParams])

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  function setClassFilter(nextClass: string, nextUnplaced: boolean) {
    const updated = new URLSearchParams(params)
    if (nextClass) updated.set('class', nextClass)
    else updated.delete('class')
    if (nextUnplaced) updated.set('unplaced', '1')
    else updated.delete('unplaced')
    updated.set('page', '1')
    setParams(updated)
  }

  const summary = summaryQuery.data
  const filtered = Boolean(q || classId || unplaced)
  const emptySchool = summary?.total === 0 && !filtered

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">Students</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search students"
            aria-label="Search students"
            className="w-56"
          />
          <Button type="button" onClick={() => setCreating(true)}>
            Add Student
          </Button>
        </div>
      </div>
      <StudentFormDialog
        student={null}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(studentId) => navigate(schoolPath(`/students/${studentId}`))}
      />
      <StudentFormDialog student={editing} open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} />
      {summary ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <ClassChip
            label={`All (${summary.total})`}
            active={!classId && !unplaced}
            onClick={() => setClassFilter('', false)}
          />
          {summary.classes.map((item) => (
            <ClassChip
              key={item.class_id}
              label={`${item.name} (${item.count})`}
              active={classId === item.class_id}
              disabled={item.count === 0}
              onClick={() => setClassFilter(item.class_id, false)}
            />
          ))}
          <ClassChip
            label={`Not placed (${summary.unplaced})`}
            active={unplaced}
            disabled={summary.unplaced === 0}
            onClick={() => setClassFilter('', true)}
          />
        </div>
      ) : null}
      {studentsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {studentsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Students are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(studentsQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => studentsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {emptySchool ? (
        <Card>
          <CardHeader>
            <CardTitle>Add student records</CardTitle>
            <CardDescription>You don’t have any student records yet. Start by adding a student.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" onClick={() => setCreating(true)}>
              Add Student
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {studentsQuery.data && !emptySchool ? (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Sex</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Date of birth</TableHead>
                <TableHead className="w-12">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studentsQuery.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    No student matches this search.
                  </TableCell>
                </TableRow>
              ) : (
                studentsQuery.data.items.map((student) => (
                  <TableRow
                    key={student.id}
                    className="cursor-pointer"
                    onClick={() => navigate(schoolPath(`/students/${student.id}`))}
                  >
                    <TableCell>{student.admission_number}</TableCell>
                    <TableCell className="font-medium text-primary">
                      {student.first_name} {student.last_name}
                    </TableCell>
                    <TableCell>{sexLabels[student.sex]}</TableCell>
                    <TableCell>{student.placement ?? 'Not placed'}</TableCell>
                    <TableCell>{student.guardian_phone ?? '—'}</TableCell>
                    <TableCell>{student.date_of_birth ? formatDate(student.date_of_birth) : '—'}</TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${student.first_name}`}>
                            <Ellipsis />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => navigate(schoolPath(`/students/${student.id}`))}>
                            View
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => setEditing(student)}>Edit</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <div className="border-t px-4 py-3">
            <PageControls
              page={studentsQuery.data.page}
              pageSize={STUDENT_PAGE_SIZE}
              total={studentsQuery.data.total}
              onPage={setPage}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ClassChip({
  label,
  active,
  disabled,
  onClick,
}: {
  label: string
  active: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1 text-sm transition-colors',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      {label}
    </button>
  )
}

export function StudentFormDialog({
  student,
  open,
  onOpenChange,
  onCreated,
}: {
  student: {
    id: string
    first_name: string
    last_name: string
    sex: Sex
    date_of_birth: string | null
    admission_number: string
  } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (studentId: string) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<StudentValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: studentValues(student),
  })
  const mutation = useMutation({
    mutationFn: (values: StudentValues) => {
      const input = {
        first_name: values.firstName.trim(),
        last_name: values.lastName.trim(),
        sex: values.sex,
        date_of_birth: values.dateOfBirth || null,
        admission_number: values.admissionNumber.trim(),
      }
      if (student) return updateStudent(student.id, input)
      return createStudent(input)
    },
    onSuccess: async (saved) => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
      if (!student) onCreated?.(saved.id)
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(studentValues(student))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, student, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={student ? 'Update Student' : 'Add Student'}
      description="The admission number is the one the school already uses."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={student ? 'Update Student' : 'Add Student'}
      formId="student-form"
    >
      <form
        id="student-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="First name" htmlFor="student-first-name" error={form.formState.errors.firstName?.message}>
          <Input id="student-first-name" autoComplete="off" {...form.register('firstName')} />
        </Field>
        <Field label="Last name" htmlFor="student-last-name" error={form.formState.errors.lastName?.message}>
          <Input id="student-last-name" autoComplete="off" {...form.register('lastName')} />
        </Field>
        <Field label="Sex" htmlFor="student-sex" error={form.formState.errors.sex?.message}>
          <Select
            id="student-sex"
            value={form.watch('sex')}
            invalid={Boolean(form.formState.errors.sex)}
            onValueChange={(value) => form.setValue('sex', value as Sex, { shouldValidate: true })}
            options={sexes.map((sex) => ({ value: sex, label: sexLabels[sex] }))}
          />
        </Field>
        <Field label="Date of birth" htmlFor="student-birth" error={form.formState.errors.dateOfBirth?.message}>
          <Input id="student-birth" type="date" {...form.register('dateOfBirth')} />
        </Field>
        <Field
          label="Admission number"
          htmlFor="student-admission"
          error={form.formState.errors.admissionNumber?.message}
        >
          <Input id="student-admission" autoComplete="off" {...form.register('admissionNumber')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function studentValues(student: {
  first_name: string
  last_name: string
  sex: Sex
  date_of_birth: string | null
  admission_number: string
} | null): StudentValues {
  return {
    firstName: student?.first_name ?? '',
    lastName: student?.last_name ?? '',
    sex: student?.sex ?? 'MALE',
    dateOfBirth: student?.date_of_birth ?? '',
    admissionNumber: student?.admission_number ?? '',
  }
}
