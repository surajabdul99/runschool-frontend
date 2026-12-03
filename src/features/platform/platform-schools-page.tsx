import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { PageControls } from '@/components/page-controls'
import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { fetchSchools, getErrorMessage, PLATFORM_PAGE_SIZE } from '@/lib/platform-api'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

import { schoolAddress } from './format'
import { SchoolActions } from './school-actions'
import { CreateSchoolDialog } from './school-form-dialogs'

export function PlatformSchoolsPage() {
  const token = usePlatformAuthStore((state) => state.token)
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const page = Math.max(1, Number(params.get('page')) || 1)
  const schoolsQuery = useQuery({
    queryKey: ['platform', 'schools', page],
    queryFn: () => fetchSchools(page),
    enabled: Boolean(token),
  })

  function setPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Schools"
        action={
          <Button type="button" onClick={() => setCreating(true)}>
            New school
          </Button>
        }
      />
      <CreateSchoolDialog open={creating} onOpenChange={setCreating} />
      {schoolsQuery.isPending ? <div className="h-48 animate-pulse rounded-xl bg-muted" /> : null}
      {schoolsQuery.isError ? (
        <Card>
          <CardHeader>
            <CardTitle>Schools are unavailable</CardTitle>
            <CardDescription>{getErrorMessage(schoolsQuery.error)}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => schoolsQuery.refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {schoolsQuery.data?.total === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No schools yet</CardTitle>
            <CardDescription>Create a school to give its owner a dedicated address.</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      {schoolsQuery.data && schoolsQuery.data.total > 0 ? (
        <Card>
          <CardContent className="px-0">
            <Table className="[&_td:not(:first-child)]:w-px [&_th:not(:first-child)]:w-px">
              <TableHeader>
                <TableRow>
                  <TableHead>School</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Region</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {schoolsQuery.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground">
                      No schools on this page.
                    </TableCell>
                  </TableRow>
                ) : null}
                {schoolsQuery.data.items.map((school) => (
                  <TableRow key={school.id}>
                    <TableCell className="font-medium">{school.name}</TableCell>
                    <TableCell>{schoolAddress(school.slug)}</TableCell>
                    <TableCell>{school.category}</TableCell>
                    <TableCell>{school.region}</TableCell>
                    <TableCell>
                      <Badge variant={school.is_active ? 'secondary' : 'outline'}>
                        {school.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <SchoolActions school={school} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
      {schoolsQuery.data && schoolsQuery.data.total > 0 ? (
        <PageControls
          page={schoolsQuery.data.page}
          pageSize={schoolsQuery.data.page_size || PLATFORM_PAGE_SIZE}
          total={schoolsQuery.data.total}
          onPage={setPage}
        />
      ) : null}
    </div>
  )
}
