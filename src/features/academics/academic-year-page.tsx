import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { Field } from '@/components/field'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  fetchAcademicYear,
  fetchAcademics,
  getErrorMessage,
  setCurrentAcademicYear,
  setCurrentTerm,
  setTermLocked,
  updateTermDates,
  type AcademicTerm,
  type AcademicYear,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

import { formatRange, termDateError } from './dates'
import { YearDialog } from './year-dialog'

const termSchema = z.object({
  startsOn: z.string(),
  endsOn: z.string(),
})

type TermValues = z.infer<typeof termSchema>

export function AcademicYearPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const { yearId = '' } = useParams()
  const schoolSlug = resolveSchoolSlug()
  const [editing, setEditing] = useState(false)
  const canManage = canOpenPage(user, 'academics')
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug, 'year', yearId],
    queryFn: () => fetchAcademicYear(yearId),
    enabled: Boolean(token && schoolSlug && yearId && canManage),
  })
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const queryClient = useQueryClient()
  const currentYearMutation = useMutation({
    meta: { success: 'Current year updated' },
    mutationFn: () => setCurrentAcademicYear(yearId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] }),
  })

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  const detail = yearQuery.data
  const year = detail?.year

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to={schoolPath('/academics')} className="text-sm text-muted-foreground hover:underline">
        Academics
      </Link>
      {yearQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {yearQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Academic year is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(yearQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => yearQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {year && detail ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-muted px-4 py-3">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-[560] tracking-tight">{year.name}</h1>
                {year.is_current ? <Badge variant="secondary">Current</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{formatRange(year.starts_on, year.ends_on)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {year.is_current ? null : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={currentYearMutation.isPending}
                  onClick={() => currentYearMutation.mutate()}
                >
                  {currentYearMutation.isPending ? 'Working…' : 'Make current'}
                </Button>
              )}
              <Button type="button" onClick={() => setEditing(true)}>
                Edit
              </Button>
            </div>
          </div>
          {currentYearMutation.isError ? (
            <p className="text-sm text-destructive" role="alert">
              {getErrorMessage(currentYearMutation.error)}
            </p>
          ) : null}
          <TermsSection year={year} terms={detail.terms} />
          <Link
            to={schoolPath('/marks/tests')}
            className="rounded-xl border px-4 py-4 transition-colors hover:bg-muted"
          >
            <p className="font-medium">Setup tests</p>
            <p className="mt-1 text-sm text-muted-foreground">
              This year’s tests, weights, and maximum scores.
            </p>
          </Link>
          <YearDialog
            year={year}
            years={academicsQuery.data?.years ?? [year]}
            terms={detail.terms}
            open={editing}
            onOpenChange={setEditing}
          />
        </>
      ) : null}
    </div>
  )
}

function TermsSection({ year, terms }: { year: AcademicYear; terms: AcademicTerm[] }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<AcademicTerm | null>(null)
  const currentMutation = useMutation({
    meta: { success: 'Current term updated' },
    mutationFn: setCurrentTerm,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] }),
  })
  const lockMutation = useMutation({
    meta: { success: 'Term lock updated' },
    mutationFn: ({ termId, locked }: { termId: string; locked: boolean }) => setTermLocked(termId, locked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] }),
  })

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-medium">Terms</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Dates must sit inside {formatRange(year.starts_on, year.ends_on)}, in term order, without overlapping.
        </p>
      </div>
      {currentMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(currentMutation.error)}
        </p>
      ) : null}
      {lockMutation.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(lockMutation.error)}
        </p>
      ) : null}
      <div className="overflow-hidden rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/60 hover:bg-muted/60">
              <TableHead>Term</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {terms.map((term) => (
              <TableRow key={term.id}>
                <TableCell className="font-medium">{term.name}</TableCell>
                <TableCell>{formatRange(term.starts_on, term.ends_on)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {term.is_current ? <Badge variant="secondary">Current</Badge> : null}
                    {term.is_locked ? <Badge variant="outline">Locked</Badge> : null}
                    {!term.is_current && !term.is_locked ? (
                      <span className="text-sm text-muted-foreground">Open</span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    {term.is_current ? null : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={currentMutation.isPending || !term.starts_on || !term.ends_on}
                        onClick={() => currentMutation.mutate(term.id)}
                      >
                        {currentMutation.isPending && currentMutation.variables === term.id ? 'Working…' : 'Make current'}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={lockMutation.isPending}
                      onClick={() => lockMutation.mutate({ termId: term.id, locked: !term.is_locked })}
                    >
                      {term.is_locked ? 'Unlock' : 'Lock term'}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditing(term)}>
                      Edit dates
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <TermDialog
        year={year}
        terms={terms}
        term={editing}
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      />
    </section>
  )
}

function TermDialog({
  year,
  terms,
  term,
  open,
  onOpenChange,
}: {
  year: AcademicYear
  terms: AcademicTerm[]
  term: AcademicTerm | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<TermValues>({
    resolver: zodResolver(termSchema),
    defaultValues: { startsOn: term?.starts_on ?? '', endsOn: term?.ends_on ?? '' },
  })
  const mutation = useMutation({
    meta: { success: 'Term dates saved' },
    mutationFn: (values: TermValues) => {
      if (!term) return Promise.resolve(null)
      return updateTermDates(term.id, {
        starts_on: values.startsOn || null,
        ends_on: values.endsOn || null,
      })
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'academics'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset({ startsOn: term?.starts_on ?? '', endsOn: term?.ends_on ?? '' })
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, term, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={term ? `${term.name} dates` : 'Term dates'}
      description={`Inside ${formatRange(year.starts_on, year.ends_on)}. Leave both empty to clear them.`}
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save dates"
      formId="term-dates-form"
      size="sm"
    >
      <form
        id="term-dates-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          if (!term) return
          const message = termDateError(values.startsOn, values.endsOn, year, terms, term.id)
          if (message) {
            form.setError('endsOn', { message })
            return
          }
          mutation.mutate(values)
        })}
      >
        <Field label="Starts" htmlFor="term-starts" error={form.formState.errors.startsOn?.message}>
          <Input id="term-starts" type="date" {...form.register('startsOn')} />
        </Field>
        <Field label="Ends" htmlFor="term-ends" error={form.formState.errors.endsOn?.message}>
          <Input id="term-ends" type="date" {...form.register('endsOn')} />
        </Field>
      </form>
    </AppDialog>
  )
}
