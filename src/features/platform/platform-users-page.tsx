import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { z } from 'zod'

import { AppDialog } from '@/components/app-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Field } from '@/components/field'
import { PageControls } from '@/components/page-controls'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  createPlatformAdmin,
  fetchPlatformAdmins,
  getErrorMessage,
  PLATFORM_PAGE_SIZE,
  setPlatformAdminActive,
} from '@/lib/platform-api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'
import type { PlatformAdmin } from '@/types/auth'

import { formatWhen } from './format'

const createAdminSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter a name'),
  email: z.email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters'),
})

type CreateAdminValues = z.infer<typeof createAdminSchema>

export function PlatformUsersPage() {
  const token = usePlatformAuthStore((state) => state.token)
  const currentAdmin = usePlatformAuthStore((state) => state.admin)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const adminsQuery = useQuery({
    queryKey: ['platform', 'admins', page],
    queryFn: () => fetchPlatformAdmins(page),
    enabled: Boolean(token),
  })

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Platform users"
        action={
          <Button type="button" onClick={() => setCreating(true)}>
            New user
          </Button>
        }
      />
      <CreateAdminDialog open={creating} onOpenChange={setCreating} />
      {adminsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {adminsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Platform users are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(adminsQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => adminsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {adminsQuery.data ? (
        <Card>
          <CardContent className="px-0">
            <Table className="[&_td:not(:first-child)]:w-px [&_th:not(:first-child)]:w-px">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {adminsQuery.data.items.map((admin) => (
                  <TableRow key={admin.id}>
                    <TableCell className="font-medium">{admin.full_name}</TableCell>
                    <TableCell>{admin.email}</TableCell>
                    <TableCell>
                      <Badge variant={admin.is_active ? 'secondary' : 'outline'}>
                        {admin.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatWhen(admin.created_at)}</TableCell>
                    <TableCell>
                      <AdminActions admin={admin} isSelf={admin.id === currentAdmin?.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {adminsQuery.data && adminsQuery.data.total > PLATFORM_PAGE_SIZE ? (
        <PageControls
          page={adminsQuery.data.page}
          pageSize={adminsQuery.data.page_size}
          total={adminsQuery.data.total}
          onPage={setPage}
        />
      ) : null}
    </div>
  )
}

function CreateAdminDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const form = useForm<CreateAdminValues>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  })
  const mutation = useMutation({
    meta: { success: 'Admin added' },
    mutationFn: createPlatformAdmin,
    onSuccess: async () => {
      form.reset()
      onOpenChange(false)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    },
  })

  return (
    <AppDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset()
        onOpenChange(next)
      }}
      title="New platform user"
      description="This person can set up schools on RunSchool."
      error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
      pending={mutation.isPending}
      actionLabel="Create user"
      formId="create-platform-user-form"
    >
      <form
        id="create-platform-user-form"
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) =>
          mutation.mutate({
            full_name: values.fullName.trim(),
            email: values.email.trim().toLowerCase(),
            password: values.password,
          }),
        )}
      >
        <Field label="Name" htmlFor="admin-name" error={form.formState.errors.fullName?.message}>
          <Input id="admin-name" {...form.register('fullName')} />
        </Field>
        <Field label="Email" htmlFor="admin-email" error={form.formState.errors.email?.message}>
          <Input id="admin-email" type="email" autoComplete="off" {...form.register('email')} />
        </Field>
        <Field label="Password" htmlFor="admin-password" error={form.formState.errors.password?.message}>
          <Input id="admin-password" type="text" autoComplete="new-password" {...form.register('password')} />
        </Field>
      </form>
    </AppDialog>
  )
}

function AdminActions({ admin, isSelf }: { admin: PlatformAdmin; isSelf: boolean }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const mutation = useMutation({
    meta: { success: admin.is_active ? 'Admin deactivated' : 'Admin activated' },
    mutationFn: () => setPlatformAdminActive(admin.id, !admin.is_active),
    onSuccess: async () => {
      setOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    },
  })

  if (isSelf && admin.is_active) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${admin.full_name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setOpen(true)}>
            {admin.is_active ? 'Deactivate' : 'Activate'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={open}
        title={admin.is_active ? `Deactivate ${admin.full_name}?` : `Activate ${admin.full_name}?`}
        description={
          admin.is_active
            ? 'They will no longer be able to sign in as a super admin.'
            : 'They will be able to sign in as a super admin again.'
        }
        confirmLabel={admin.is_active ? 'Deactivate' : 'Activate'}
        destructive={admin.is_active}
        pending={mutation.isPending}
        error={mutation.isError ? getErrorMessage(mutation.error) : undefined}
        onConfirm={() => mutation.mutate()}
        onOpenChange={setOpen}
      />
    </>
  )
}
