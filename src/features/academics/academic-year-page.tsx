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
  const canManage = user?.role === 'PROPRIETOR' || user?.role === 'HEADMASTER'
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl leading-tight font-[560] tracking-tight">{year.name}</h1>
                {year.is_current ? <Badge variant="secondary">Current</Badge> : null}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{formatRange(year.starts_on, year.ends_on)}</p>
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
                Edit year
              </Button>
            </div>
          </div>
          {currentYearMutation.isError ? (
            <p className="text-sm text-destructive" role="alert">
              {getErrorMessage(currentYearMutation.error)}
            </p>
          ) : null}
          <TermsSection year={year} terms={detail.terms} />
          <Card>
            <CardHeader>
              <CardTitle>Academic tests</CardTitle>
              <CardDescription>
                This year’s tests, weights, and maximum scores are set under Scores.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link to={schoolPath('/marks/tests')}>Open academic tests</Link>
              </Button>
            </CardContent>
          </Card>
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
    mutationFn: setCurrentTerm,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] }),
  })
  const lockMutation = useMutation({
    mutationFn: ({ termId, locked }: { termId: string; locked: boolean }) => setTermLocked(termId, locked),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school', 'academics'] }),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Terms</CardTitle>
        <CardDescription>
          Dates must sit inside {formatRange(year.starts_on, year.ends_on)}, in term order, without overlapping.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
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
        {terms.map((term) => (
          <div
            key={term.id}
            className="flex flex-col gap-3 border-b pb-4 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{term.name}</p>
                {term.is_current ? <Badge variant="secondary">Current</Badge> : null}
                {term.is_locked ? <Badge variant="outline">Locked</Badge> : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{formatRange(term.starts_on, term.ends_on)}</p>
            </div>
            <div className="flex gap-2">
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
          </div>
        ))}
      </CardContent>
      <TermDialog
        year={year}
        terms={terms}
        term={editing}
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      />
    </Card>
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
