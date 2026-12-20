import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'

import { ClassChip } from '@/components/class-chip'
import { ExportButton } from '@/components/export-button'
import { PageControls } from '@/components/page-controls'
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
import {
  TRANSACTION_PAGE_SIZE,
  exportTransactions,
  fetchTransactions,
  getErrorMessage,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { formatDate } from '../academics/dates'
import { formatCedis } from './money'

export function TransactionsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const classId = params.get('class') ?? ''
  const feeName = params.get('fee') ?? ''
  const method = params.get('method') ?? ''
  const dateFrom = params.get('from') ?? ''
  const dateTo = params.get('to') ?? ''
  const [draft, setDraft] = useState(q)
  const canRead = canOpenPage(user, 'fee_transactions')
  const { yearId } = useViewingYear()
  const transactionsQuery = useQuery({
    queryKey: [
      'school',
      'fees',
      'transactions',
      schoolSlug,
      page,
      q,
      classId,
      feeName,
      method,
      dateFrom,
      dateTo,
      yearId,
    ],
    queryFn: () =>
      fetchTransactions(page, q, classId, feeName, method, dateFrom, dateTo, yearId),
    enabled: Boolean(token && schoolSlug && canRead),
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

  const screen = transactionsQuery.data

  return (
    <div className="flex w-full flex-col gap-4">
      <Link to={schoolPath('/fees/bills')} className="text-sm text-muted-foreground hover:underline">
        Fees collection
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Fee transactions</h1>
          {screen?.year_name ? (
            <p className="mt-1 text-sm text-muted-foreground">{screen.year_name}</p>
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
          <ExportButton
            onExport={() =>
              exportTransactions(q, classId, feeName, method, dateFrom, dateTo, yearId)
            }
          />
        </div>
      </div>
      {transactionsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {transactionsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Transactions are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(transactionsQuery.error)}</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {screen ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Summary label="Collected" value={formatCedis(screen.collected)} />
            <Summary label="Discounted" value={formatCedis(screen.discounted)} />
            <Summary label="Transactions" value={String(screen.total)} />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              From
              <Input
                type="date"
                value={dateFrom}
                onChange={(event) => setFilter('from', event.target.value)}
                className="w-40"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-muted-foreground">
              To
              <Input
                type="date"
                value={dateTo}
                onChange={(event) => setFilter('to', event.target.value)}
                className="w-40"
              />
            </label>
            {dateFrom || dateTo ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const updated = new URLSearchParams(params)
                  updated.delete('from')
                  updated.delete('to')
                  updated.set('page', '1')
                  setParams(updated)
                }}
              >
                Clear dates
              </Button>
            ) : null}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <ClassChip label="All" active={!classId} onClick={() => setFilter('class', '')} />
            {screen.classes.map((item) => (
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
            <ClassChip label="All fees" active={!feeName} onClick={() => setFilter('fee', '')} />
            {screen.fee_names.map((name) => (
              <ClassChip
                key={name}
                label={name}
                active={feeName === name}
                onClick={() => setFilter('fee', name)}
              />
            ))}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            <ClassChip label="All methods" active={!method} onClick={() => setFilter('method', '')} />
            <ClassChip label="Cash" active={method === 'CASH'} onClick={() => setFilter('method', 'CASH')} />
            <ClassChip label="Bank" active={method === 'BANK'} onClick={() => setFilter('method', 'BANK')} />
            <ClassChip label="Discount" active={method === 'DISCOUNT'} onClick={() => setFilter('method', 'DISCOUNT')} />
          </div>
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead>Date</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {screen.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-muted-foreground">
                      {q || classId || feeName || method || dateFrom || dateTo
                        ? 'No transaction matches this search.'
                        : 'No payments recorded this year.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  screen.items.map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => navigate(schoolPath(`/fees/bills/${item.bill_id}`))}
                    >
                      <TableCell>{formatDate(item.paid_on)}</TableCell>
                      <TableCell>{item.admission_number}</TableCell>
                      <TableCell className="font-medium text-primary">{item.student_name}</TableCell>
                      <TableCell>{item.placement ?? 'Not placed'}</TableCell>
                      <TableCell>
                        {item.fee_name || '—'}
                        {item.note ? <p className="text-xs text-muted-foreground">{item.note}</p> : null}
                      </TableCell>
                      <TableCell>
                        {item.kind === 'DISCOUNT' ? 'Discount' : item.method === 'CASH' ? 'Cash' : 'Bank'}
                      </TableCell>
                      <TableCell>{item.receipt_number ?? '—'}</TableCell>
                      <TableCell className="font-medium">{formatCedis(item.amount)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="border-t px-4 py-3">
              <PageControls
                page={screen.page}
                pageSize={TRANSACTION_PAGE_SIZE}
                total={screen.total}
                onPage={setPage}
              />
            </div>
          </div>
        </>
      ) : null}
    </div>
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
