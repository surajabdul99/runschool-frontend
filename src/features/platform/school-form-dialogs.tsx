import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { getErrorMessage, openSchool, updateSchool } from '@/lib/platform-api'
import { normalizeSlug } from '@/lib/tenant'
import type { School } from '@/types/auth'

import { GHANA_REGIONS, slugFromName } from './format'

const schoolFieldsSchema = z.object({
  name: z.string().trim().min(2, 'Enter the school name'),
  slug: z
    .string()
    .trim()
    .min(2, 'Enter a slug')
    .refine((value) => normalizeSlug(value) !== null, 'Use lowercase letters, numbers, and hyphens'),
  category: z.enum(['BASIC', 'SHS', 'COMBINED']),
  region: z.string().trim().min(2, 'Choose a region'),
  district: z.string().trim().min(2, 'Enter the district'),
  currency: z.string().trim().length(3, 'Use a 3-letter currency code'),
})

const createSchoolSchema = schoolFieldsSchema.extend({
  proprietorName: z.string().trim().min(1, 'Enter the school owner'),
  proprietorEmail: z.email('Enter a valid email'),
  proprietorPassword: z.string().min(8, 'Use at least 8 characters'),
})

type CreateSchoolValues = z.infer<typeof createSchoolSchema>
type EditSchoolValues = z.infer<typeof schoolFieldsSchema>

const categoryOptions: readonly SelectOption[] = [
  { value: 'BASIC', label: 'Basic' },
  { value: 'SHS', label: 'SHS' },
  { value: 'COMBINED', label: 'Combined' },
]

export function CreateSchoolDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const [slugTouched, setSlugTouched] = useState(false)
  const form = useForm<CreateSchoolValues>({
    resolver: zodResolver(createSchoolSchema),
    defaultValues: {
      name: '',
      slug: '',
      category: 'BASIC',
      region: 'Greater Accra',
      district: '',
      currency: 'GHS',
      proprietorName: '',
      proprietorEmail: '',
      proprietorPassword: '',
    },
  })
  const mutation = useMutation({
    meta: { success: 'School opened' },
    mutationFn: openSchool,
    onSuccess: async () => {
      form.reset()
      setSlugTouched(false)
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          form.reset()
          setSlugTouched(false)
        }
        onOpenChange(next)
      }}
      title="New school"
      description="The slug becomes the school's address, and the owner is its first account."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Create school"
      size="lg"
      formId="create-school-form"
    >
      <form
        id="create-school-form"
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => {
          const slug = normalizeSlug(values.slug)
          if (!slug) return
          mutation.mutate({
            school: {
              name: values.name.trim(),
              slug,
              category: values.category,
              region: values.region,
              district: values.district.trim(),
              currency: values.currency.trim().toUpperCase(),
            },
            proprietor: {
              full_name: values.proprietorName.trim(),
              email: values.proprietorEmail.trim().toLowerCase(),
              password: values.proprietorPassword,
            },
          })
        })}
      >
        <SchoolFields
          form={sharedSchoolForm(form)}
          slugTouched={slugTouched}
          onSlugTouched={() => setSlugTouched(true)}
        />
        <Field
          label="School owner"
          htmlFor="proprietor-name"
          error={form.formState.errors.proprietorName?.message}
        >
          <Input id="proprietor-name" {...form.register('proprietorName')} />
        </Field>
        <Field
          label="Owner email"
          htmlFor="proprietor-email"
          error={form.formState.errors.proprietorEmail?.message}
        >
          <Input id="proprietor-email" type="email" autoComplete="off" {...form.register('proprietorEmail')} />
        </Field>
        <Field
          label="Temporary password"
          htmlFor="proprietor-password"
          error={form.formState.errors.proprietorPassword?.message}
        >
          <Input
            id="proprietor-password"
            type="text"
            autoComplete="new-password"
            {...form.register('proprietorPassword')}
          />
        </Field>
      </form>
    </AppDialog>
  )
}

export function EditSchoolDialog({
  school,
  open,
  onOpenChange,
}: {
  school: School
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const regions = (GHANA_REGIONS as readonly string[]).includes(school.region)
    ? GHANA_REGIONS
    : [school.region, ...GHANA_REGIONS]
  const form = useForm<EditSchoolValues>({
    resolver: zodResolver(schoolFieldsSchema),
    values: {
      name: school.name,
      slug: school.slug,
      category: school.category,
      region: school.region,
      district: school.district,
      currency: school.currency,
    },
  })
  const mutation = useMutation({
    meta: { success: 'School updated' },
    mutationFn: (values: EditSchoolValues) => {
      const slug = normalizeSlug(values.slug)
      if (!slug) return Promise.reject(new Error('Enter a valid slug'))
      return updateSchool(school.id, {
        name: values.name.trim(),
        slug,
        category: values.category,
        region: values.region,
        district: values.district.trim(),
        currency: values.currency.trim().toUpperCase(),
      })
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit ${school.name}`}
      description="Update the school's details and address slug."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save changes"
      size="lg"
      formId={`edit-school-${school.id}`}
    >
      <form
        id={`edit-school-${school.id}`}
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <SchoolFields form={form} regions={regions} />
      </form>
    </AppDialog>
  )
}

function sharedSchoolForm(form: UseFormReturn<CreateSchoolValues>) {
  return form as unknown as UseFormReturn<EditSchoolValues>
}

function SchoolFields({
  form,
  regions = GHANA_REGIONS,
  slugTouched,
  onSlugTouched,
}: {
  form: UseFormReturn<EditSchoolValues>
  regions?: readonly string[]
  slugTouched?: boolean
  onSlugTouched?: () => void
}) {
  return (
    <>
      <Field label="School name" htmlFor="school-name" error={form.formState.errors.name?.message}>
        <Input
          id="school-name"
          aria-invalid={Boolean(form.formState.errors.name)}
          {...form.register(
            'name',
            onSlugTouched
              ? {
                  onChange: (event) => {
                    if (slugTouched) return
                    form.setValue('slug', slugFromName(event.target.value))
                  },
                }
              : undefined,
          )}
        />
      </Field>
      <Field label="Slug" htmlFor="school-slug" error={form.formState.errors.slug?.message}>
        <Input
          id="school-slug"
          aria-invalid={Boolean(form.formState.errors.slug)}
          {...form.register('slug', onSlugTouched ? { onChange: () => onSlugTouched() } : undefined)}
        />
      </Field>
      <Field label="Category" htmlFor="school-category" error={form.formState.errors.category?.message}>
        <Select
          id="school-category"
          value={form.watch('category')}
          invalid={Boolean(form.formState.errors.category)}
          onValueChange={(value) => {
            if (value !== 'BASIC' && value !== 'SHS' && value !== 'COMBINED') return
            form.setValue('category', value, { shouldDirty: true, shouldValidate: true })
          }}
          options={categoryOptions}
        />
      </Field>
      <Field label="Region" htmlFor="school-region" error={form.formState.errors.region?.message}>
        <Select
          id="school-region"
          value={form.watch('region')}
          invalid={Boolean(form.formState.errors.region)}
          onValueChange={(value) => form.setValue('region', value, { shouldDirty: true, shouldValidate: true })}
          options={regions.map((region) => ({ value: region, label: region }))}
        />
      </Field>
      <Field label="District" htmlFor="school-district" error={form.formState.errors.district?.message}>
        <Input id="school-district" {...form.register('district')} />
      </Field>
      <Field label="Currency" htmlFor="school-currency" error={form.formState.errors.currency?.message}>
        <Input id="school-currency" maxLength={3} {...form.register('currency')} />
      </Field>
    </>
  )
}
