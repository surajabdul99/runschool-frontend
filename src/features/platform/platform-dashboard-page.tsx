import { useQuery } from '@tanstack/react-query'

import { PageHeader } from '@/components/page-header'
import { KpiPlaceholder, StatCard, StatGrid } from '@/components/stat-card'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchPlatformStats, getErrorMessage } from '@/lib/platform-api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

export function PlatformDashboardPage() {
  const token = usePlatformAuthStore((state) => state.token)
  const statsQuery = useQuery({
    queryKey: ['platform', 'stats'],
    queryFn: fetchPlatformStats,
    enabled: Boolean(token),
  })

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title="Dashboard" />
      {statsQuery.isPending ? (
        <StatGrid>
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
          <div className="h-28 animate-pulse rounded-xl bg-muted" />
        </StatGrid>
      ) : null}
      {statsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Statistics are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(statsQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => statsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {statsQuery.data ? (
        <StatGrid>
          <StatCard label="Schools" value={statsQuery.data.school_count} to="/platform/schools" />
          <StatCard
            label="Active schools"
            value={statsQuery.data.active_school_count}
            to="/platform/schools"
          />
          <StatCard
            label="Platform users"
            value={statsQuery.data.platform_admin_count}
            to="/platform/users"
          />
          <KpiPlaceholder description="Fees collected, active students, and messages will appear here." />
        </StatGrid>
      ) : null}
    </div>
  )
}
