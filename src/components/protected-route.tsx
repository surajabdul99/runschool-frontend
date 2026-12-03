import { Navigate, Outlet } from 'react-router'

import { resolveSchoolSlug, schoolPath } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'

export function ProtectedRoute() {
  const token = useAuthStore((state) => state.token)
  const schoolSlug = useAuthStore((state) => state.schoolSlug)
  const urlSlug = resolveSchoolSlug()
  if (!token || !urlSlug || schoolSlug !== urlSlug) {
    return <Navigate to={schoolPath('/login')} replace />
  }
  return <Outlet />
}
