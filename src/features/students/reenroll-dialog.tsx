import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Select } from '@/components/ui/select'
import { fetchAcademics, getErrorMessage, reenrollStudent, type AcademicClass } from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

const schema = z.object({
  classId: z.string().min(1, 'Choose a class'),
  sectionId: z.string(),
})

type Values = z.infer<typeof schema>

export function ReenrollDialog({
  studentId,
  studentName,
  open,
  onOpenChange,
}: {
  studentId: string
  studentName: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(open && token && schoolSlug),
  })
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { classId: '', sectionId: '' },
  })
  const selectedClass = academicsQuery.data?.classes.find((item) => item.id === form.watch('classId'))
  const sections = selectedClass?.sections ?? []
  const mutation = useMutation({
    meta: { success: 'Student re-enrolled' },
    mutationFn: (values: Values) =>
      reenrollStudent(studentId, values.classId, sections.length > 0 ? values.sectionId : null),
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school'] })
    },
  })

  useEffect(() => {
    if (!open) return
    form.reset({ classId: '', sectionId: '' })
    mutation.reset()
  }, [open, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Re-enroll ${studentName}?`}
      description="Place the student in a class for the current academic year."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Re-enroll"
      pendingLabel="Re-enrolling…"
      formId="reenroll-student-form"
      size="sm"
    >
      <form
        id="reenroll-student-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          if (sections.length > 0 && !values.sectionId) {
            form.setError('sectionId', { message: 'Choose a section.' })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Class" htmlFor="reenroll-class" error={form.formState.errors.classId?.message}>
          <Select
            id="reenroll-class"
            value={form.watch('classId')}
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
          <Field label="Section" htmlFor="reenroll-section" error={form.formState.errors.sectionId?.message}>
            <Select
              id="reenroll-section"
              value={form.watch('sectionId')}
              invalid={Boolean(form.formState.errors.sectionId)}
              onValueChange={(value) => form.setValue('sectionId', value, { shouldValidate: true })}
              options={sections.map((section) => ({ value: section.id, label: section.label }))}
            />
          </Field>
        ) : null}
      </form>
    </AppDialog>
  )
}
