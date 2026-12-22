import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Ellipsis } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { deleteSchool, getErrorMessage, setSchoolActive } from '@/lib/platform-api'
import type { School } from '@/types/auth'

import { EditSchoolDialog } from './school-form-dialogs'

export function SchoolActions({
  school,
  onDeleted,
}: {
  school: School
  onDeleted?: () => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [action, setAction] = useState<'active' | 'delete' | null>(null)
  const activeMutation = useMutation({
    meta: { success: school.is_active ? 'School deactivated' : 'School activated' },
    mutationFn: (isActive: boolean) => setSchoolActive(school.id, isActive),
    onSuccess: async () => {
      setAction(null)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    },
  })
  const deleteMutation = useMutation({
    meta: { success: 'School deleted' },
    mutationFn: () => deleteSchool(school.id),
    onSuccess: async () => {
      setAction(null)
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
      onDeleted?.()
    },
  })
  const pending = activeMutation.isPending || deleteMutation.isPending
  const error = activeMutation.isError
    ? getErrorMessage(activeMutation.error)
    : deleteMutation.isError
      ? getErrorMessage(deleteMutation.error)
      : undefined

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon" aria-label={`Actions for ${school.name}`}>
            <Ellipsis />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => navigate(`/platform/schools/${school.id}`)}>
            View
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAction('active')}>
            {school.is_active ? 'Deactivate' : 'Activate'}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setAction('delete')}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditSchoolDialog school={school} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={action === 'active'}
        title={school.is_active ? `Deactivate ${school.name}?` : `Activate ${school.name}?`}
        description={
          school.is_active
            ? 'Staff at this school will no longer be able to sign in.'
            : 'Staff at this school will be able to sign in again.'
        }
        confirmLabel={school.is_active ? 'Deactivate' : 'Activate'}
        destructive={school.is_active}
        pending={pending}
        error={action === 'active' ? error : undefined}
        onConfirm={() => activeMutation.mutate(!school.is_active)}
        onOpenChange={(open) => {
          if (!open) setAction(null)
        }}
      />
      <ConfirmDialog
        open={action === 'delete'}
        title={`Delete ${school.name}?`}
        description="This removes the school and the accounts that belong to it."
        confirmLabel="Delete"
        destructive
        pending={pending}
        error={action === 'delete' ? error : undefined}
        onConfirm={() => deleteMutation.mutate()}
        onOpenChange={(open) => {
          if (!open) setAction(null)
        }}
      />
    </>
  )
}
