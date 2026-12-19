import { cn } from '@/lib/utils'

export function ClassChip({
  label,
  active,
  disabled,
  tone = 'default',
  onClick,
}: {
  label: string
  active: boolean
  disabled?: boolean
  tone?: 'default' | 'danger'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1 text-sm transition-colors',
        active && tone === 'danger'
          ? 'border-destructive bg-destructive text-white'
          : active
            ? 'border-primary bg-primary text-primary-foreground'
            : tone === 'danger'
              ? 'border-destructive/40 bg-background text-destructive hover:bg-destructive/10'
              : 'bg-background hover:bg-muted',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      {label}
    </button>
  )
}
