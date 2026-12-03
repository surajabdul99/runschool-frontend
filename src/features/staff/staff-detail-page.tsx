import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useParams } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatWhen } from '@/features/platform/format'
import { fetchStaffMember, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { ROLE_LABELS } from '@/types/auth'

import { StaffActions } from './staff-page'

export function StaffDetailPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const { staffId = '' } = useParams()
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const staffQuery = useQuery({
    queryKey: ['school', 'staff', schoolSlug, staffId],
    queryFn: () => fetchStaffMember(staffId),
    enabled: Boolean(token && schoolSlug && staffId && user?.role === 'PROPRIETOR'),
  })
  const member = staffQuery.data

  if (user?.role !== 'PROPRIETOR') return <Navigate to={schoolPath('/dashboard')} replace />

  return (
    <div className="flex w-full flex-col gap-6">
      <Link to={schoolPath('/staff')} className="text-sm text-muted-foreground hover:underline">
        Staff
      </Link>
      {staffQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {staffQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Staff member is unavailable</CardTitle>
            <CardDescription>{getErrorMessage(staffQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => staffQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {member ? (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl leading-tight font-[560] tracking-tight">{member.full_name}</h1>
                <Badge variant={member.is_active ? 'secondary' : 'outline'}>
                  {member.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{ROLE_LABELS[member.role]}</p>
            </div>
            <StaffActions
              member={member}
              onDeleted={() => navigate(schoolPath('/staff'), { replace: true })}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Detail label="Email" value={member.email} />
              <Detail label="Phone" value={member.phone_number ?? '—'} />
              <Detail label="Role" value={ROLE_LABELS[member.role]} />
              <Detail label="Added" value={formatWhen(member.created_at)} />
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
