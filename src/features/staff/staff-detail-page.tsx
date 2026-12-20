import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useNavigate, useParams } from 'react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatWhen } from '@/features/platform/format'
import { fetchAcademics, fetchStaffMember, getErrorMessage } from '@/lib/api'
import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { canOpenPage, defaultPagesForRole, PAGE_LABELS, type SchoolPage } from '@/lib/pages'
import { ROLE_LABELS } from '@/types/auth'

import { StaffActions } from './staff-page'
import { StaffPermissions } from './staff-permissions'

export function StaffDetailPage() {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const { staffId = '' } = useParams()
  const navigate = useNavigate()
  const schoolSlug = resolveSchoolSlug()
  const staffQuery = useQuery({
    queryKey: ['school', 'staff', schoolSlug, staffId],
    queryFn: () => fetchStaffMember(staffId),
    enabled: Boolean(token && schoolSlug && staffId && canOpenPage(user, 'staff')),
  })
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug && canOpenPage(user, 'staff')),
  })
  const member = staffQuery.data
  const classNames = (academicsQuery.data?.classes ?? [])
    .filter((item) => member?.class_ids.includes(item.id))
    .map((item) => item.name)

  if (!canOpenPage(user, 'staff')) return <Navigate to={schoolPath('/dashboard')} replace />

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
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-md bg-muted px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                {member.full_name
                  .split(' ')
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-lg font-[560] tracking-tight">{member.full_name}</h1>
                  <Badge variant={member.is_active ? 'secondary' : 'outline'}>
                    {member.is_active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="truncate text-sm text-muted-foreground">{ROLE_LABELS[member.role]}</p>
              </div>
            </div>
            <StaffActions
              member={member}
              onDeleted={() => navigate(schoolPath('/staff'), { replace: true })}
            />
          </div>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Email" value={member.email} />
            <Detail label="Phone" value={member.phone_number ?? '—'} />
            <Detail label="Role" value={ROLE_LABELS[member.role]} />
            <Detail label="Added" value={formatWhen(member.created_at)} />
            {member.role === 'TEACHER' ? (
              <Detail label="Classes" value={classNames.length ? classNames.join(', ') : 'None assigned'} />
            ) : null}
          </section>
          {member.role === 'HEADMASTER' || member.role === 'ACCOUNTANT' || member.role === 'TEACHER' ? (
            <Card>
              <CardHeader>
                <CardTitle>Pages</CardTitle>
                <CardDescription>
                  {(member.pages?.length ? member.pages : defaultPagesForRole(member.role))
                    .map((page) => PAGE_LABELS[page as SchoolPage] ?? page)
                    .join(', ')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <StaffPermissions
                  role={member.role}
                  pages={member.pages?.length ? member.pages : defaultPagesForRole(member.role)}
                  readOnly
                />
              </CardContent>
            </Card>
          ) : null}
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
