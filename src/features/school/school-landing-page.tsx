import { useQuery } from '@tanstack/react-query'
import { Link, Navigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { SchoolLandingView } from '@/features/school/school-landing-view'
import { fetchSchoolLanding, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'

export function SchoolLandingPage() {
  const slug = resolveSchoolSlug()
  const landingQuery = useQuery({
    queryKey: ['school', 'landing', slug],
    queryFn: fetchSchoolLanding,
    enabled: Boolean(slug),
  })

  if (!slug) return <Navigate to="/login" replace />

  if (landingQuery.isPending) {
    return <div className="min-h-svh bg-background" />
  }

  if (landingQuery.isError || !landingQuery.data) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background px-4">
        <p className="text-sm text-muted-foreground">
          {landingQuery.isError
            ? getErrorMessage(landingQuery.error)
            : 'This school page is unavailable.'}
        </p>
        <Button asChild>
          <Link to={schoolPath('/login')}>Sign in</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="min-h-svh w-full">
      <SchoolLandingView landing={landingQuery.data} />
    </div>
  )
}
