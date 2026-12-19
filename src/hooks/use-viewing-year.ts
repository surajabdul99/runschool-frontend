import { useQuery } from '@tanstack/react-query'

import { fetchAcademics } from '@/lib/api'
import { resolveSchoolSlug } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { useYearStore } from '@/stores/year-store'

export function useViewingYear() {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = resolveSchoolSlug()
  const storedYearId = useYearStore((state) => (schoolSlug ? state.yearBySchool[schoolSlug] : ''))
  const setStoredYear = useYearStore((state) => state.setYear)
  const academicsQuery = useQuery({
    queryKey: ['school', 'academics', schoolSlug],
    queryFn: fetchAcademics,
    enabled: Boolean(token && schoolSlug),
  })
  const user = useAuthStore((state) => state.user)
  const years = academicsQuery.data?.years ?? []
  const currentYear = years.find((year) => year.is_current) ?? null
  const year = years.find((item) => item.id === storedYearId) ?? currentYear
  const yearId = year?.id ?? ''
  const assigned = user?.role === 'TEACHER' ? (user.class_ids ?? []) : null
  const classes = (academicsQuery.data?.classes ?? []).filter(
    (item) => assigned === null || assigned.includes(item.id),
  )

  function setYearId(next: string) {
    if (!schoolSlug || !next) return
    setStoredYear(schoolSlug, next)
  }

  return {
    academicsQuery,
    years,
    classes,
    year,
    yearId,
    currentYear,
    isCurrentYear: Boolean(year?.is_current),
    setYearId,
  }
}
