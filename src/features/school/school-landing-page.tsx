import { Link, Navigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { resolveSchoolSlug, schoolPath, schoolPublicAddress } from '@/lib/tenant'

const placeholders = [
  {
    title: 'Fees',
    description: 'Term bills and payment history will appear here.',
  },
  {
    title: 'Reports',
    description: 'Attendance and academic reports will appear here.',
  },
  {
    title: 'Messages',
    description: 'Notices for parents and staff will appear here.',
  },
]

export function SchoolLandingPage() {
  const slug = resolveSchoolSlug()
  if (!slug) return <Navigate to="/login" replace />

  const name = slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex items-center justify-between gap-4 border-b px-4 py-4">
        <p className="font-brand text-2xl leading-tight font-[560] tracking-tight">RunSchool</p>
        <Button asChild>
          <Link to={schoolPath('/login')}>Sign in</Link>
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-10">
        <div className="max-w-2xl">
          <p className="text-sm text-muted-foreground">{schoolPublicAddress()}</p>
          <h1 className="mt-2 font-brand text-[2.5rem] leading-[1.15] font-[560] tracking-tight">
            {name}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            This is {name}'s home on RunSchool. Fees, reports, and messages for the school will live here.
          </p>
          <Button asChild className="mt-6">
            <Link to={schoolPath('/login')}>Sign in</Link>
          </Button>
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
