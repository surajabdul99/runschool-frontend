import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useViewingYear } from '@/hooks/use-viewing-year'
import {
  fetchAcademicYear,
  fetchBill,
  fetchClass,
  fetchStaffMember,
  fetchStudent,
} from '@/lib/api'
import {
  platformBreadcrumbs,
  schoolBreadcrumbs,
  schoolPagePath,
  type BreadcrumbItem as Crumb,
} from '@/lib/breadcrumbs'
import { fetchSchool } from '@/lib/platform-api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

export function PageBreadcrumbs({ className }: { className?: string }) {
  const { pathname } = useLocation()
  if (pathname === '/platform' || pathname.startsWith('/platform/')) {
    return <PlatformPageBreadcrumbs className={className} />
  }
  return <SchoolPageBreadcrumbs className={className} />
}

function SchoolPageBreadcrumbs({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const { yearId } = useViewingYear()
  const path = schoolPagePath(pathname)
  const yearMatch = path.match(/^\/academics\/years\/([^/]+)$/)
  const classMatch = path.match(/^\/academics\/classes\/([^/]+)$/)
  const studentMatch = path.match(/^\/students\/([^/]+)$/)
  const staffMatch = path.match(/^\/staff\/([^/]+)$/)
  const billMatch = path.match(/^\/fees\/bills\/([^/]+)$/)
  const yearQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug, 'year', yearMatch?.[1] ?? ''],
    queryFn: () => fetchAcademicYear(yearMatch?.[1] ?? ''),
    enabled: Boolean(token && schoolSlug && yearMatch?.[1]),
  })
  const classQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug, 'class', classMatch?.[1] ?? ''],
    queryFn: () => fetchClass(classMatch?.[1] ?? ''),
    enabled: Boolean(token && schoolSlug && classMatch?.[1]),
  })
  const studentQuery = useQuery({
    queryKey: ['school', 'students', schoolSlug, studentMatch?.[1] ?? '', yearId],
    queryFn: () => fetchStudent(studentMatch?.[1] ?? '', yearId),
    enabled: Boolean(token && schoolSlug && studentMatch?.[1] && studentMatch[1] !== 'promotions'),
  })
  const staffQuery = useQuery({
    queryKey: ['school', 'staff', schoolSlug, staffMatch?.[1] ?? ''],
    queryFn: () => fetchStaffMember(staffMatch?.[1] ?? ''),
    enabled: Boolean(token && schoolSlug && staffMatch?.[1]),
  })
  const billQuery = useQuery({
    queryKey: ['school', 'fees', 'bills', schoolSlug, billMatch?.[1] ?? ''],
    queryFn: () => fetchBill(billMatch?.[1] ?? ''),
    enabled: Boolean(token && schoolSlug && billMatch?.[1]),
  })
  const student = studentQuery.data?.student
  const items = schoolBreadcrumbs(pathname, user, {
    year: yearQuery.data?.year.name,
    schoolClass: classQuery.data?.name,
    student: student ? `${student.first_name} ${student.last_name}` : undefined,
    staff: staffQuery.data?.full_name,
    bill: billQuery.data?.student_name,
  })
  return <BreadcrumbTrail items={items} className={className} />
}

function PlatformPageBreadcrumbs({ className }: { className?: string }) {
  const { pathname } = useLocation()
  const token = usePlatformAuthStore((state) => state.token)
  const schoolMatch = pathname.match(/^\/platform\/schools\/([^/]+)$/)
  const schoolQuery = useQuery({
    queryKey: ['platform', 'school', schoolMatch?.[1] ?? ''],
    queryFn: () => fetchSchool(schoolMatch?.[1] ?? ''),
    enabled: Boolean(token && schoolMatch?.[1]),
  })
  return (
    <BreadcrumbTrail
      items={platformBreadcrumbs(pathname, schoolQuery.data?.name)}
      className={className}
    />
  )
}

function BreadcrumbTrail({ items, className }: { items: Crumb[]; className?: string }) {
  const collapse = items.length > 2
  const hidden = collapse ? items.slice(0, -1) : []

  return (
    <Breadcrumb className={cn('min-w-0', className)}>
      <BreadcrumbList className="flex-nowrap">
        {collapse ? (
          <>
            <BreadcrumbItem className="sm:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="flex size-7 items-center justify-center rounded-md hover:bg-muted hover:text-foreground"
                  aria-label="Show full path"
                >
                  <BreadcrumbEllipsis />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {hidden.map((item) =>
                    item.to ? (
                      <DropdownMenuItem key={`${item.label}-${item.to}`} asChild>
                        <Link to={item.to}>{item.label}</Link>
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem key={item.label} disabled>
                        {item.label}
                      </DropdownMenuItem>
                    ),
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="sm:hidden" />
          </>
        ) : null}
        {items.map((item, index) => {
          const last = index === items.length - 1
          return (
            <CrumbNodes
              key={`${item.label}-${item.to ?? 'current'}`}
              item={item}
              last={last}
              hideOnMobile={collapse && !last}
            />
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

function CrumbNodes({
  item,
  last = false,
  hideOnMobile = false,
}: {
  item: Crumb
  last?: boolean
  hideOnMobile?: boolean
}) {
  return (
    <>
      {last ? <CurrentCrumb item={item} /> : <LinkedCrumb item={item} hideOnMobile={hideOnMobile} />}
      {last ? null : <BreadcrumbSeparator className={hideOnMobile ? 'hidden sm:flex' : undefined} />}
    </>
  )
}

function LinkedCrumb({ item, hideOnMobile = false }: { item: Crumb; hideOnMobile?: boolean }) {
  return (
    <BreadcrumbItem className={hideOnMobile ? 'hidden sm:inline-flex' : undefined}>
      {item.to ? (
        <BreadcrumbLink asChild>
          <Link to={item.to}>{item.label}</Link>
        </BreadcrumbLink>
      ) : (
        <span>{item.label}</span>
      )}
    </BreadcrumbItem>
  )
}

function CurrentCrumb({ item }: { item: Crumb }) {
  return (
    <BreadcrumbItem className="min-w-0">
      <BreadcrumbPage className="block max-w-40 truncate sm:max-w-56">{item.label}</BreadcrumbPage>
    </BreadcrumbItem>
  )
}
