import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useSearchParams } from 'react-router'

import { AppDialog } from '@/components/app-dialog'
import { ClassChip } from '@/components/class-chip'
import { Field } from '@/components/field'
import { PageControls } from '@/components/page-controls'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  STUDENT_PAGE_SIZE,
  fetchAcademics,
  fetchPromotionSummary,
  fetchPromotions,
  getErrorMessage,
  promoteStudents,
} from '@/lib/api'
import { canOpenPage } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

const statusFilters = [
  { id: 'unpromoted', label: 'Unpromoted' },
  { id: 'promoted', label: 'Promoted' },
  { id: '', label: 'All' },
] as const

export function PromotionsPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const canManage = canOpenPage(user, 'promotions')
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const status = params.get('status') ?? 'unpromoted'
  const statusFilter = status === 'all' ? '' : status
  const fromYearId = params.get('from') ?? ''
  const toYearId = params.get('to') ?? ''
  const fromClassId = params.get('class') ?? ''
  const [draft, setDraft] = useState(q)
  const [toClassId, setToClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const summaryQuery = useQuery({
    queryKey: ['school', 'promotions', schoolSlug, 'summary'],
    queryFn: fetchPromotionSummary,
    enabled: Boolean(token && schoolSlug && canManage),
  })
  const years = academicsQuery.data?.years ?? []
  const classes = academicsQuery.data?.classes ?? []
  const currentYear = years.find((year) => year.is_current)
  const defaultFrom = summaryQuery.data?.from_year_id ?? currentYear?.id ?? ''
  const defaultTo = summaryQuery.data?.to_year_id ?? ''
  const activeFrom = fromYearId || defaultFrom
  const laterYears = years.filter((year) => {
    const fromYear = years.find((item) => item.id === activeFrom)
    return fromYear ? year.starts_on > fromYear.starts_on : false
  })
  const activeTo = toYearId || defaultTo || laterYears[0]?.id || ''
  const activeClass = fromClassId || classes[0]?.id || ''
  const fromClass = classes.find((item) => item.id === activeClass)
  const nextClass = fromClass
    ? (classes.find((item) => item.sort_order > fromClass.sort_order) ?? fromClass)
    : classes[0]
  const destinationClassId = toClassId || nextClass?.id || ''
  const destinationClass = classes.find((item) => item.id === destinationClassId)
  const promotionsQuery = useQuery({
    queryKey: [
      'school',
      'promotions',
      schoolSlug,
      activeFrom,
      activeClass,
      activeTo,
      page,
      q,
      statusFilter,
    ],
    queryFn: () =>
      fetchPromotions({
        from_year_id: activeFrom,
        from_class_id: activeClass,
        to_year_id: activeTo,
        page,
        q,
        status: statusFilter,
      }),
    enabled: Boolean(token && activeFrom && activeClass && activeTo && canManage),
  })
  const promoteMutation = useMutation({
    meta: { success: 'Students promoted' },
    mutationFn: () =>
      promoteStudents({
        from_year_id: activeFrom,
        from_class_id: activeClass,
        to_year_id: activeTo,
        to_class_id: destinationClassId,
        section_id: sectionId || undefined,
        student_ids: selected,
      }),
    onSuccess: async () => {
      setConfirmOpen(false)
      setSelected([])
      await queryClient.invalidateQueries({ queryKey: ['school', 'promotions'] })
      await queryClient.invalidateQueries({ queryKey: ['school', 'students'] })
    },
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

  if (!canManage) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPromotionParam(key: string, value: string) {
    const updated = new URLSearchParams(params)
    if (value) updated.set(key, value)
    else updated.delete(key)
    if (key !== 'page') updated.set('page', '1')
    setSelected([])
    if (key === 'from' || key === 'class' || key === 'to') {
      setToClassId('')
      setSectionId('')
    }
    setParams(updated)
  }

  const rows = promotionsQuery.data?.items ?? []
  const selectable = rows.filter((item) => item.status === 'unpromoted').map((item) => item.student_id)
  const allSelected = selectable.length > 0 && selectable.every((id) => selected.includes(id))
  const fromYear = years.find((year) => year.id === activeFrom)
  const toYear = years.find((year) => year.id === activeTo)
  const canPromote =
    selected.length > 0 &&
    Boolean(destinationClassId) &&
    Boolean(activeTo) &&
    (!destinationClass?.sections.length || Boolean(sectionId))

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-tight font-[560] tracking-tight">Promotions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Move students from one academic year and class into a later year.
          </p>
        </div>
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search students"
          aria-label="Search students"
          className="w-56"
        />
      </div>
      {summaryQuery.data?.needs_next_year ? (
        <p className="rounded-lg border bg-muted px-4 py-3 text-sm">
          Add the next academic year before promoting students.{' '}
          <Link className="underline" to={schoolPath('/academics')}>
            Open academics
          </Link>
        </p>
      ) : null}
      <div className="grid gap-3 rounded-xl border p-4 md:grid-cols-2">
        <Field label="From year" htmlFor="promotion-from-year">
          <Select
            id="promotion-from-year"
            value={activeFrom}
            onValueChange={(value) => {
              const updated = new URLSearchParams(params)
              updated.set('from', value)
              updated.delete('to')
              updated.set('page', '1')
              setSelected([])
              setToClassId('')
              setSectionId('')
              setParams(updated)
            }}
            options={years.map((year) => ({ value: year.id, label: year.name }))}
            placeholder="Choose year"
          />
        </Field>
        <Field label="To year" htmlFor="promotion-to-year">
          <Select
            id="promotion-to-year"
            value={activeTo}
            onValueChange={(value) => setPromotionParam('to', value)}
            options={laterYears.map((year) => ({ value: year.id, label: year.name }))}
            placeholder="Choose a later year"
            disabled={laterYears.length === 0}
          />
        </Field>
        <Field label="To class" htmlFor="promotion-to-class">
          <Select
            id="promotion-to-class"
            value={destinationClassId}
            onValueChange={(value) => {
              setToClassId(value)
              setSectionId('')
            }}
            options={classes.map((item) => ({ value: item.id, label: item.name }))}
            placeholder="Choose class"
          />
        </Field>
        {destinationClass?.sections.length ? (
          <Field label="To section" htmlFor="promotion-to-section">
            <Select
              id="promotion-to-section"
              value={sectionId}
              onValueChange={setSectionId}
              options={destinationClass.sections.map((section) => ({
                value: section.id,
                label: section.label,
              }))}
              placeholder="Choose section"
            />
          </Field>
        ) : null}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {classes.map((item) => (
          <ClassChip
            key={item.id}
            label={item.name}
            active={activeClass === item.id}
            onClick={() => setPromotionParam('class', item.id)}
          />
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {statusFilters.map((item) => (
          <ClassChip
            key={item.label}
            label={item.label}
            active={status === (item.id || 'all')}
            onClick={() => setPromotionParam('status', item.id || 'all')}
          />
        ))}
      </div>
      {promotionsQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(promotionsQuery.error)}
        </p>
      ) : null}
      {promotionsQuery.isPending && activeTo ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {promotionsQuery.data ? (
        <div className="overflow-hidden rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={allSelected}
                    disabled={selectable.length === 0}
                    onChange={(event) => setSelected(event.target.checked ? selectable : [])}
                    aria-label="Select unpromoted students on this page"
                  />
                </TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    {q ? 'No student matches this search.' : 'No student is placed in this class.'}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((item) => (
                  <TableRow key={item.student_id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={selected.includes(item.student_id)}
                        disabled={item.status === 'promoted'}
                        onChange={() =>
                          setSelected((current) =>
                            current.includes(item.student_id)
                              ? current.filter((id) => id !== item.student_id)
                              : [...current, item.student_id],
                          )
                        }
                        aria-label={`Select ${item.full_name}`}
                      />
                    </TableCell>
                    <TableCell>{item.admission_number}</TableCell>
                    <TableCell className="font-medium">{item.full_name}</TableCell>
                    <TableCell>{item.from_placement}</TableCell>
                    <TableCell>
                      <Badge variant={item.status === 'promoted' ? 'secondary' : 'outline'}>
                        {item.status === 'promoted'
                          ? `Promoted${item.to_placement ? ` · ${item.to_placement}` : ''}`
                          : 'Unpromoted'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <div className="border-t px-3 py-2">
            <PageControls
              page={page}
              pageSize={STUDENT_PAGE_SIZE}
              total={promotionsQuery.data.total}
              onPage={(next) => setPromotionParam('page', String(next))}
            />
          </div>
        </div>
      ) : null}
      <div className="flex justify-end">
        <Button type="button" disabled={!canPromote} onClick={() => setConfirmOpen(true)}>
          Promote {selected.length > 0 ? selected.length : ''}
        </Button>
      </div>
      <AppDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm promotion"
        description="Promotions cannot be reversed after submission."
        actionLabel="Promote"
        pending={promoteMutation.isPending}
        error={promoteMutation.isError ? getErrorMessage(promoteMutation.error) : undefined}
        onAction={() => promoteMutation.mutate()}
      >
        <p className="text-sm">
          Move {selected.length} student{selected.length === 1 ? '' : 's'} from{' '}
          {fromYear?.name} · {fromClass?.name} to {toYear?.name} · {destinationClass?.name}.
        </p>
      </AppDialog>
    </div>
  )
}
