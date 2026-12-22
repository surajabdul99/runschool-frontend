import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
import { PageControls } from '@/components/page-controls'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useViewingYear } from '@/hooks/use-viewing-year'
import { BILL_PAGE_SIZE, exportBills, fetchBills, generateBills, getErrorMessage, type GenerateBillsResult } from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { formatCedis } from './money'

export function BillsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const classId = params.get('class') ?? ''
  const status = params.get('status') ?? ''
  const [draft, setDraft] = useState(q)
  const canRead = canOpenPage(user, 'fee_billing')
  const { yearId, isCurrentYear } = useViewingYear()
  const queryClient = useQueryClient()
  const billsQuery = useQuery({
    queryKey: ['school', 'fees', 'bills', schoolSlug, page, q, classId, status, yearId],
    queryFn: () => fetchBills(page, q, classId, status, yearId),
    enabled: Boolean(token && schoolSlug && canRead),
  })
  const generateMutation = useMutation({
    meta: { success: 'Bills generated' },
    mutationFn: generateBills,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'fees', 'bills'] }),
  })

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft.trim() === q) return
      const updated = new URLSearchParams(params)
      if (draft.trim()) updated.set('q', draft.trim())
      else updated.delete('q')
      updated.set('page', '1')
      setParams(updated)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, params, setParams])

  if (!canRead) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  function setFilter(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    updated.set('page', '1')
    setParams(updated)
  }

  const bills = billsQuery.data
  const result = generateMutation.data

  return (
    <div className="flex w-full flex-col gap-4">
      {user?.role === 'PROPRIETOR' ? (
        <Link to={schoolPath('/fees')} className="text-sm text-muted-foreground hover:underline">
          Fee setup
        </Link>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Fees collection</h1>
          {bills?.year_name ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {bills.year_name}
              {bills.current_term ? ` · Term ${bills.current_term}` : ''}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search students"
            aria-label="Search students"
            className="w-56"
          />
          <ExportButton onExport={() => exportBills(q, classId, status, yearId)} />
          {isCurrentYear ? (
            <Button type="button" disabled={generateMutation.isPending} onClick={() => generateMutation.mutate()}>
              {generateMutation.isPending ? 'Updating…' : 'Update bills'}
            </Button>
          ) : null}
        </div>
      </div>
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
            <Summary label="To collect now" value={formatCedis(bills.to_collect_now)} />
            <Summary label="Students to collect from" value={String(bills.pupils_to_collect)} />
            <Summary label="Still to pay this year" value={formatCedis(bills.still_to_pay)} />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <ClassChip label="All" active={!classId} onClick={() => setFilter('class', '')} />
            {bills.classes.map((item) => (
              <ClassChip
                key={item.class_id}
                label={`${item.name} (${item.count})`}
                active={classId === item.class_id}
                disabled={item.count === 0}
                onClick={() => setFilter('class', item.class_id)}
              />
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <ClassChip label="All bills" active={!status} onClick={() => setFilter('status', '')} />
            <ClassChip label="To collect now" active={status === 'due'} onClick={() => setFilter('status', 'due')} />
            <ClassChip label="Paid" active={status === 'paid'} onClick={() => setFilter('status', 'paid')} />
          </div>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>To collect now</TableHead>
                  <TableHead>Still to pay this year</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground">
                      {q || classId || status
                        ? 'No bill matches this search.'
                        : 'No bills yet. Update bills for students placed this year.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  bills.items.map((bill) => (
                    <TableRow
                      key={bill.id}
                      className="cursor-pointer"
                      onClick={() => navigate(schoolPath(`/fees/bills/${bill.id}`))}
                    >
                      <TableCell>{bill.admission_number}</TableCell>
                      <TableCell className="font-medium text-primary">{bill.student_name}</TableCell>
                      <TableCell>{bill.placement ?? 'Not placed'}</TableCell>
                      <TableCell className="font-medium">{formatCedis(bill.due_now)}</TableCell>
                      <TableCell>{formatCedis(bill.balance)}</TableCell>
                      <TableCell>
                        <CollectTag dueNow={bill.due_now} balance={bill.balance} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="border-t px-4 py-3">
              <PageControls page={bills.page} pageSize={BILL_PAGE_SIZE} total={bills.total} onPage={setPage} />
            </div>
          </div>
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

function StatusTag({ tone, label }: { tone: 'now' | 'paid' | 'later'; label: string }) {
  const tones = {
    now: 'border-transparent bg-amber-500/15 text-amber-800 dark:text-amber-300',
    paid: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    later: 'border-transparent bg-muted text-muted-foreground',
  }
  return (
    <Badge variant="outline" className={tones[tone]}>
      {label}
    </Badge>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle>{value}</CardTitle>
      </CardHeader>
    </Card>
  )
}
