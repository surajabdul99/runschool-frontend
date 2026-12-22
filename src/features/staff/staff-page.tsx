import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ExportButton } from '@/components/export-button'
import { Field } from '@/components/field'
import { PageControls } from '@/components/page-controls'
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatWhen } from '@/features/platform/format'
import {
  createStaff,
  deleteStaff,
  exportStaff,
  fetchAcademics,
  fetchStaff,
  getErrorMessage,
  setStaffActive,
  STAFF_PAGE_SIZE,
  updateStaff,
  type AcademicClass,
  type StaffRole,
} from '@/lib/api'
import { canOpenPage, defaultPagesForRole } from '@/lib/pages'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { ROLE_LABELS, type User } from '@/types/auth'

import { StaffPermissions } from './staff-permissions'

const staffRoles = ['HEADMASTER', 'ACCOUNTANT', 'TEACHER'] as const satisfies readonly StaffRole[]

const phoneNumber = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^\+?[0-9]{9,15}$/.test(value.replace(/[\s\-()]/g, '')),
    'Enter a phone number with 9 to 15 digits',
  )

const staffFields = {
  fullName: z.string().trim().min(1, 'Enter a name'),
  email: z.email('Enter a valid email'),
  phoneNumber,
  role: z.enum(staffRoles, { error: 'Choose a role' }),
  classIds: z.array(z.string()),
  pages: z.array(z.string()),
}

const createStaffSchema = z.object({
  ...staffFields,
  password: z.string().min(8, 'Use at least 8 characters'),
})

const editStaffSchema = z.object({
  ...staffFields,
  password: z.string().refine((value) => value === '' || value.length >= 8, 'Use at least 8 characters'),
})

type CreateStaffValues = z.infer<typeof createStaffSchema>
type EditStaffValues = z.infer<typeof editStaffSchema>
type StaffFormValues = CreateStaffValues | EditStaffValues

function compactPhone(value: string) {
  return value.replace(/[\s\-()]/g, '') || null
}

function staffFormValues(member?: User): EditStaffValues {
  return {
    fullName: member?.full_name ?? '',
    email: member?.email ?? '',
    phoneNumber: member?.phone_number ?? '',
    role: member && staffRoles.includes(member.role as StaffRole) ? (member.role as StaffRole) : 'TEACHER',
    classIds: member?.class_ids ?? [],
    pages: member?.pages?.length
      ? member.pages
      : defaultPagesForRole(
          member && staffRoles.includes(member.role as StaffRole)
            ? (member.role as StaffRole)
            : 'TEACHER',
        ),
    password: '',
  }
}

export function StaffPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const staffQuery = useQuery({
    queryKey: ['school', 'staff', schoolSlug, page, q],
    queryFn: () => fetchStaff(page, q),
    enabled: Boolean(token && schoolSlug && canOpenPage(user, 'staff')),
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

  if (!canOpenPage(user, 'staff')) return <Navigate to={schoolPath('/dashboard')} replace />

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl leading-tight font-[560] tracking-tight">User accounts</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search staff"
            aria-label="Search staff"
            className="w-56"
          />
          <ExportButton onExport={() => exportStaff(q)} />
          <Button type="button" onClick={() => setCreating(true)}>
            Add Staff
          </Button>
        </div>
      </div>
      <CreateStaffDialog open={creating} onOpenChange={setCreating} />
      {staffQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {staffQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Staff are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(staffQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => staffQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {staffQuery.data ? (
        <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60 hover:bg-muted/60">
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staffQuery.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground">
                      {q ? 'No staff matches this search.' : 'No staff yet. Add a headmaster, accountant, or teacher.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  staffQuery.data.items.map((member) => (
                    <TableRow
                      key={member.id}
                      className="cursor-pointer"
                      onClick={() => navigate(schoolPath(`/staff/${member.id}`))}
                    >
                      <TableCell className="font-medium text-primary">{member.full_name}</TableCell>
                      <TableCell>{ROLE_LABELS[member.role]}</TableCell>
                      <TableCell>{member.email}</TableCell>
                      <TableCell>{member.phone_number ?? '—'}</TableCell>
                      <TableCell>
                        <Badge variant={member.is_active ? 'secondary' : 'outline'}>
                          {member.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatWhen(member.created_at)}</TableCell>
                      <TableCell onClick={(event) => event.stopPropagation()}>
                        <StaffActions
                          member={member}
                          onDeleted={() => {
                            const remaining = staffQuery.data.total - 1
                            const lastPage = Math.max(1, Math.ceil(remaining / STAFF_PAGE_SIZE))
                            if (page > lastPage) setPage(lastPage)
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <div className="border-t px-4 py-3">
              <PageControls
                page={staffQuery.data.page}
                pageSize={staffQuery.data.page_size}
                total={staffQuery.data.total}
                onPage={setPage}
              />
            </div>
        </div>
      ) : null}
    </div>
  )
}

function CreateStaffDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const schoolSlug = resolveSchoolSlug()
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
  })
  const form = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phoneNumber: '',
      role: 'TEACHER',
      classIds: [],
      pages: defaultPagesForRole('TEACHER'),
      password: '',
    },
  })
  const mutation = useMutation({
    meta: { success: 'Staff added' },
    mutationFn: createStaff,
    onSuccess: async () => {
      form.reset()
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'staff'] })
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          form.reset()
          mutation.reset()
        }
        onOpenChange(next)
      }}
      title="New staff"
      description="They sign in on this school's address with the password you set."
      size="lg"
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Create staff"
      formId="create-staff-form"
    >
      <form
        id="create-staff-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => {
          mutation.mutate({
            full_name: values.fullName.trim(),
            email: values.email.trim().toLowerCase(),
            phone_number: compactPhone(values.phoneNumber),
            role: values.role,
            class_ids: values.role === 'TEACHER' ? values.classIds : [],
            pages: values.pages,
            password: values.password,
          })
        })}
      >
        <StaffFields
          form={form}
          idPrefix="create-staff"
          passwordLabel="Password"
          classes={academicsQuery.data?.classes ?? []}
        />
      </form>
    </AppDialog>
  )
}

function EditStaffDialog({
  member,
  open,
  onOpenChange,
}: {
  member: User
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const schoolSlug = resolveSchoolSlug()
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
  })
  const form = useForm<EditStaffValues>({
    resolver: zodResolver(editStaffSchema),
    defaultValues: staffFormValues(member),
  })
  const mutation = useMutation({
    meta: { success: 'Staff updated' },
    mutationFn: (values: EditStaffValues) => {
      const password = values.password.trim()
      return updateStaff(member.id, {
        full_name: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        phone_number: compactPhone(values.phoneNumber),
        role: values.role,
        class_ids: values.role === 'TEACHER' ? values.classIds : [],
        pages: values.pages,
        ...(password ? { password } : {}),
      })
    },
    onSuccess: async () => {
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['school', 'staff'] })
    },
  })
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open && !wasOpen.current) {
      form.reset(staffFormValues(member))
      mutation.reset()
    }
    wasOpen.current = open
  }, [open, member, form, mutation])

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit ${member.full_name}`}
      description="Leave the password blank to keep the current one."
      size="lg"
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Save changes"
      formId={`edit-staff-${member.id}`}
    >
      <form
        id={`edit-staff-${member.id}`}
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <StaffFields
          form={form}
          idPrefix={`edit-staff-${member.id}`}
          passwordLabel="New password"
          classes={academicsQuery.data?.classes ?? []}
        />
      </form>
    </AppDialog>
  )
}

function StaffFields({
  form,
  idPrefix,
  passwordLabel,
  classes,
}: {
  form: UseFormReturn<StaffFormValues>
  idPrefix: string
  passwordLabel: string
  classes: AcademicClass[]
}) {
  const role = form.watch('role')
  const classIds = form.watch('classIds')
  const pages = form.watch('pages')
  return (
    <>
      <Field label="Name" htmlFor={`${idPrefix}-name`} error={form.formState.errors.fullName?.message}>
        <Input id={`${idPrefix}-name`} autoComplete="off" {...form.register('fullName')} />
      </Field>
      <Field label="Email" htmlFor={`${idPrefix}-email`} error={form.formState.errors.email?.message}>
        <Input id={`${idPrefix}-email`} type="email" autoComplete="off" {...form.register('email')} />
      </Field>
      <Field label="Phone" htmlFor={`${idPrefix}-phone`} error={form.formState.errors.phoneNumber?.message}>
        <Input id={`${idPrefix}-phone`} type="tel" autoComplete="off" {...form.register('phoneNumber')} />
      </Field>
      <Field label="Role" htmlFor={`${idPrefix}-role`} error={form.formState.errors.role?.message}>
        <Select
          id={`${idPrefix}-role`}
          value={form.watch('role')}
          invalid={Boolean(form.formState.errors.role)}
          onValueChange={(value) => {
            form.setValue('role', value as StaffRole, { shouldDirty: true, shouldValidate: true })
            form.setValue('pages', defaultPagesForRole(value as StaffRole), { shouldDirty: true })
            if (value !== 'TEACHER') form.setValue('classIds', [], { shouldDirty: true })
          }}
          options={staffRoles.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
        />
      </Field>
      {role === 'TEACHER' ? (
        <Field label="Classes" htmlFor={`${idPrefix}-classes`}>
          <div id={`${idPrefix}-classes`} className="flex flex-col gap-2 rounded-md border px-3 py-2">
            {classes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Add classes before assigning a teacher.</p>
            ) : (
              classes.map((item) => {
                const checked = classIds.includes(item.id)
                return (
                  <label key={item.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? classIds.filter((id) => id !== item.id)
                          : [...classIds, item.id]
                        form.setValue('classIds', next, { shouldDirty: true })
                      }}
                    />
                    {item.name}
                  </label>
                )
              })
            )}
          </div>
        </Field>
      ) : null}
      <Field label="Pages" htmlFor={`${idPrefix}-pages`}>
        <div id={`${idPrefix}-pages`}>
          <StaffPermissions
            role={role}
            pages={pages}
            onChange={(next) => form.setValue('pages', next, { shouldDirty: true })}
          />
        </div>
      </Field>
      <Field
        label={passwordLabel}
        htmlFor={`${idPrefix}-password`}
        error={form.formState.errors.password?.message}
      >
        <Input
          id={`${idPrefix}-password`}
          type="text"
          autoComplete="new-password"
          placeholder={passwordLabel === 'New password' ? 'Leave blank to keep the current password' : undefined}
          {...form.register('password')}
        />
      </Field>
    </>
  )
}

export function StaffActions({ member, onDeleted }: { member: User; onDeleted: () => void }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState<'active' | 'delete' | null>(null)
  const activeMutation = useMutation({
    meta: { success: member.is_active ? 'Staff deactivated' : 'Staff activated' },
    mutationFn: () => setStaffActive(member.id, !member.is_active),
    onSuccess: async () => {
      setConfirm(null)
      await queryClient.invalidateQueries({ queryKey: ['school', 'staff'] })
    },
  })
  const deleteMutation = useMutation({
    meta: { success: 'Staff deleted' },
    mutationFn: () => deleteStaff(member.id),
    onSuccess: async () => {
      setConfirm(null)
      onDeleted()
      await queryClient.invalidateQueries({ queryKey: ['school', 'staff'] })
    },
  })
  const pending = confirm === 'delete' ? deleteMutation.isPending : activeMutation.isPending
  const error =
    confirm === 'delete' && deleteMutation.isError
      ? getErrorMessage(deleteMutation.error)
      : confirm === 'active' && activeMutation.isError
        ? getErrorMessage(activeMutation.error)
        : undefined

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${member.full_name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => navigate(schoolPath(`/staff/${member.id}`))}>
            View
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditing(true)}>Edit</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setConfirm('active')}>
            {member.is_active ? 'Deactivate' : 'Activate'}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm('delete')}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditStaffDialog member={member} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={confirm === 'active'}
        title={member.is_active ? `Deactivate ${member.full_name}?` : `Activate ${member.full_name}?`}
        description={
          member.is_active
            ? 'They will no longer be able to sign in to this school.'
            : 'They will be able to sign in to this school again.'
        }
        confirmLabel={member.is_active ? 'Deactivate' : 'Activate'}
        destructive={member.is_active}
        pending={pending}
        error={error}
        onConfirm={() => activeMutation.mutate()}
        onOpenChange={(open) => setConfirm(open ? 'active' : null)}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title={`Delete ${member.full_name}?`}
        description="This permanently removes their account. They will not be able to sign in."
        confirmLabel="Delete"
        destructive
        pending={pending}
        error={error}
        onConfirm={() => deleteMutation.mutate()}
        onOpenChange={(open) => setConfirm(open ? 'delete' : null)}
      />
    </>
  )
}
