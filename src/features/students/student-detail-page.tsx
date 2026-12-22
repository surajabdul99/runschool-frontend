import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  clearStudentPlacement,
  createGuardian,
  deleteGuardian,
  deleteStudent,
  fetchAcademics,
  fetchStudent,
  fetchStudentBill,
  getErrorMessage,
  placeStudent,
  updateGuardian,
  type AcademicClass,
  type Guardian,
  type GuardianRelationship,
} from '@/lib/api'
import { ReportCardSection } from '@/features/marks/report-card'
import { ReenrollDialog } from '@/features/students/reenroll-dialog'
import { UnenrollDialog } from '@/features/students/unenroll-dialog'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage } from '@/lib/pages'
import { canManageAcademics } from '@/types/auth'

import { formatDate } from '../academics/dates'
import { formatCedis } from '../fees/money'
import { StudentFormDialog } from './students-page'

const relationships = ['MOTHER', 'FATHER', 'GUARDIAN'] as const satisfies readonly GuardianRelationship[]

const relationshipLabels: Record<GuardianRelationship, string> = {
  MOTHER: 'Mother',
  FATHER: 'Father',
  GUARDIAN: 'Guardian',
}

const phoneNumber = z
  .string()
  .trim()
  .refine((value) => /^\+?[0-9]{9,15}$/.test(value.replace(/[\s\-()]/g, '')), 'Enter a phone number with 9 to 15 digits')

const guardianSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter a name').max(120, 'Use 120 characters or fewer'),
  phoneNumber,
  relationship: z.enum(relationships, { error: 'Choose a relationship' }),
  isPrimary: z.boolean(),
})

type GuardianValues = z.infer<typeof guardianSchema>

const placementSchema = z.object({
  classId: z.string().min(1, 'Choose a class'),
  sectionId: z.string(),
})

type PlacementValues = z.infer<typeof placementSchema>

export function StudentDetailPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const { studentId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const schoolSlug = resolveSchoolSlug()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [unenrolling, setUnenrolling] = useState(false)
  const [reenrolling, setReenrolling] = useState(false)
  const canManage = canManageAcademics(user?.role) && canOpenPage(user, 'students')
  const canView = canOpenPage(user, 'students')
  const canReadFees = user?.role === 'PROPRIETOR' && canOpenPage(user, 'fee_billing')
  const tab = params.get('tab') ?? 'personal'
  const { yearId, isCurrentYear } = useViewingYear()
  const studentQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, studentId, yearId],
    queryFn: () => fetchStudent(studentId, yearId),
    enabled: Boolean(token && schoolSlug && studentId && canView),
  })
  const queryClient = useQueryClient()
  const deleteMutation = useMutation({
    meta: { success: 'Student deleted' },
    mutationFn: () => deleteStudent(studentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
      navigate(schoolPath('/students'))
    },
  })

  if (!canView) return <Navigate to={schoolPath('/dashboard')} replace />

  const detail = studentQuery.data
  const student = detail?.student

  const tabs = [
    { id: 'personal', label: 'Personal' },
    { id: 'guardian', label: 'Guardian' },
    ...(canReadFees ? [{ id: 'fees', label: 'Fees' }] : []),
    { id: 'records', label: 'Records' },
  ]
  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'personal'

  function setTab(next: string) {
    const updated = new URLSearchParams(params)
    if (next === 'personal') updated.delete('tab')
    else updated.set('tab', next)
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <Link to={schoolPath('/students')} className="text-sm text-muted-foreground hover:underline print:hidden">
        Students
      </Link>
      {studentQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {studentQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Student is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(studentQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => studentQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {student && detail ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-muted px-4 py-3 print:hidden">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                {student.first_name.slice(0, 1)}
                {student.last_name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="truncate text-lg font-[560] tracking-tight">
                    {student.first_name} {student.last_name}
                  </h1>
                  {student.unenrolled_on ? <Badge variant="secondary">Unenrolled</Badge> : null}
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {detail.enrollment
                    ? `${detail.enrollment.class_name}${detail.enrollment.section_label ? ` ${detail.enrollment.section_label}` : ''}`
                    : 'Not placed'}{' '}
                  • {student.admission_number}
                </p>
              </div>
            </div>
            {canManage ? (
              <div className="flex items-center gap-2 print:hidden">
                {student.unenrolled_on && isCurrentYear ? (
                  <Button type="button" onClick={() => setReenrolling(true)}>
                    Re-enroll
                  </Button>
                ) : null}
                <Button type="button" variant={student.unenrolled_on ? 'outline' : 'default'} onClick={() => setEditing(true)}>
                  Edit
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="icon" aria-label="More student actions">
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {isCurrentYear && !student.unenrolled_on ? (
                      <DropdownMenuItem onSelect={() => setUnenrolling(true)}>Unenroll</DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ) : null}
          </div>
          <div className="flex gap-1 overflow-x-auto border-b print:hidden">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={
                  activeTab === item.id
                    ? 'border-b-2 border-primary px-3 py-2 text-sm font-medium'
                    : 'px-3 py-2 text-sm text-muted-foreground hover:text-foreground'
                }
              >
                {item.label}
              </button>
            ))}
          </div>
          {activeTab === 'personal' ? (
            <div className="flex flex-col gap-6">
              <section className="flex flex-col gap-3">
                <h2 className="text-sm font-medium">Personal Information</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <DetailItem label="ID" value={student.admission_number} />
                  <DetailItem label="Full Name" value={`${student.first_name} ${student.last_name}`} />
                  <DetailItem label="Sex" value={student.sex === 'MALE' ? 'Male' : 'Female'} />
                  <DetailItem
                    label="Date of Birth"
                    value={student.date_of_birth ? formatDate(student.date_of_birth) : '—'}
                  />
                  <DetailItem
                    label="Class"
                    value={
                      detail.enrollment
                        ? `${detail.enrollment.class_name}${detail.enrollment.section_label ? ` ${detail.enrollment.section_label}` : ''}`
                        : 'Not placed'
                    }
                  />
                  <DetailItem label="Academic year" value={detail.enrollment?.year_name ?? '—'} />
                  {student.unenrolled_on ? (
                    <>
                      <DetailItem label="Left" value={formatDate(student.unenrolled_on)} />
                      <DetailItem label="Reason" value={student.unenrollment_reason ?? '—'} />
                    </>
                  ) : null}
                </div>
              </section>
              <PlacementCard
                studentId={student.id}
                classId={detail.enrollment?.class_id ?? ''}
                sectionId={detail.enrollment?.section_id ?? ''}
                placed={detail.enrollment !== null}
                canEdit={canManage && isCurrentYear && !student.unenrolled_on}
                yearName={detail.enrollment?.year_name ?? ''}
              />
            </div>
          ) : null}
          {activeTab === 'guardian' ? (
            <GuardiansCard studentId={student.id} guardians={detail.guardians} canEdit={canManage} />
          ) : null}
          {activeTab === 'fees' && canReadFees ? <StudentFees studentId={student.id} /> : null}
          {activeTab === 'records' ? (
            <ReportCardSection studentId={student.id} initialTermId={params.get('term') ?? ''} />
          ) : null}
          <StudentFormDialog student={student} open={editing} onOpenChange={setEditing} />
          <UnenrollDialog
            studentId={student.id}
            studentName={`${student.first_name} ${student.last_name}`}
            open={unenrolling}
            onOpenChange={setUnenrolling}
            canReadFees={canReadFees}
          />
          <ReenrollDialog
            studentId={student.id}
            studentName={`${student.first_name} ${student.last_name}`}
            open={reenrolling}
            onOpenChange={setReenrolling}
          />
          <ConfirmDialog
            open={deleting}
            title={`Delete ${student.first_name} ${student.last_name}?`}
            description="This removes the student, their guardians, and this year's class placement."
            confirmLabel="Delete"
            destructive
            pending={deleteMutation.isPending}
            error={deleteMutation.isError ? getErrorMessage(deleteMutation.error) : undefined}
            onConfirm={() => deleteMutation.mutate()}
            onOpenChange={setDeleting}
          />
        </>
      ) : null}
    </div>
  )
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="truncate text-sm font-medium">{value}</p>
    </div>
  )
}

function StudentFees({ studentId }: { studentId: string }) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const { yearId } = useViewingYear()
  const billQuery = useQuery({
    queryKey: ['school', 'fees', 'student-bill', schoolSlug, studentId, yearId],
    queryFn: () => fetchStudentBill(studentId, yearId),
    enabled: Boolean(token && schoolSlug && studentId),
    retry: false,
  })
  const bill = billQuery.data

  if (billQuery.isPending) return <div className="h-32 animate-pulse rounded-xl bg-muted" />
  if (billQuery.isError || !bill) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">No bill for this student this year.</p>
        <Button type="button" variant="outline" asChild>
          <Link to={schoolPath('/fees/bills')}>Fee Billing</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailItem label="To collect now" value={formatCedis(bill.due_now)} />
        <DetailItem label="Paid this year" value={formatCedis(bill.paid)} />
        <DetailItem label="Discounted" value={formatCedis(bill.discounted)} />
        <DetailItem label="Still to pay" value={formatCedis(bill.balance)} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">Fee transactions</h2>
        <Button type="button" asChild>
          <Link to={schoolPath(`/fees/bills/${bill.id}`)}>Record payment</Link>
        </Button>
      </div>
      {bill.payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No payment recorded yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Receipt</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bill.payments.map((payment) => (
              <TableRow key={payment.id}>
                <TableCell>{formatDate(payment.paid_on)}</TableCell>
                <TableCell>{payment.receipt_number ?? '—'}</TableCell>
                <TableCell>{payment.fee_name}</TableCell>
                <TableCell>{formatCedis(payment.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {bill.discounts.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bill.discounts.map((discount) => (
              <TableRow key={discount.id}>
                <TableCell>{formatDate(discount.applied_on)}</TableCell>
                <TableCell>{discount.fee_name}</TableCell>
                <TableCell>{formatCedis(discount.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </div>
  )
}

function GuardiansCard({
  studentId,
  guardians,
  canEdit,
}: {
  studentId: string
  guardians: Guardian[]
  canEdit: boolean
}) {
  const [creating, setCreating] = useState(false)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Guardians</CardTitle>
        <CardDescription>The primary phone is the one used later for fees.</CardDescription>
        {canEdit ? (
          <CardAction>
            <Button type="button" onClick={() => setCreating(true)}>
              New guardian
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {guardians.length === 0 ? <p className="text-sm text-muted-foreground">No guardian yet.</p> : null}
        {guardians.map((guardian) => (
          <div
            key={guardian.id}
            className="flex items-center justify-between gap-3 border-b pb-4 last:border-b-0 last:pb-0"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{guardian.full_name}</p>
                {guardian.is_primary ? <Badge variant="secondary">Primary</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {relationshipLabels[guardian.relationship]} · {guardian.phone_number}
              </p>
            </div>
            {canEdit ? (
              <GuardianActions studentId={studentId} guardians={guardians} guardian={guardian} />
            ) : null}
          </div>
        ))}
      </CardContent>
      <GuardianDialog
        studentId={studentId}
        guardians={guardians}
        guardian={null}
        open={creating}
        onOpenChange={setCreating}
      />
    </Card>
  )
}

function GuardianActions({
  studentId,
  guardians,
  guardian,
}: {
  studentId: string
  guardians: Guardian[]
  guardian: Guardian
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
  const primaryMutation = useMutation({
    meta: { success: 'Primary guardian updated' },
    mutationFn: () =>
      updateGuardian(studentId, guardian.id, {
        full_name: guardian.full_name,
        phone_number: guardian.phone_number,
        relationship: guardian.relationship,
        is_primary: true,
      }),
    onSuccess: refresh,
  })
  const deleteMutation = useMutation({
    meta: { success: 'Guardian removed' },
    mutationFn: () => deleteGuardian(studentId, guardian.id),
    onSuccess: async () => {
      setDeleting(false)
      await refresh()
    },
  })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${guardian.full_name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>
          {guardian.is_primary ? null : (
            <DropdownMenuItem onSelect={() => primaryMutation.mutate()}>Make primary</DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <GuardianDialog
        studentId={studentId}
        guardians={guardians}
        guardian={guardian}
        open={editing}
        onOpenChange={setEditing}
      />
      <ConfirmDialog
        open={deleting}
        title={`Delete ${guardian.full_name}?`}
        description="This removes the guardian from the student."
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

function GuardianDialog({
  studentId,
  guardians,
  guardian,
  open,
  onOpenChange,
}: {
  studentId: string
  guardians: Guardian[]
  guardian: Guardian | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<GuardianValues>({
    resolver: zodResolver(guardianSchema),
    defaultValues: guardianValues(guardian, guardians.length === 0),
  })
  const mutation = useMutation({
    meta: { success: guardian ? 'Guardian updated' : 'Guardian added' },
    mutationFn: (values: GuardianValues) => {
      const input = {
        full_name: values.fullName.trim(),
        phone_number: values.phoneNumber.replace(/[\s\-()]/g, ''),
        relationship: values.relationship,
        is_primary: values.isPrimary || guardians.length === 0,
      }
      if (guardian) return updateGuardian(studentId, guardian.id, input)
      return createGuardian(studentId, input)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(guardianValues(guardian, guardians.length === 0))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, guardian, guardians.length, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={guardian ? 'Edit guardian' : 'New guardian'}
      description="A parent or the person the school calls."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={guardian ? 'Save guardian' : 'Add guardian'}
      formId={guardian ? `edit-guardian-${guardian.id}` : 'create-guardian-form'}
      size="sm"
    >
      <form
        id={guardian ? `edit-guardian-${guardian.id}` : 'create-guardian-form'}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Name" htmlFor="guardian-name" error={form.formState.errors.fullName?.message}>
          <Input id="guardian-name" autoComplete="off" {...form.register('fullName')} />
        </Field>
        <Field label="Phone" htmlFor="guardian-phone" error={form.formState.errors.phoneNumber?.message}>
          <Input id="guardian-phone" type="tel" autoComplete="off" {...form.register('phoneNumber')} />
        </Field>
        <Field label="Relationship" htmlFor="guardian-relationship" error={form.formState.errors.relationship?.message}>
          <Select
            id="guardian-relationship"
            value={form.watch('relationship')}
            invalid={Boolean(form.formState.errors.relationship)}
            onValueChange={(value) =>
              form.setValue('relationship', value as GuardianRelationship, { shouldValidate: true })
            }
            options={relationships.map((item) => ({ value: item, label: relationshipLabels[item] }))}
          />
        </Field>
      </form>
    </AppDialog>
  )
}

function guardianValues(guardian: Guardian | null, first: boolean): GuardianValues {
  return {
    fullName: guardian?.full_name ?? '',
    phoneNumber: guardian?.phone_number ?? '',
    relationship: guardian?.relationship ?? 'MOTHER',
    isPrimary: guardian?.is_primary ?? first,
  }
}

function PlacementCard({
  studentId,
  classId,
  sectionId,
  placed,
  canEdit,
  yearName,
}: {
  studentId: string
  classId: string
  sectionId: string
  placed: boolean
  canEdit: boolean
  yearName: string
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug),
  })
  const form = useForm<PlacementValues>({
    resolver: zodResolver(placementSchema),
    defaultValues: { classId, sectionId },
  })
  const selectedClass = academicsQuery.data?.classes.find((item) => item.id === form.watch('classId'))
  const sections = selectedClass?.sections ?? []
  const currentYear = academicsQuery.data?.years.find((year) => year.is_current)
  const mutation = useMutation({
    meta: { success: 'Student placed' },
    mutationFn: (values: PlacementValues) =>
      placeStudent(studentId, values.classId, sections.length > 0 ? values.sectionId : null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'students'] }),
  })
  const clearMutation = useMutation({
    meta: { success: 'Placement cleared' },
    mutationFn: () => clearStudentPlacement(studentId),
    onSuccess: async () => {
      form.reset({ classId: '', sectionId: '' })
      await queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
    },
  })

  useEffect(() => {
    form.reset({ classId, sectionId })
  }, [classId, sectionId, form])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class this year</CardTitle>
        <CardDescription>
          {canEdit
            ? currentYear
              ? `Placement for ${currentYear.name}.`
              : 'Set a current academic year before placing a student.'
            : yearName
              ? `Placement for ${yearName}. Switch to the current year to change it.`
              : 'This student was not placed in the selected year.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {canEdit ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={form.handleSubmit((values) => {
            if (sections.length > 0 && !values.sectionId) {
              form.setError('sectionId', { message: 'Choose a section.' })
              return
            }
            mutation.mutate(values)
          })}
        >
          <Field label="Class" htmlFor="placement-class" error={form.formState.errors.classId?.message}>
            <Select
              id="placement-class"
              value={form.watch('classId')}
              disabled={!currentYear}
              invalid={Boolean(form.formState.errors.classId)}
              onValueChange={(value) => {
                form.setValue('classId', value, { shouldValidate: true })
                form.setValue('sectionId', '')
              }}
              options={(academicsQuery.data?.classes ?? []).map((item: AcademicClass) => ({
                value: item.id,
                label: item.name,
              }))}
            />
          </Field>
          {sections.length > 0 ? (
            <Field label="Section" htmlFor="placement-section" error={form.formState.errors.sectionId?.message}>
              <Select
                id="placement-section"
                value={form.watch('sectionId')}
                invalid={Boolean(form.formState.errors.sectionId)}
                onValueChange={(value) => form.setValue('sectionId', value, { shouldValidate: true })}
                options={sections.map((section) => ({ value: section.id, label: section.label }))}
              />
            </Field>
          ) : null}
          {mutation.isError ? (
            <p className="text-sm text-destructive" role="alert">
              {getErrorMessage(mutation.error)}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={!currentYear || mutation.isPending}>
              {mutation.isPending ? 'Saving…' : 'Save placement'}
            </Button>
            {placed ? (
              <Button
                type="button"
                variant="outline"
                disabled={clearMutation.isPending}
                onClick={() => clearMutation.mutate()}
              >
                Remove placement
              </Button>
            ) : null}
          </div>
        </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            {placed ? 'This placement is kept for the selected year.' : 'No class is recorded for this year.'}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
