import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { PageControls } from '@/components/page-controls'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import {
  STUDENT_PAGE_SIZE,
  createStudent,
  fetchStudents,
  updateStudent,
  getErrorMessage,
  type Sex,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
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
  const page = Math.max(1, Number(params.get('page')) || 1)
  const canManage = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const studentsQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, page],
    queryFn: () => fetchStudents(page),
    enabled: Boolean(token && schoolSlug && canManage),
  })

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Students"
        action={
          <Button type="button" onClick={() => setCreating(true)}>
            New student
          </Button>
        }
      />
      <StudentFormDialog
        student={null}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(studentId) => navigate(schoolPath(`/students/${studentId}`))}
      />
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
      {studentsQuery.data ? (
        <Card>
          <CardContent className="flex flex-col gap-4 px-0">
            <Table className="[&_td:not(:first-child)]:w-px [&_th:not(:first-child)]:w-px">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Admission no.</TableHead>
                  <TableHead>Sex</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Guardian phone</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studentsQuery.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      No pupils yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  studentsQuery.data.items.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <Link
                          to={schoolPath(`/students/${student.id}`)}
                          className="font-medium hover:underline"
                        >
                          {student.first_name} {student.last_name}
                        </Link>
                      </TableCell>
                      <TableCell>{student.admission_number}</TableCell>
                      <TableCell>{sexLabels[student.sex]}</TableCell>
                      <TableCell className="text-muted-foreground">{student.placement ?? 'Not placed'}</TableCell>
                      <TableCell>{student.guardian_phone ?? '—'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="px-6">
              <PageControls
                page={studentsQuery.data.page}
                pageSize={STUDENT_PAGE_SIZE}
                total={studentsQuery.data.total}
                onPage={setPage}
              />
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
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
      title={student ? 'Edit student' : 'New student'}
      description="The admission number is the one the school already uses."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={student ? 'Save student' : 'Create student'}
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
