import { type ReactNode } from 'react'

export function PageHeader({
  title,
  action,
}: {
  title: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-2xl leading-tight font-[560] tracking-tight">{title}</h1>
      {action}
    </div>
  )
}
