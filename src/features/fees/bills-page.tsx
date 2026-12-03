import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useSearchParams } from 'react-router'

import { PageControls } from '@/components/page-controls'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { BILL_PAGE_SIZE, fetchBills, generateBills, getErrorMessage, type GenerateBillsResult } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { formatCedis } from './money'

export function BillsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const canRead = user?.role === 'PROPRIETOR' || user?.role === 'ACCOUNTANT'
  const queryClient = useQueryClient()
  const billsQuery = useQuery({
    queryKey: ['school', 'fees', 'bills', schoolSlug, page],
    queryFn: () => fetchBills(page),
    enabled: Boolean(token && schoolSlug && canRead),
  })
  const generateMutation = useMutation({
    mutationFn: generateBills,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'fees', 'bills'] }),
  })

  if (!canRead) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  const bills = billsQuery.data
  const result = generateMutation.data

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to={schoolPath('/fees')} className="text-sm text-muted-foreground hover:underline">
        Fee Setup
      </Link>
      <PageHeader
        title="Fee Billing"
        action={
          <Button type="button" disabled={generateMutation.isPending} onClick={() => generateMutation.mutate()}>
            {generateMutation.isPending ? 'Updating…' : 'Update bills'}
          </Button>
        }
      />
      {bills?.year_name ? (
        <p className="text-sm text-muted-foreground">
          {bills.year_name}
          {bills.current_term ? ` · Term ${bills.current_term} is current` : ''}. To collect now is this term and any
          earlier amount still owed.
        </p>
      ) : null}
      {result ? <p className="text-sm text-muted-foreground">{generateSummary(result)}</p> : null}
      {generateMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(generateMutation.error)}
        </p>
      ) : null}
      {billsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {billsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Bills are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(billsQuery.error)}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {bills ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Summary
              label="Current term"
              value={bills.current_term ? `Term ${bills.current_term}` : 'Not set'}
              hint={bills.year_name ?? 'Set a current academic year first'}
              tag={bills.current_term ? 'Current' : undefined}
            />
            <Summary
              label="To collect now"
              value={formatCedis(bills.to_collect_now)}
              hint={
                bills.pupils_to_collect === 1
                  ? '1 pupil to collect from'
                  : `${bills.pupils_to_collect} pupils to collect from`
              }
            />
            <Summary
              label="Still to pay this year"
              value={formatCedis(bills.still_to_pay)}
              hint="Includes later terms"
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Pupils</CardTitle>
              <CardDescription>Open a pupil to record a payment for one fee.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 px-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Pupil</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>To collect now</TableHead>
                    <TableHead>Still to pay this year</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bills.items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">
                        No bills yet. Update bills for pupils placed this year.
                      </TableCell>
                    </TableRow>
                  ) : (
                    bills.items.map((bill) => (
                      <TableRow key={bill.id}>
                        <TableCell>
                          <Link to={schoolPath(`/fees/bills/${bill.id}`)} className="font-medium hover:underline">
                            {bill.student_name}
                          </Link>
                          <p className="text-sm text-muted-foreground">{bill.admission_number}</p>
                        </TableCell>
                        <TableCell>{bill.placement ?? 'Not placed'}</TableCell>
                        <TableCell>
                          <p className="font-medium">{formatCedis(bill.due_now)}</p>
                          <CollectTag dueNow={bill.due_now} balance={bill.balance} />
                        </TableCell>
                        <TableCell>{formatCedis(bill.balance)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <div className="px-6">
                <PageControls page={bills.page} pageSize={BILL_PAGE_SIZE} total={bills.total} onPage={setPage} />
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}

function generateSummary(result: GenerateBillsResult) {
  const parts = [
    result.created ? `${result.created} new` : '',
    result.refreshed ? `${result.refreshed} updated` : '',
    result.skipped ? `${result.skipped} already up to date` : '',
  ].filter(Boolean)
  return parts.length ? `${parts.join(', ')}.` : 'Bills are already up to date.'
}

function CollectTag({ dueNow, balance }: { dueNow: number; balance: number }) {
  if (balance === 0) return <StatusTag tone="paid" label="Paid" />
  if (dueNow > 0) return <StatusTag tone="now" label="To collect now" />
  return <StatusTag tone="later" label="Later this year" />
}

function StatusTag({ tone, label }: { tone: 'current' | 'now' | 'paid' | 'later'; label: string }) {
  const tones = {
    current: 'border-transparent bg-primary/15 text-primary',
    now: 'border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300',
    paid: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    later: 'border-transparent bg-muted text-muted-foreground',
  }
  return (
    <Badge variant="outline" className={`mt-1 ${tones[tone]}`}>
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
