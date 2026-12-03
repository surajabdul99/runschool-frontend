import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { fetchSchool, getErrorMessage } from '@/lib/platform-api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

import { formatWhen, schoolAddress } from './format'
import { SchoolActions } from './school-actions'

export function PlatformSchoolDetailPage() {
  const { schoolId = '' } = useParams()
  const navigate = useNavigate()
  const token = usePlatformAuthStore((state) => state.token)
  const schoolQuery = useQuery({
    queryKey: ['platform', 'school', schoolId],
    queryFn: () => fetchSchool(schoolId),
    enabled: Boolean(token && schoolId),
  })
  const school = schoolQuery.data

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to="/platform/schools" className="text-sm text-muted-foreground hover:underline">
        Schools
      </Link>
      {schoolQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {schoolQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>School is unavailable</CardTitle>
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
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl leading-tight font-[560] tracking-tight">{school.name}</h1>
                <Badge variant={school.is_active ? 'secondary' : 'outline'}>
                  {school.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{schoolAddress(school.slug)}</p>
            </div>
            <SchoolActions
              school={school}
              onDeleted={() => navigate('/platform/schools', { replace: true })}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>School</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Detail label="Category" value={school.category} />
              <Detail label="Region" value={school.region} />
              <Detail label="District" value={school.district} />
              <Detail label="Currency" value={school.currency} />
              <Detail label="Opened" value={formatWhen(school.created_at)} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>School owner</CardTitle>
              <CardDescription>The first account that runs this school.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {school.owner ? (
                <>
                  <Detail label="Name" value={school.owner.full_name} />
                  <Detail label="Email" value={school.owner.email} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">No owner is recorded for this school.</p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}
