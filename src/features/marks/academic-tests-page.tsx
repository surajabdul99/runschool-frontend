import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { canOpenPage } from '@/lib/pages'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createComponent,
  createTestType,
  deleteComponent,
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
  const canManage = canOpenPage(user, 'academic_tests')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AssessmentComponent | null>(null)
  const [removing, setRemoving] = useState<AssessmentComponent | null>(null)
  const [creatingType, setCreatingType] = useState(false)
  const [editingType, setEditingType] = useState<TestType | null>(null)
  const { year, yearId } = useViewingYear()
  const schemeQuery = useQuery({
    queryKey: ['school', 'scheme', schoolSlug, yearId],
    queryFn: () => fetchScheme(yearId),
    enabled: Boolean(token && yearId),
  })
  const typesQuery = useQuery({
    queryKey: ['school', 'test-types', schoolSlug],
    queryFn: fetchTestTypes,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const queryClient = useQueryClient()
  const removeMutation = useMutation({
    meta: { success: 'Test removed' },
    mutationFn: () => deleteComponent(removing?.id ?? ''),
    onSuccess: async () => {
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: ['school', 'scheme', schoolSlug, yearId] })
    },
  })
  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const scheme = schemeQuery.data
  const components = scheme?.components ?? []
  const total = scheme?.weight_total ?? 0
  const ready = total === 100
  const types = typesQuery.data ?? []
  const remaining = Math.max(100 - total, 0)
  const canAddTest = Boolean(year) && types.length > 0 && remaining > 0
  const maxTotal = components.reduce((sum, item) => sum + item.max_score, 0)
  const missingType = components.some((item) => !item.test_type_id)

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Setup tests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {year
              ? `${year.name}. These tests apply to every class and every term.`
              : 'Set a current academic year before adding tests.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" onClick={() => setCreatingType(true)}>
            Add type
          </Button>
          <Button type="button" onClick={() => setCreating(true)} disabled={!canAddTest}>
            Add Test
          </Button>
        </div>
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">Test types</h2>
          {types.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add a type such as Exam before adding a test.</p>
          ) : null}
        </div>
        {typesQuery.isError ? (
          <p className="text-sm text-destructive" role="alert">
            {getErrorMessage(typesQuery.error)}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {types.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEditingType(item)}
              className="rounded-full"
            >
              <Badge variant="outline" className={TYPE_TONES[index % TYPE_TONES.length]}>
                {item.name}
              </Badge>
            </button>
          ))}
        </div>
      </section>

      {schemeQuery.isPending || typesQuery.isPending ? (
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      ) : null}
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

      {year && !schemeQuery.isPending && components.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Tests</CardTitle>
            <CardDescription>
              Tests created here are used in every class and every term. Weights must add up to 100%.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" onClick={() => setCreating(true)} disabled={!canAddTest}>
              Add Now
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {components.length > 0 ? (
        <>
          <div
            className={cn(
              'rounded-md px-4 py-3 text-sm',
              ready
                ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : total > 100
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-amber-500/10 text-amber-900 dark:text-amber-200',
            )}
          >
            {ready
              ? 'Total weightage is 100%. Scores can be recorded.'
              : total > 100
                ? `Total weightage is ${total}%. Lower or remove a test that has no scores until the total is 100%.`
                : `Total weightage is ${total}%. Add ${remaining}% more before scores can be saved.`}
            {missingType ? ' Every test needs a type.' : ''}
          </div>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead>Tests</TableHead>
                  <TableHead>Test type</TableHead>
                  <TableHead>Max score</TableHead>
                  <TableHead>Weightage</TableHead>
                  <TableHead className="w-12">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {components.map((component) => (
                  <TableRow key={component.id}>
                    <TableCell>
                      <p className="font-medium">{component.name}</p>
                      {component.has_scores ? (
                        <p className="text-xs text-muted-foreground">Scores saved · weight and maximum stay</p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {component.test_type_name ? (
                        <Badge variant="outline" className={toneFor(component.test_type_id, types)}>
                          {component.test_type_name}
                        </Badge>
                      ) : (
                        <button
                          type="button"
                          className="text-sm text-amber-800 underline dark:text-amber-300"
                          onClick={() => setEditing(component)}
                        >
                          Choose a type
                        </button>
                      )}
                    </TableCell>
                    <TableCell>{component.max_score}</TableCell>
                    <TableCell>{component.weight}%</TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${component.name}`}>
                            <Ellipsis />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setEditing(component)}>Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={component.has_scores}
                            onSelect={() => setRemoving(component)}
                          >
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell>Total</TableCell>
                  <TableCell />
                  <TableCell>{maxTotal}</TableCell>
                  <TableCell className={ready ? 'text-emerald-700 dark:text-emerald-300' : undefined}>
                    {total}%
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
          {ready ? (
            <Button type="button" className="self-start" asChild>
              <Link to={schoolPath('/marks')}>Continue to score collection</Link>
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Score collection stays closed until the total weightage is 100%.
            </p>
          )}
        </>
      ) : null}

      {year ? (
        <TestDialog
          yearId={year.id}
          component={creating ? null : editing}
          types={types}
          nextOrder={components.length}
          remaining={editing ? remaining + editing.weight : remaining}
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
    </div>
  )
}

function TestDialog({
  yearId,
  component,
  types,
  nextOrder,
  remaining,
  open,
  onOpenChange,
}: {
  yearId: string
  component: AssessmentComponent | null
  types: TestType[]
  nextOrder: number
  remaining: number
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
    meta: { success: component ? 'Test updated' : 'Test added' },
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
      title={component ? 'Edit Test' : 'Add Test'}
      description={
        locked
          ? 'Scores already use this test, so the weight and maximum stay. You can still rename it or change the type.'
          : `Applied to all terms and classes. You can use up to ${remaining}%.`
      }
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={component ? 'Save test' : 'Add Test'}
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
          if (!locked && weight > remaining) {
            form.setError('weight', { message: `Use ${remaining}% or less` })
            return
          }
          if (!Number.isInteger(maxScore) || maxScore < 1) {
            form.setError('maxScore', { message: 'Enter a whole number of at least 1' })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Test name" htmlFor="test-name" error={form.formState.errors.name?.message}>
          <Input id="test-name" {...form.register('name')} />
        </Field>
        <Field label="Test type" htmlFor="test-type" error={form.formState.errors.testTypeId?.message}>
          <Select
            id="test-type"
            value={form.watch('testTypeId')}
            onValueChange={(value) => form.setValue('testTypeId', value, { shouldValidate: true })}
            placeholder="Choose a type"
            invalid={Boolean(form.formState.errors.testTypeId)}
            options={types.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Field>
        <Field label="Weightage" htmlFor="test-weight" error={form.formState.errors.weight?.message}>
          <Input id="test-weight" inputMode="numeric" disabled={locked} {...form.register('weight')} />
        </Field>
        <Field label="Max score" htmlFor="test-max" error={form.formState.errors.maxScore?.message}>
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
    meta: { success: testType ? 'Test type updated' : 'Test type added' },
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
      title={testType ? 'Rename type' : 'Add type'}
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
