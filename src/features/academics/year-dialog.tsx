import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import {
  createAcademicYear,
  getErrorMessage,
  updateAcademicYear,
  type AcademicTerm,
  type AcademicYear,
} from '@/lib/api'

import { rangesOverlap, suggestedYear } from './dates'

const yearSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name').max(40, 'Use 40 characters or fewer'),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a start date'),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose an end date'),
  })
  .superRefine((value, ctx) => {
    if (value.endsOn < value.startsOn) {
      ctx.addIssue({
        code: 'custom',
        message: 'The end date must be on or after the start date.',
        path: ['endsOn'],
      })
    }
  })

type YearValues = z.infer<typeof yearSchema>

export function YearDialog({
  year,
  years,
  terms = [],
  open,
  onOpenChange,
  onCreated,
}: {
  year: AcademicYear | null
  years: AcademicYear[]
  terms?: AcademicTerm[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (year: AcademicYear) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<YearValues>({
    resolver: zodResolver(yearSchema),
    defaultValues: yearValues(year, years),
  })
  const mutation = useMutation({
    meta: { success: year ? 'Academic year updated' : 'Academic year added' },
    mutationFn: (values: YearValues) => {
      const input = {
        name: values.name.trim(),
        starts_on: values.startsOn,
        ends_on: values.endsOn,
      }
      if (year) return updateAcademicYear(year.id, input)
      return createAcademicYear(input)
    },
    onSuccess: async (saved) => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'academics'] })
      if (!year) onCreated?.(saved)
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(yearValues(year, years))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, year, years, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={year ? 'Edit academic year' : 'New academic year'}
      description="Use the name families will recognise, such as 2026/2027."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={year ? 'Save year' : 'Create year'}
      formId="academic-year-form"
    >
      <form
        id="academic-year-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          const message = yearConflict(values, years, year, terms)
          if (message) {
            form.setError('startsOn', { message })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Name" htmlFor="year-name" error={form.formState.errors.name?.message}>
          <Input id="year-name" autoComplete="off" {...form.register('name')} />
        </Field>
        <Field label="Starts" htmlFor="year-starts" error={form.formState.errors.startsOn?.message}>
          <Input id="year-starts" type="date" {...form.register('startsOn')} />
        </Field>
        <Field label="Ends" htmlFor="year-ends" error={form.formState.errors.endsOn?.message}>
          <Input id="year-ends" type="date" {...form.register('endsOn')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function yearValues(year: AcademicYear | null, years: AcademicYear[]): YearValues {
  if (year) return { name: year.name, startsOn: year.starts_on, endsOn: year.ends_on }
  return suggestedYear(years)
}

function yearConflict(
  values: YearValues,
  years: AcademicYear[],
  year: AcademicYear | null,
  terms: AcademicTerm[],
) {
  const others = years.filter((item) => item.id !== year?.id)
  const duplicate = others.find((item) => item.name.toLowerCase() === values.name.trim().toLowerCase())
  if (duplicate) return 'An academic year with this name already exists.'
  const overlap = others.find((item) => rangesOverlap(values.startsOn, values.endsOn, item.starts_on, item.ends_on))
  if (overlap) return `These dates overlap ${overlap.name}.`
  const outside = terms.find(
    (term) =>
      term.starts_on &&
      term.ends_on &&
      (term.starts_on < values.startsOn || term.ends_on > values.endsOn),
  )
  if (outside) return `${outside.name} must fall inside the academic year.`
  return null
}
