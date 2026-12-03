import { useQuery } from '@tanstack/react-query'

import { PageHeader } from '@/components/page-header'
import { KpiPlaceholder, StatCard, StatGrid } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchCurrentSchool, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function DashboardPage() {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const schoolQuery = useQuery({
    queryKey: ['school', 'current', schoolSlug],
    queryFn: fetchCurrentSchool,
    enabled: Boolean(token && schoolSlug),
  })
  const school = schoolQuery.data

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Dashboard" />
      {schoolQuery.isPending ? (
        <StatGrid>
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
        </StatGrid>
      ) : null}
      {schoolQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>School details are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(schoolQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => schoolQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {school ? (
        <StatGrid>
          <StatCard label="School" value={school.name} />
          <StatCard label="Region" value={school.region} />
          <StatCard label="District" value={school.district} />
          <KpiPlaceholder description="Students, fees collected, and messages will appear here." />
        </StatGrid>
      ) : null}
    </div>
  )
}
