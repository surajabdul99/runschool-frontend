import { type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const sizes = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
} as const

export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  error,
  pending = false,
  actionLabel,
  cancelLabel = 'Cancel',
  pendingLabel = 'Working…',
  destructive = false,
  size = 'md',
  formId,
  onAction,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children?: ReactNode
  error?: string
  pending?: boolean
  actionLabel?: string
  cancelLabel?: string
  pendingLabel?: string
  destructive?: boolean
  size?: keyof typeof sizes
  formId?: string
  onAction?: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          'flex max-h-[min(90svh,44rem)] flex-col gap-0 overflow-hidden p-0',
          sizes[size],
        )}
        onInteractOutside={(event) => {
          const target = event.target
          if (target instanceof Element && target.closest('[data-slot="select-content"]')) {
            event.preventDefault()
          }
        }}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b bg-muted px-6 py-5">
          <DialogHeader className="gap-1">
            <DialogTitle className="text-lg leading-snug font-[560] tracking-tight">{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Close" disabled={pending}>
              <X />
            </Button>
          </DialogClose>
        </div>
        {children ? <div className="min-h-0 overflow-y-auto px-6 py-5">{children}</div> : null}
        {error ? (
          <p className="shrink-0 px-6 py-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t bg-muted px-6 py-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            {cancelLabel}
          </Button>
          {actionLabel ? (
            <Button
              type={formId ? 'submit' : 'button'}
              form={formId}
              variant={destructive ? 'destructive' : 'default'}
              className="w-full sm:w-auto"
              onClick={formId ? undefined : onAction}
              disabled={pending}
            >
              {pending ? pendingLabel : actionLabel}
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
