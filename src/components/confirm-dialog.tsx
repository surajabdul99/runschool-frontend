import { AppDialog } from '@/components/app-dialog'

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pending,
  destructive,
  error,
  onConfirm,
  onOpenChange,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  pending: boolean
  destructive?: boolean
  error?: string
  onConfirm: () => void
  onOpenChange: (open: boolean) => void
}) {
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      error={error}
      pending={pending}
      actionLabel={confirmLabel}
      destructive={destructive}
      size="sm"
      onAction={onConfirm}
    />
  )
}
