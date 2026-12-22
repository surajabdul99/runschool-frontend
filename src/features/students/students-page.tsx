import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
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
import { ImportStudentsDialog } from '@/features/students/import-dialog'
import { ReenrollDialog } from '@/features/students/reenroll-dialog'
import { UnenrollDialog } from '@/features/students/unenroll-dialog'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  STUDENT_PAGE_SIZE,
  createStudent,
  exportStudents,
  fetchAcademics,
  fetchPromotionSummary,
  fetchStudentSummary,
  fetchStudents,
  updateStudent,
  getErrorMessage,
  type Sex,
  type StudentListItem,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'
import { canManageAcademics } from '@/types/auth'

const sexes = ['MALE', 'FEMALE'] as const satisfies readonly Sex[]

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name').max(60, 'Use 60 characters or fewer'),
  lastName: z.string().trim().min(1, 'Enter a last name').max(60, 'Use 60 characters or fewer'),
  sex: z.enum(sexes, { error: 'Choose sex' }),
  dateOfBirth: z.string(),
  admissionNumber: z.string().trim().min(1, 'Enter an admission number').max(20, 'Use 20 characters or fewer'),
  classId: z.string(),
  sectionId: z.string(),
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
  const [importing, setImporting] = useState(false)
  const [editing, setEditing] = useState<StudentListItem | null>(null)
  const [unenrolling, setUnenrolling] = useState<StudentListItem | null>(null)
  const [reenrolling, setReenrolling] = useState<StudentListItem | null>(null)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const classId = params.get('class') ?? ''
  const unplaced = params.get('unplaced') === '1'
  const unenrolled = params.get('status') === 'unenrolled'
  const [draft, setDraft] = useState(q)
  const canManage = canManageAcademics(user?.role) && canOpenPage(user, 'students')
  const canView = canOpenPage(user, 'students')
  const canReadFees = user?.role === 'PROPRIETOR' && canOpenPage(user, 'fee_billing')
  const { year, yearId, isCurrentYear } = useViewingYear()
  const studentsQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, page, q, classId, unplaced, unenrolled, yearId],
    queryFn: () =>
      fetchStudents(
        page,
        q,
        classId,
        unplaced,
        STUDENT_PAGE_SIZE,
        yearId,
        unenrolled ? 'unenrolled' : '',
      ),
    enabled: Boolean(token && schoolSlug && canView),
  })
  const summaryQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, 'summary', yearId],
    queryFn: () => fetchStudentSummary(yearId),
    enabled: Boolean(token && schoolSlug && canView),
  })
  const promotionQuery = useQuery({
    queryKey: ['school', 'promotions', schoolSlug, 'summary'],
    queryFn: fetchPromotionSummary,
    enabled: Boolean(token && schoolSlug && canOpenPage(user, 'promotions')),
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

  if (!canView) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  function setClassFilter(nextClass: string, nextUnplaced: boolean, nextUnenrolled = false) {
    const updated = new URLSearchParams(params)
    if (nextClass) updated.set('class', nextClass)
    else updated.delete('class')
    if (nextUnplaced) updated.set('unplaced', '1')
    else updated.delete('unplaced')
    if (nextUnenrolled) updated.set('status', 'unenrolled')
    else updated.delete('status')
    updated.set('page', '1')
    setParams(updated)
  }

  const summary = summaryQuery.data
  const filtered = Boolean(q || classId || unplaced || unenrolled)
  const emptySchool = summary?.total === 0 && (summary?.unenrolled ?? 0) === 0 && !filtered

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Students</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {year ? `Placements for ${year.name}.` : 'Set a current academic year first.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search students"
            aria-label="Search students"
            className="w-56"
          />
          <ExportButton
            disabled={!year}
            onExport={() => exportStudents(q, classId, unplaced, yearId, unenrolled ? 'unenrolled' : '')}
          />
          {canManage ? (
            <>
              <Button type="button" variant="outline" asChild>
                <Link to={schoolPath('/students/promotions')}>Promotions</Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => setImporting(true)}>
                Import
              </Button>
              <Button type="button" onClick={() => setCreating(true)}>
                Add Student
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {canManage && (promotionQuery.data?.needs_next_year || (promotionQuery.data?.pending ?? 0) > 0) ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-primary/10 px-4 py-3">
          <p className="text-sm">
            {promotionQuery.data?.needs_next_year
              ? `Add the next academic year before promoting students from ${promotionQuery.data.from_year_name}.`
              : `${promotionQuery.data?.pending} student${promotionQuery.data?.pending === 1 ? '' : 's'} from ${promotionQuery.data?.from_year_name} ${promotionQuery.data?.pending === 1 ? 'has' : 'have'} yet to be promoted.`}
          </p>
          <Button type="button" variant="outline" asChild>
            <Link
              to={
                promotionQuery.data?.needs_next_year
                  ? schoolPath('/academics')
                  : schoolPath('/students/promotions')
              }
            >
              {promotionQuery.data?.needs_next_year ? 'Add year' : 'Promote now'}
            </Link>
          </Button>
        </div>
      ) : null}
      <StudentFormDialog
        student={null}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(studentId) => navigate(schoolPath(`/students/${studentId}`))}
      />
      <ImportStudentsDialog open={importing} onOpenChange={setImporting} />
      <StudentFormDialog student={editing} open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} />
      {unenrolling ? (
        <UnenrollDialog
          studentId={unenrolling.id}
          studentName={`${unenrolling.first_name} ${unenrolling.last_name}`}
          open
          onOpenChange={(open) => !open && setUnenrolling(null)}
          canReadFees={canReadFees}
        />
      ) : null}
      {reenrolling ? (
        <ReenrollDialog
          studentId={reenrolling.id}
          studentName={`${reenrolling.first_name} ${reenrolling.last_name}`}
          open
          onOpenChange={(open) => !open && setReenrolling(null)}
        />
      ) : null}
      {summary ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <ClassChip
            label={`All (${summary.total})`}
            active={!classId && !unplaced && !unenrolled}
            onClick={() => setClassFilter('', false)}
          />
          {summary.classes.map((item) => (
            <ClassChip
              key={item.class_id}
              label={`${item.name} (${item.count})`}
              active={!unenrolled && classId === item.class_id}
              disabled={item.count === 0}
              onClick={() => setClassFilter(item.class_id, false)}
            />
          ))}
          {canManage ? (
            <ClassChip
              label={`Not placed (${summary.unplaced})`}
              active={unplaced}
              disabled={summary.unplaced === 0}
              onClick={() => setClassFilter('', true)}
            />
          ) : null}
          <ClassChip
            label={`Unenrolled (${summary.unenrolled})`}
            active={unenrolled}
            disabled={summary.unenrolled === 0}
            onClick={() => setClassFilter('', false, true)}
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
            <CardDescription>
              {canManage
                ? 'You don’t have any student records yet. Start by adding a student.'
                : 'No students are placed in your classes yet.'}
            </CardDescription>
          </CardHeader>
          {canManage ? (
            <CardContent className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => setImporting(true)}>
                Import
              </Button>
              <Button type="button" onClick={() => setCreating(true)}>
                Add Student
              </Button>
            </CardContent>
          ) : null}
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
                {unenrolled ? <TableHead>Left</TableHead> : null}
                {unenrolled ? <TableHead>Reason</TableHead> : null}
                <TableHead className="w-12">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {studentsQuery.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={unenrolled ? 9 : 7} className="text-muted-foreground">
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
                    {unenrolled ? (
                      <TableCell>{student.unenrolled_on ? formatDate(student.unenrolled_on) : '—'}</TableCell>
                    ) : null}
                    {unenrolled ? <TableCell>{student.unenrollment_reason ?? '—'}</TableCell> : null}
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
                          {canManage ? (
                            <DropdownMenuItem onSelect={() => setEditing(student)}>Edit</DropdownMenuItem>
                          ) : null}
                          {canManage && isCurrentYear && !student.unenrolled_on ? (
                            <DropdownMenuItem onSelect={() => setUnenrolling(student)}>Unenroll</DropdownMenuItem>
                          ) : null}
                          {canManage && isCurrentYear && student.unenrolled_on ? (
                            <DropdownMenuItem onSelect={() => setReenrolling(student)}>Re-enroll</DropdownMenuItem>
                          ) : null}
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
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const creating = student === null
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(creating && open && token && schoolSlug),
  })
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const form = useForm<StudentValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: studentValues(student),
  })
  const selectedClass = academicsQuery.data?.classes.find((item) => item.id === form.watch('classId'))
  const sections = selectedClass?.sections ?? []
  const mutation = useMutation({
    meta: { success: student ? 'Student updated' : 'Student added' },
    mutationFn: (values: StudentValues) => {
      const input = {
        first_name: values.firstName.trim(),
        last_name: values.lastName.trim(),
        sex: values.sex,
        date_of_birth: values.dateOfBirth || null,
        admission_number: values.admissionNumber.trim(),
      }
      if (student) return updateStudent(student.id, input)
      return createStudent({
        ...input,
        class_id: currentYear ? values.classId : null,
        section_id: sections.length > 0 ? values.sectionId : null,
      })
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
      description={
        student
          ? 'The admission number is the one the school already uses.'
          : academicsQuery.isPending
            ? 'The admission number is the one the school already uses.'
            : currentYear
              ? `The student joins a class for ${currentYear.name}.`
              : 'Set a current academic year to place the student in a class.'
      }
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending || (creating && academicsQuery.isPending)}
      actionLabel={student ? 'Update Student' : 'Add Student'}
      formId="student-form"
    >
      <form
        id="student-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          if (creating && currentYear && !values.classId) {
            form.setError('classId', { message: 'Choose a class.' })
            return
          }
          if (creating && sections.length > 0 && !values.sectionId) {
            form.setError('sectionId', { message: 'Choose a section.' })
            return
          }
          mutation.mutate(values)
        })}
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
        {creating && currentYear ? (
          <>
            <Field label="Class" htmlFor="student-class" error={form.formState.errors.classId?.message}>
              <Select
                id="student-class"
                value={form.watch('classId')}
                invalid={Boolean(form.formState.errors.classId)}
                onValueChange={(value) => {
                  form.setValue('classId', value, { shouldValidate: true })
                  form.setValue('sectionId', '')
                }}
                options={(academicsQuery.data?.classes ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </Field>
            {sections.length > 0 ? (
              <Field label="Section" htmlFor="student-section" error={form.formState.errors.sectionId?.message}>
                <Select
                  id="student-section"
                  value={form.watch('sectionId')}
                  invalid={Boolean(form.formState.errors.sectionId)}
                  onValueChange={(value) => form.setValue('sectionId', value, { shouldValidate: true })}
                  options={sections.map((section) => ({ value: section.id, label: section.label }))}
                />
              </Field>
            ) : null}
          </>
        ) : null}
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
    classId: '',
    sectionId: '',
  }
}
