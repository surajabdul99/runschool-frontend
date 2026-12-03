import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const placeholders = [
  {
    title: 'One address per school',
    description: 'Each school gets its own page, sign-in, and records.',
  },
  {
    title: 'Fees and reports',
    description: 'Bills, attendance, and academic reports will live in one place.',
  },
  {
    title: 'Staff and parents',
    description: 'Owners, teachers, and parents will each have their own access.',
  },
]

export function RunSchoolLandingPage() {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex items-center justify-between gap-4 border-b px-4 py-4">
        <p className="font-brand text-2xl leading-tight font-[560] tracking-tight">RunSchool</p>
        <Button asChild variant="outline">
          <Link to="/platform/login">Super admin</Link>
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-10">
        <div className="max-w-2xl">
          <p className="text-sm text-muted-foreground">runschool.ai</p>
          <h1 className="mt-2 font-brand text-[2.5rem] leading-[1.15] font-[560] tracking-tight">
            The operating system for your school.
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            RunSchool helps private schools collect fees, share reports, and keep staff and parents in one place. This page is a placeholder for the public site.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {placeholders.map((item) => (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle className="text-lg font-[560]">{item.title}</CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </main>
    </div>
  )
}
