import { type ReactNode } from 'react'
import { Link } from 'react-router'

import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  to,
}: {
  label: string
  value: ReactNode
  to?: string
}) {
  const card = (
    <Card className={cn('h-full', to && 'transition-colors hover:bg-muted/40')}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle
          className={cn(
            'font-[560] tracking-tight',
            typeof value === 'number' ? 'text-3xl leading-none tabular-nums' : 'text-lg leading-snug',
          )}
        >
          {value}
        </CardTitle>
      </CardHeader>
    </Card>
  )

  if (!to) return card

  return (
    <Link
      to={to}
      className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {card}
    </Link>
  )
}

export function KpiPlaceholder({ description }: { description: string }) {
  return (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">More KPIs</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  )
}

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}
