import { Navigate, Outlet } from 'react-router'

import { usePlatformAuthStore } from '@/stores/platform-auth-store'

export function PlatformProtectedRoute() {
  const token = usePlatformAuthStore((state) => state.token)
  if (!token) return <Navigate to="/platform/login" replace />
  return <Outlet />
}
