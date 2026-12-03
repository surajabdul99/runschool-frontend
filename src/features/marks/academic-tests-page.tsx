import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  createComponent,
  createTestType,
  deleteComponent,
  fetchAcademics,
  fetchScheme,
  fetchTestTypes,
  getErrorMessage,
  updateComponent,
  updateTestType,
  type AssessmentComponent,
  type TestType,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

const TYPE_TONES = [
  'border-transparent bg-sky-500/15 text-sky-800 dark:text-sky-300',
  'border-transparent bg-violet-500/15 text-violet-700 dark:text-violet-300',
  'border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300',
  'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
]

const testSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  testTypeId: z.string().min(1, 'Choose a type'),
  weight: z.string().trim().min(1, 'Enter a weight'),
  maxScore: z.string().trim().min(1, 'Enter a maximum'),
})

const typeSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
})

type TestValues = z.infer<typeof testSchema>
type TypeValues = z.infer<typeof typeSchema>

export function AcademicTestsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AssessmentComponent | null>(null)
  const [removing, setRemoving] = useState<AssessmentComponent | null>(null)
  const [creatingType, setCreatingType] = useState(false)
  const [editingType, setEditingType] = useState<TestType | null>(null)
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const year = academicsQuery.data?.years.find((item) => item.is_current)
  const schemeQuery = useQuery({
    queryKey: ['school', 'scheme', schoolSlug, year?.id],
    queryFn: () => fetchScheme(year?.id ?? ''),
    enabled: Boolean(token && year?.id),
  })
  const typesQuery = useQuery({
    queryKey: ['school', 'test-types', schoolSlug],
    queryFn: fetchTestTypes,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const queryClient = useQueryClient()
  const removeMutation = useMutation({
    mutationFn: () => deleteComponent(removing?.id ?? ''),
    onSuccess: async () => {
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: ['school', 'scheme', schoolSlug, year?.id] })
    },
  })
  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const scheme = schemeQuery.data
  const total = scheme?.weight_total ?? 0
  const ready = total === 100
  const types = typesQuery.data ?? []

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Academic tests"
        action={
          <Button type="button" onClick={() => setCreating(true)} disabled={!year}>
            New test
          </Button>
        }
      />
      <p className="text-sm text-muted-foreground">
        {year
          ? `${year.name}. These tests are used in every term. Weights add up to 100 before scores can be saved.`
          : 'Set a current academic year before adding tests.'}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Weight</CardTitle>
          <CardDescription>{ready ? 'Ready for scores.' : `${total} of 100`}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full', ready ? 'bg-emerald-500' : 'bg-amber-500')}
              style={{ width: `${Math.min(total, 100)}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground">{total} of 100</p>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Card>
          <CardHeader>
            <CardTitle>This year</CardTitle>
            <CardDescription>Name, type, weight, and maximum.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {schemeQuery.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {getErrorMessage(schemeQuery.error)}
              </p>
            ) : null}
            {removeMutation.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {getErrorMessage(removeMutation.error)}
              </p>
            ) : null}
            {(scheme?.components.length ?? 0) === 0 && !schemeQuery.isPending ? (
              <p className="text-sm text-muted-foreground">No tests yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Test</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>Maximum</TableHead>
                    <TableHead className="w-px" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(scheme?.components ?? []).map((component) => (
                    <TableRow key={component.id}>
                      <TableCell className="font-medium">{component.name}</TableCell>
                      <TableCell>
                        {component.test_type_name ? (
                          <Badge variant="outline" className={toneFor(component.test_type_id, types)}>
                            {component.test_type_name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">Choose a type</span>
                        )}
                      </TableCell>
                      <TableCell>{component.weight}</TableCell>
                      <TableCell>{component.max_score}</TableCell>
                      <TableCell className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(component)}>
                          Edit
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(component)}>
                          Remove
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Test types</CardTitle>
            <CardDescription>Reusable names such as Exam or Project.</CardDescription>
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={() => setCreatingType(true)}>
                New type
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {typesQuery.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {getErrorMessage(typesQuery.error)}
              </p>
            ) : null}
            {types.length === 0 && !typesQuery.isPending ? (
              <p className="text-sm text-muted-foreground">No types yet.</p>
            ) : (
              types.map((item, index) => (
                <div key={item.id} className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className={TYPE_TONES[index % TYPE_TONES.length]}>
                    {item.name}
                  </Badge>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditingType(item)}>
                    Rename
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      {year ? (
        <TestDialog
          yearId={year.id}
          component={creating ? null : editing}
          types={types}
          nextOrder={scheme?.components.length ?? 0}
          open={creating || editing !== null}
          onOpenChange={(open) => {
            if (!open) {
              setCreating(false)
              setEditing(null)
            }
          }}
        />
      ) : null}
      <TypeDialog
        testType={creatingType ? null : editingType}
        open={creatingType || editingType !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreatingType(false)
            setEditingType(null)
          }
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Remove ${removing.name}?` : 'Remove test?'}
        description="This is only possible while no scores use it."
        confirmLabel="Remove"
        destructive
        pending={removeMutation.isPending}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
        onConfirm={() => removeMutation.mutate()}
      />
      {!ready && year ? (
        <p className="text-sm text-muted-foreground">
          Record scores stays closed until the weights reach 100.{' '}
          <Link className="text-foreground underline" to={schoolPath('/marks')}>
            Open the mark book
          </Link>
        </p>
      ) : null}
    </div>
  )
}

function TestDialog({
  yearId,
  component,
  types,
  nextOrder,
  open,
  onOpenChange,
}: {
  yearId: string
  component: AssessmentComponent | null
  types: TestType[]
  nextOrder: number
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const locked = Boolean(component?.has_scores)
  const form = useForm<TestValues>({
    resolver: zodResolver(testSchema),
    defaultValues: testValues(component),
  })
  const mutation = useMutation({
    mutationFn: (values: TestValues) => {
      const input = {
        name: values.name.trim(),
        test_type_id: values.testTypeId,
        weight: Number(values.weight),
        max_score: Number(values.maxScore),
        sort_order: component?.sort_order ?? nextOrder,
      }
      return component ? updateComponent(component.id, input) : createComponent(yearId, input)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'scheme', schoolSlug, yearId] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(testValues(component))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, component, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={component ? 'Edit test' : 'New test'}
      description={
        locked
          ? 'Scores already use this test, so the weight and maximum stay.'
          : 'Weight is this test’s share of 100.'
      }
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save test"
      formId="academic-test-form"
      size="sm"
    >
      <form
        id="academic-test-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          const weight = Number(values.weight)
          const maxScore = Number(values.maxScore)
          if (!Number.isInteger(weight) || weight < 1 || weight > 100) {
            form.setError('weight', { message: 'Enter a whole number from 1 to 100' })
            return
          }
          if (!Number.isInteger(maxScore) || maxScore < 1) {
            form.setError('maxScore', { message: 'Enter a whole number of at least 1' })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Name" htmlFor="test-name" error={form.formState.errors.name?.message}>
          <Input id="test-name" {...form.register('name')} />
        </Field>
        <Field label="Type" htmlFor="test-type" error={form.formState.errors.testTypeId?.message}>
          <Select
            id="test-type"
            value={form.watch('testTypeId')}
            onValueChange={(value) => form.setValue('testTypeId', value, { shouldValidate: true })}
            placeholder="Choose a type"
            invalid={Boolean(form.formState.errors.testTypeId)}
            options={types.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field label="Weight" htmlFor="test-weight" error={form.formState.errors.weight?.message}>
          <Input id="test-weight" inputMode="numeric" disabled={locked} {...form.register('weight')} />
        </Field>
        <Field label="Maximum score" htmlFor="test-max" error={form.formState.errors.maxScore?.message}>
          <Input id="test-max" inputMode="numeric" disabled={locked} {...form.register('maxScore')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function TypeDialog({
  testType,
  open,
  onOpenChange,
}: {
  testType: TestType | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const form = useForm<TypeValues>({
    resolver: zodResolver(typeSchema),
    defaultValues: { name: testType?.name ?? '' },
  })
  const mutation = useMutation({
    mutationFn: (values: TypeValues) =>
      testType ? updateTestType(testType.id, values.name.trim()) : createTestType(values.name.trim()),
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'test-types', schoolSlug] })
      await queryClient.invalidateQueries({ queryKey: ['school', 'scheme', schoolSlug] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ name: testType?.name ?? '' })
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, testType, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={testType ? 'Rename type' : 'New type'}
      description="A type can be used on tests in any year."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save type"
      formId="test-type-form"
      size="sm"
    >
      <form id="test-type-form" className="flex flex-col gap-4" onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <Field label="Name" htmlFor="type-name" error={form.formState.errors.name?.message}>
          <Input id="type-name" {...form.register('name')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function testValues(component: AssessmentComponent | null): TestValues {
  return {
    name: component?.name ?? '',
    testTypeId: component?.test_type_id ?? '',
    weight: component ? String(component.weight) : '',
    maxScore: component ? String(component.max_score) : '',
  }
}

function toneFor(typeId: string | null, types: TestType[]) {
  const index = types.findIndex((item) => item.id === typeId)
  return TYPE_TONES[(index < 0 ? 0 : index) % TYPE_TONES.length]
}
