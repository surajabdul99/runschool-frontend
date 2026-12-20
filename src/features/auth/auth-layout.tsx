import { type ReactNode } from 'react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'

export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <section className="relative hidden min-h-svh flex-col justify-center bg-primary px-12 py-16 text-primary-foreground lg:flex">
        <p className="absolute top-10 left-12 text-2xl font-[560] tracking-tight">RunSchool</p>
        <div className="max-w-md">
          <h1 className="text-3xl leading-[1.15] font-[560] tracking-tight">
            The operating system for your school.
          </h1>
          <p className="mt-4 text-sm leading-6 text-primary-foreground/80">
            Fees, reports, and staff in one place. Each school signs in through its own
            address.
          </p>
        </div>
        <p className="absolute bottom-10 left-12 text-sm text-primary-foreground/70">runschool.ai</p>
      </section>
      <section className="flex min-h-svh items-center justify-center px-4 py-10">
        <Card className="w-full lg:max-w-md">
          <CardHeader>
            <p className="text-2xl font-[560] tracking-tight lg:hidden">RunSchool</p>
            <CardTitle className="text-2xl font-[560] tracking-tight">{title}</CardTitle>
            {description ? <CardDescription>{description}</CardDescription> : null}
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </section>
    </div>
  )
}

export function AuthField({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
