import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { Badge } from '@/components/ui/badge'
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
  createPayment,
  deletePayment,
  fetchBill,
  getErrorMessage,
  type BillLineView,
  type PaymentMethod,
  type PaymentRecord,
} from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { formatDate } from '../academics/dates'
import { cedisToPesewas, formatCedis } from './money'

const methods = ['CASH', 'BANK'] as const satisfies readonly PaymentMethod[]

const paymentSchema = z.object({
  feeName: z.string().min(1, 'Choose a fee'),
  amount: z.string().trim().min(1, 'Enter an amount'),
  method: z.enum(methods),
  paidOn: z.string().min(1, 'Choose a date'),
  note: z.string().max(200, 'Use 200 characters or fewer'),
})

type PaymentValues = z.infer<typeof paymentSchema>

export function BillDetailPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const { billId = '' } = useParams()
  const schoolSlug = resolveSchoolSlug()
  const [paying, setPaying] = useState(false)
  const [removing, setRemoving] = useState<PaymentRecord | null>(null)
  const canRead = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const queryClient = useQueryClient()
  const billQuery = useQuery({
    queryKey: ['school', 'fees', 'bills', schoolSlug, billId],
    queryFn: () => fetchBill(billId),
    enabled: Boolean(token && schoolSlug && billId && canRead),
  })
  const removeMutation = useMutation({
    mutationFn: (payment: PaymentRecord) => deletePayment(billId, payment.id),
    onSuccess: async () => {
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: ['school', 'fees', 'bills'] })
    },
  })

  if (!canRead) return <Navigate to={schoolPath('/dashboard')} replace />

  const bill = billQuery.data

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to={schoolPath('/fees/bills')} className="text-sm text-muted-foreground hover:underline">
        Fee Billing
      </Link>
      {billQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {billQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Bill is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(billQuery.error)}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {bill ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-muted px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                {bill.student_name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-[560] tracking-tight">{bill.student_name}</h1>
                <p className="truncate text-sm text-muted-foreground">
                  {bill.admission_number} • {bill.year_name}
                </p>
              </div>
            </div>
            <Button type="button" disabled={bill.balance === 0} onClick={() => setPaying(true)}>
              Collect Fee
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Summary
              label="Current term"
              value={`Term ${bill.current_term}`}
              hint={`${formatCedis(termRemaining(bill.lines, bill.current_term))} still to pay this term`}
              tag="Current"
            />
            <Summary
              label="To collect now"
              value={formatCedis(bill.due_now)}
              hint="This term, plus anything still owed from an earlier term"
            />
            <Summary
              label="Still to pay"
              value={formatCedis(bill.balance)}
              hint={bill.later > 0 ? `${formatCedis(bill.later)} is for a later term` : 'Nothing is waiting in a later term'}
            />
          </div>
          <TermCharges lines={bill.lines} currentTerm={bill.current_term} />
          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
              <CardDescription>Paid {formatCedis(bill.paid)} of {formatCedis(bill.total)}.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {bill.payments.length === 0 ? <p className="text-sm text-muted-foreground">No payments yet.</p> : null}
              {bill.payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between gap-3 border-b pb-4 last:border-b-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium">{formatCedis(payment.amount)}</p>
                    <p className="text-sm text-muted-foreground">
                      {payment.fee_name} · {payment.method === 'CASH' ? 'Cash' : 'Bank'} · {formatDate(payment.paid_on)}
                      {payment.note ? ` · ${payment.note}` : ''}
                    </p>
                  </div>
                  <Button type="button" variant="outline" onClick={() => setRemoving(payment)}>
                    Remove
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
          <PaymentDialog billId={bill.id} lines={bill.lines} open={paying} onOpenChange={setPaying} />
          <ConfirmDialog
            open={removing !== null}
            title="Remove this payment?"
            description="The amount goes back onto that fee."
            confirmLabel="Remove"
            destructive
            pending={removeMutation.isPending}
            error={removeMutation.isError ? getErrorMessage(removeMutation.error) : undefined}
            onConfirm={() => removing && removeMutation.mutate(removing)}
            onOpenChange={(open) => !open && setRemoving(null)}
          />
        </>
      ) : null}
    </div>
  )
}

function TermCharges({ lines, currentTerm }: { lines: BillLineView[]; currentTerm: number }) {
  const terms = [...new Set(lines.map((line) => line.term_sequence))].sort((left, right) => left - right)
  const firstUnpaid = terms.find((term) => lines.some((line) => line.term_sequence === term && line.balance > 0))
  const [chosen, setChosen] = useState<number | null>(null)
  const active =
    chosen !== null && terms.includes(chosen)
      ? chosen
      : terms.includes(currentTerm)
        ? currentTerm
        : (firstUnpaid ?? terms[0])
  const termLines = lines.filter((line) => line.term_sequence === active)
  const charged = termLines.reduce((sum, line) => sum + line.amount, 0)
  const balance = termLines.reduce((sum, line) => sum + line.balance, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Charges</CardTitle>
        <CardDescription>Open a term to see its fees and what is still to pay.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {terms.length === 0 ? (
          <p className="text-sm text-muted-foreground">This pupil has no charges for the year.</p>
        ) : (
          <>
            <div role="tablist" aria-label="Terms" className="flex flex-col gap-1 rounded-lg bg-muted p-1 sm:flex-row">
              {terms.map((term) => {
                const left = lines
                  .filter((line) => line.term_sequence === term)
                  .reduce((sum, line) => sum + line.balance, 0)
                const selected = term === active
                return (
                  <button
                    key={term}
                    type="button"
                    role="tab"
                    id={`term-tab-${term}`}
                    aria-selected={selected}
                    aria-controls={`term-panel-${term}`}
                    className={cn(
                      'cursor-pointer rounded-md px-3 py-2 text-left transition-colors sm:flex-1',
                      selected ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground',
                    )}
                    onClick={() => setChosen(term)}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">Term {term}</span>
                      <TermTag term={term} currentTerm={currentTerm} remaining={left} />
                    </span>
                    <span className="mt-1 block text-xs">{left === 0 ? 'Paid' : `${formatCedis(left)} still to pay`}</span>
                  </button>
                )
              })}
            </div>
            <div role="tabpanel" id={`term-panel-${active}`} aria-labelledby={`term-tab-${active}`} className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Charged {formatCedis(charged)} · Still to pay {formatCedis(balance)}
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fee</TableHead>
                    <TableHead>Charged</TableHead>
                    <TableHead>Still to pay</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {termLines.map((line) => (
                    <TableRow key={`${line.fee_name}-${line.term_sequence}`}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{line.fee_name}</p>
                          <FeeTag line={line} />
                          {line.balance === 0 ? <StatusTag tone="paid" label="Paid" /> : null}
                        </div>
                      </TableCell>
                      <TableCell>{formatCedis(line.amount)}</TableCell>
                      <TableCell>{formatCedis(line.balance)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

function termRemaining(lines: BillLineView[], term: number) {
  return lines.filter((line) => line.term_sequence === term).reduce((sum, line) => sum + line.balance, 0)
}

function FeeTag({ line }: { line: BillLineView }) {
  if (line.cadence === 'YEARLY') return <StatusTag tone="year" label="For the year" />
  const count =
    line.cadence === 'DAILY' && line.period_count > 1
      ? `${line.period_count} days`
      : line.cadence === 'WEEKLY' && line.period_count > 1
        ? `${line.period_count} weeks`
        : line.cadence === 'MONTHLY' && line.period_count > 1
          ? `${line.period_count} months`
          : null
  return <StatusTag tone="term" label={count ? `This term · ${count}` : 'This term'} />
}

function TermTag({ term, currentTerm, remaining }: { term: number; currentTerm: number; remaining: number }) {
  if (term === currentTerm) return <StatusTag tone="current" label="Current" />
  if (remaining === 0) return <StatusTag tone="paid" label="Paid" />
  if (term < currentTerm) return <StatusTag tone="earlier" label="Earlier" />
  return <StatusTag tone="later" label="Later" />
}

function StatusTag({ tone, label }: { tone: 'current' | 'year' | 'term' | 'paid' | 'earlier' | 'later'; label: string }) {
  const tones = {
    current: 'border-transparent bg-primary/15 text-primary',
    year: 'border-transparent bg-violet-500/15 text-violet-700 dark:text-violet-300',
    term: 'border-transparent bg-sky-500/15 text-sky-800 dark:text-sky-300',
    paid: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    earlier: 'border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300',
    later: 'border-transparent bg-muted text-muted-foreground',
  }
  return (
    <Badge variant="outline" className={tones[tone]}>
      {label}
    </Badge>
  )
}

function Summary({ label, value, hint, tag }: { label: string; value: string; hint: string; tag?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-2">
          {label}
          {tag ? <StatusTag tone="current" label={tag} /> : null}
        </CardDescription>
        <CardTitle>{value}</CardTitle>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </CardHeader>
    </Card>
  )
}

function PaymentDialog({
  billId,
  lines,
  open,
  onOpenChange,
}: {
  billId: string
  lines: BillLineView[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const balances = new Map<string, number>()
  for (const line of lines) balances.set(line.fee_name, (balances.get(line.fee_name) ?? 0) + line.balance)
  const feeOptions = [...balances.entries()]
    .filter(([, balance]) => balance > 0)
    .map(([name, balance]) => ({
      value: name,
      label: `${name} · ${formatCedis(balance)} still to pay this year`,
    }))
  const form = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { feeName: '', amount: '', method: 'CASH', paidOn: '', note: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: PaymentValues) => {
      const pesewas = cedisToPesewas(values.amount)
      if (pesewas === null) {
        form.setError('amount', { message: 'Enter an amount in cedis, such as 80.00.' })
        return Promise.reject(new Error('invalid amount'))
      }
      return createPayment(billId, {
        amount: pesewas,
        method: values.method,
        paid_on: values.paidOn,
        fee_name: values.feeName,
        note: values.note.trim(),
      })
    },
    onSuccess: async () => {
      onOpenChange(false)
      form.reset({ feeName: '', amount: '', method: 'CASH', paidOn: '', note: '' })
      await queryClient.invalidateQueries({ queryKey: ['school', 'fees', 'bills'] })
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Record payment"
      description="The amount beside each fee is what is still owed for the whole year. The payment clears the oldest unpaid term of that fee first."
      error={mutation.isError && !form.formState.errors.amount ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save payment"
      formId="record-payment"
      size="sm"
    >
      <form
        id="record-payment"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <Field label="Fee" htmlFor="payment-fee" error={form.formState.errors.feeName?.message}>
          <Select
            id="payment-fee"
            value={form.watch('feeName')}
            onValueChange={(value) => form.setValue('feeName', value)}
            placeholder="Choose a fee"
            options={feeOptions}
            invalid={Boolean(form.formState.errors.feeName)}
          />
        </Field>
        <Field label="Amount (GHS)" htmlFor="payment-amount" error={form.formState.errors.amount?.message}>
          <Input id="payment-amount" inputMode="decimal" {...form.register('amount')} />
        </Field>
        <Field label="Method" htmlFor="payment-method">
          <Select
            id="payment-method"
            value={form.watch('method')}
            onValueChange={(value) => form.setValue('method', value as PaymentMethod)}
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'BANK', label: 'Bank' },
            ]}
          />
        </Field>
        <Field label="Date" htmlFor="payment-date" error={form.formState.errors.paidOn?.message}>
          <Input id="payment-date" type="date" {...form.register('paidOn')} />
        </Field>
        <Field label="Note" htmlFor="payment-note" error={form.formState.errors.note?.message}>
          <Input id="payment-note" autoComplete="off" {...form.register('note')} />
        </Field>
      </form>
    </AppDialog>
  )
}
