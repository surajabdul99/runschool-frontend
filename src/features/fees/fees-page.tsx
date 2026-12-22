import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
  createFeeAmount,
  createFeeType,
  deleteFeeAmount,
  fetchAcademics,
  fetchFees,
  getErrorMessage,
  updateFeeAmount,
  updateFeeType,
  type FeeAmount,
  type FeeCadence,
  type FeeType,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { cedisToPesewas, formatCedis, pesewasToCedis } from './money'

const cadences = ['DAILY', 'WEEKLY', 'MONTHLY', 'TERMLY', 'YEARLY'] as const satisfies readonly FeeCadence[]

const cadenceLabels: Record<FeeCadence, string> = {
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  MONTHLY: 'Monthly',
  TERMLY: 'Termly',
  YEARLY: 'Yearly',
}

const periodLabels: Record<FeeCadence, string> = {
  DAILY: 'Days',
  WEEKLY: 'Weeks',
  MONTHLY: 'Months',
  TERMLY: '',
  YEARLY: '',
}

const typeSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(60, 'Use 60 characters or fewer'),
  isActive: z.boolean(),
})

type TypeValues = z.infer<typeof typeSchema>

const amountSchema = z.object({
  feeTypeId: z.string().min(1, 'Choose a fee'),
  classId: z.string(),
  cadence: z.enum(cadences),
  termSequence: z.string(),
  amount: z.string().trim().min(1, 'Enter an amount'),
  term1: z.string(),
  term2: z.string(),
  term3: z.string(),
})

type AmountValues = z.infer<typeof amountSchema>

export function FeesPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canRead = canOpenPage(user, 'fee_setup')
  const { yearId, isCurrentYear } = useViewingYear()
  const canEdit = user?.role === 'PROPRIETOR' && isCurrentYear
  const feesQuery = useQuery({
    queryKey: ['school', 'fees', schoolSlug, yearId],
    queryFn: () => fetchFees(yearId),
    enabled: Boolean(token && schoolSlug && canRead),
  })

  if (!canRead) return <Navigate to={schoolPath('/dashboard')} replace />

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Fee setup</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Name each fee and set this year’s amount. A class rate replaces the rate for every class.
          </p>
        </div>
        <Button type="button" variant="outline" asChild>
          <Link to={schoolPath('/fees/bills')}>Fees collection</Link>
        </Button>
      </div>
      {feesQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {feesQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Fees are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(feesQuery.error)}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {feesQuery.data ? (
        <>
          <TypesCard types={feesQuery.data.types} canEdit={canEdit} />
          <AmountsCard
            amounts={feesQuery.data.amounts}
            types={feesQuery.data.types}
            yearName={feesQuery.data.year?.name ?? null}
            canEdit={canEdit}
          />
        </>
      ) : null}
    </div>
  )
}

function TypesCard({ types, canEdit }: { types: FeeType[]; canEdit: boolean }) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<FeeType | null>(null)

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">Fee types</h2>
          <p className="mt-1 text-sm text-muted-foreground">Names the school keeps from year to year.</p>
        </div>
        {canEdit ? (
          <Button type="button" onClick={() => setCreating(true)}>
            New fee type
          </Button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              {canEdit ? <TableHead>Action</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {types.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEdit ? 3 : 2} className="text-muted-foreground">
                  No fee types yet.
                </TableCell>
              </TableRow>
            ) : (
              types.map((feeType) => (
                <TableRow key={feeType.id}>
                  <TableCell className="font-medium">{feeType.name}</TableCell>
                  <TableCell>{feeType.is_active ? 'Active' : 'Inactive'}</TableCell>
                  {canEdit ? (
                    <TableCell>
                      <Button type="button" variant="outline" size="sm" onClick={() => setEditing(feeType)}>
                        Edit
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <TypeDialog feeType={null} open={creating} onOpenChange={setCreating} />
      <TypeDialog feeType={editing} open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} />
    </section>
  )
}

function TypeDialog({
  feeType,
  open,
  onOpenChange,
}: {
  feeType: FeeType | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<TypeValues>({
    resolver: zodResolver(typeSchema),
    defaultValues: { name: feeType?.name ?? '', isActive: feeType?.is_active ?? true },
  })
  const mutation = useMutation({
    meta: { success: feeType ? 'Fee updated' : 'Fee added' },
    mutationFn: (values: TypeValues) => {
      const input = { name: values.name.trim(), is_active: values.isActive }
      if (feeType) return updateFeeType(feeType.id, input)
      return createFeeType(input)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'fees'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ name: feeType?.name ?? '', isActive: feeType?.is_active ?? true })
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, feeType, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={feeType ? 'Edit fee type' : 'New fee type'}
      description="Tuition, feeding, bus, and the school's other charges."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={feeType ? 'Save fee type' : 'Create fee type'}
      formId={feeType ? `edit-fee-type-${feeType.id}` : 'create-fee-type'}
      size="sm"
    >
      <form
        id={feeType ? `edit-fee-type-${feeType.id}` : 'create-fee-type'}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Name" htmlFor="fee-type-name" error={form.formState.errors.name?.message}>
          <Input id="fee-type-name" autoComplete="off" {...form.register('name')} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" {...form.register('isActive')} />
          Active
        </label>
      </form>
    </AppDialog>
  )
}

function AmountsCard({
  amounts,
  types,
  yearName,
  canEdit,
}: {
  amounts: FeeAmount[]
  types: FeeType[]
  yearName: string | null
  canEdit: boolean
}) {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<FeeAmount | null>(null)
  const [removing, setRemoving] = useState<FeeAmount | null>(null)
  const queryClient = useQueryClient()
  const removeMutation = useMutation({
    meta: { success: 'Fee amount removed' },
    mutationFn: (amount: FeeAmount) => deleteFeeAmount(amount.id),
    onSuccess: async () => {
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: ['school', 'fees'] })
    },
  })

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">This year's rates</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {yearName ? `Rates for ${yearName}.` : 'Set a current academic year before adding rates.'}
          </p>
        </div>
        {canEdit && yearName ? (
          <Button type="button" onClick={() => setCreating(true)}>
            New rate
          </Button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Fee</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Cadence</TableHead>
              <TableHead>Rate</TableHead>
              {canEdit ? <TableHead>Action</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {amounts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEdit ? 5 : 4} className="text-muted-foreground">
                  No rates for this year.
                </TableCell>
              </TableRow>
            ) : (
              amounts.map((amount) => (
                <TableRow key={amount.id}>
                  <TableCell className="font-medium">{amount.fee_type_name}</TableCell>
                  <TableCell>{amount.class_name ?? 'Every class'}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{describeCadence(amount)}</Badge>
                  </TableCell>
                  <TableCell>{formatCedis(amount.amount)}</TableCell>
                  {canEdit ? (
                    <TableCell>
                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(amount)}>
                          Edit
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(amount)}>
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <AmountDialog
        amount={null}
        types={types}
        open={creating}
        onOpenChange={setCreating}
      />
      <AmountDialog
        amount={editing}
        types={types}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={removing ? `Delete the ${removing.fee_type_name} rate?` : 'Delete rate?'}
        description="Bills already generated keep the amount they were given."
        confirmLabel="Delete"
        destructive
        pending={removeMutation.isPending}
        error={removeMutation.isError ? getErrorMessage(removeMutation.error) : undefined}
        onConfirm={() => removing && removeMutation.mutate(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
      />
    </section>
  )
}

function describeCadence(amount: FeeAmount) {
  if (amount.cadence === 'YEARLY' && amount.term_sequence) return `Yearly · Term ${amount.term_sequence}`
  if (amount.cadence === 'YEARLY') return 'Yearly'
  if (amount.cadence === 'TERMLY') return 'Termly'
  const counts = amount.periods ?? []
  return `${cadenceLabels[amount.cadence]} · ${counts.join('/')}`
}

function AmountDialog({
  amount,
  types,
  open,
  onOpenChange,
}: {
  amount: FeeAmount | null
  types: FeeType[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const queryClient = useQueryClient()
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && open),
  })
  const form = useForm<AmountValues>({
    resolver: zodResolver(amountSchema),
    defaultValues: amountValues(amount),
  })
  const cadence = form.watch('cadence')
  const counted = cadence === 'DAILY' || cadence === 'WEEKLY' || cadence === 'MONTHLY'
  const mutation = useMutation({
    meta: { success: amount ? 'Fee amount updated' : 'Fee amount added' },
    mutationFn: (values: AmountValues) => {
      const pesewas = cedisToPesewas(values.amount)
      if (pesewas === null) {
        form.setError('amount', { message: 'Enter an amount in cedis, such as 80.00.' })
        return Promise.reject(new Error('invalid amount'))
      }
      const periods = counted
        ? [numberCount(values.term1), numberCount(values.term2), numberCount(values.term3)]
        : null
      const input = {
        fee_type_id: values.feeTypeId,
        class_id: values.classId && values.classId !== 'all' ? values.classId : null,
        cadence: values.cadence,
        term_sequence:
          values.cadence === 'YEARLY' && values.termSequence && values.termSequence !== '1'
            ? Number(values.termSequence)
            : null,
        periods,
        amount: pesewas,
      }
      if (amount) return updateFeeAmount(amount.id, input)
      return createFeeAmount(input)
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'fees'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(amountValues(amount))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, amount, form, mutation])

  const typeOptions = types
    .filter((item) => item.is_active || item.id === amount?.fee_type_id)
    .map((item) => ({ value: item.id, label: item.name }))

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={amount ? 'Edit rate' : 'New rate'}
      description="The rate is for one day, week, month, term, or year."
      error={mutation.isError && !form.formState.errors.amount ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel={amount ? 'Save rate' : 'Add rate'}
      formId={amount ? `edit-fee-amount-${amount.id}` : 'create-fee-amount'}
    >
      <form
        id={amount ? `edit-fee-amount-${amount.id}` : 'create-fee-amount'}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Fee" htmlFor="fee-amount-type" error={form.formState.errors.feeTypeId?.message}>
          <Select
            id="fee-amount-type"
            value={form.watch('feeTypeId')}
            invalid={Boolean(form.formState.errors.feeTypeId)}
            onValueChange={(value) => form.setValue('feeTypeId', value, { shouldValidate: true })}
            options={typeOptions}
          />
        </Field>
        <Field label="Class" htmlFor="fee-amount-class">
          <Select
            id="fee-amount-class"
            value={form.watch('classId')}
            onValueChange={(value) => form.setValue('classId', value)}
            options={[
              { value: 'all', label: 'Every class' },
              ...(academicsQuery.data?.classes ?? []).map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        </Field>
        <Field label="Cadence" htmlFor="fee-amount-cadence">
          <Select
            id="fee-amount-cadence"
            value={cadence}
            onValueChange={(value) => form.setValue('cadence', value as FeeCadence)}
            options={cadences.map((item) => ({ value: item, label: cadenceLabels[item] }))}
          />
        </Field>
        {cadence === 'YEARLY' ? (
          <Field label="Due in" htmlFor="fee-amount-term">
            <Select
              id="fee-amount-term"
              value={form.watch('termSequence')}
              onValueChange={(value) => form.setValue('termSequence', value)}
              options={[
                { value: '1', label: 'Term 1' },
                { value: '2', label: 'Term 2' },
                { value: '3', label: 'Term 3' },
              ]}
            />
          </Field>
        ) : null}
        {counted ? (
          <div className="grid grid-cols-3 gap-3">
            {(['term1', 'term2', 'term3'] as const).map((name, index) => (
              <Field key={name} label={`Term ${index + 1} ${periodLabels[cadence].toLowerCase()}`} htmlFor={`fee-${name}`}>
                <Input id={`fee-${name}`} inputMode="numeric" {...form.register(name)} />
              </Field>
            ))}
          </div>
        ) : null}
        <Field label="Rate (GHS)" htmlFor="fee-amount-cedis" error={form.formState.errors.amount?.message}>
          <Input id="fee-amount-cedis" inputMode="decimal" {...form.register('amount')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function amountValues(amount: FeeAmount | null): AmountValues {
  return {
    feeTypeId: amount?.fee_type_id ?? '',
    classId: amount?.class_id ?? 'all',
    cadence: amount?.cadence ?? 'TERMLY',
    termSequence: String(amount?.term_sequence ?? 1),
    amount: amount ? pesewasToCedis(amount.amount) : '',
    term1: String(amount?.periods?.[0] ?? ''),
    term2: String(amount?.periods?.[1] ?? ''),
    term3: String(amount?.periods?.[2] ?? ''),
  }
}

function numberCount(value: string) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) return 0
  return parsed
}
