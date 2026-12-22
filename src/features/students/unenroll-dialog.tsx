import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatCedis } from '@/features/fees/money'
import {
  UNENROLLMENT_REASONS,
  fetchStudentBill,
  getErrorMessage,
  unenrollStudent,
} from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

const OTHER_REASON = 'Others'

const schema = z
  .object({
    unenrolledOn: z.string().min(1, 'Choose a date'),
    reason: z.string().min(1, 'Choose a reason'),
    otherReason: z.string().max(100, 'Use 100 characters or fewer'),
  })
  .superRefine((values, ctx) => {
    if (values.reason === OTHER_REASON && !values.otherReason.trim()) {
      ctx.addIssue({ code: 'custom', path: ['otherReason'], message: 'Enter a reason' })
    }
  })

type Values = z.infer<typeof schema>

export function UnenrollDialog({
  studentId,
  studentName,
  open,
  onOpenChange,
  canReadFees,
}: {
  studentId: string
  studentName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  canReadFees: boolean
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { unenrolledOn: todayIso(), reason: '', otherReason: '' },
  })
  const billQuery = useQuery({
    queryKey: ['school', 'fees', 'student-bill', schoolSlug, studentId],
    queryFn: () => fetchStudentBill(studentId),
    enabled: Boolean(open && canReadFees && token && schoolSlug && studentId),
    retry: false,
  })
  const mutation = useMutation({
    meta: { success: 'Student unenrolled' },
    mutationFn: (values: Values) =>
      unenrollStudent(studentId, {
        reason: values.reason === OTHER_REASON ? values.otherReason.trim() : values.reason,
        unenrolled_on: values.unenrolledOn,
      }),
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school'] })
    },
  })
  const reason = form.watch('reason')
  const balance = billQuery.data?.balance ?? 0

  useEffect(() => {
    if (!open) return
    form.reset({ unenrolledOn: todayIso(), reason: '', otherReason: '' })
    mutation.reset()
  }, [open, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Unenroll ${studentName}?`}
      description="The student leaves the school. Attendance, scores, and fees already recorded stay on file."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Unenroll"
      pendingLabel="Unenrolling…"
      destructive
      formId="unenroll-student-form"
      size="sm"
    >
      <form
        id="unenroll-student-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        {canReadFees && balance > 0 ? (
          <p className="rounded-md bg-muted px-3 py-2 text-sm">
            Fees still to pay: {formatCedis(balance)}. Collect any pending fees before unenrolling if you can.
          </p>
        ) : null}
        <Field label="Leaving date" htmlFor="unenroll-date" error={form.formState.errors.unenrolledOn?.message}>
          <Input id="unenroll-date" type="date" {...form.register('unenrolledOn')} />
        </Field>
        <Field label="Reason" htmlFor="unenroll-reason" error={form.formState.errors.reason?.message}>
          <Select
            id="unenroll-reason"
            value={reason}
            invalid={Boolean(form.formState.errors.reason)}
            onValueChange={(value) => form.setValue('reason', value, { shouldValidate: true })}
            options={UNENROLLMENT_REASONS.map((item) => ({ value: item, label: item }))}
          />
        </Field>
        {reason === OTHER_REASON ? (
          <Field label="Other reason" htmlFor="unenroll-other" error={form.formState.errors.otherReason?.message}>
            <Input id="unenroll-other" autoComplete="off" {...form.register('otherReason')} />
          </Field>
        ) : null}
      </form>
    </AppDialog>
  )
}

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
