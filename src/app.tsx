import { QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router'
import { ToastContainer } from 'react-toastify'

import { AppShell } from '@/components/app-shell'
import { ErrorBoundary } from '@/components/error-boundary'
import { PlatformProtectedRoute } from '@/components/platform-protected-route'
import { PlatformShell } from '@/components/platform-shell'
import { ProtectedRoute } from '@/components/protected-route'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { LoginPage } from '@/features/auth/login-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { DashboardPage } from '@/features/dashboard/dashboard-page'
import { RunSchoolLandingPage } from '@/features/home/runschool-landing-page'
import { SchoolLandingPage } from '@/features/school/school-landing-page'
import { WebsitePage } from '@/features/school/website-page'
import { PlatformDashboardPage } from '@/features/platform/platform-dashboard-page'
import { PlatformLoginPage } from '@/features/platform/platform-login-page'
import { PlatformSchoolDetailPage } from '@/features/platform/platform-school-detail-page'
import { PlatformSchoolsPage } from '@/features/platform/platform-schools-page'
import { PlatformUsersPage } from '@/features/platform/platform-users-page'
import { AcademicClassPage } from '@/features/academics/academic-class-page'
import { AcademicYearPage } from '@/features/academics/academic-year-page'
import { AcademicsPage } from '@/features/academics/academics-page'
import { BillDetailPage } from '@/features/fees/bill-detail-page'
import { BillsPage } from '@/features/fees/bills-page'
import { FeesPage } from '@/features/fees/fees-page'
import { TransactionsPage } from '@/features/fees/transactions-page'
import { AttendanceInsightsPage } from '@/features/attendance/attendance-insights-page'
import { AttendancePage } from '@/features/attendance/attendance-page'
import { StaffAttendancePage } from '@/features/attendance/staff-attendance-page'
import { AcademicTestsPage } from '@/features/marks/academic-tests-page'
import { ReportCardSetupPage } from '@/features/marks/report-card-setup-page'
import { ReportsPage } from '@/features/marks/reports-page'
import { ScoresPage } from '@/features/marks/scores-page'
import { StaffDetailPage } from '@/features/staff/staff-detail-page'
import { PromotionsPage } from '@/features/students/promotions-page'
import { StudentDetailPage } from '@/features/students/student-detail-page'
import { StudentsPage } from '@/features/students/students-page'
import { StaffPage } from '@/features/staff/staff-page'
import { queryClient } from '@/lib/query-client'
import { resolveSchoolSlug, schoolPath, usesPathTenant } from '@/lib/tenant'
import { useAuthStore } from '@/stores/auth-store'
import { usePlatformAuthStore } from '@/stores/platform-auth-store'

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastContainer
          position="top-right"
          autoClose={3500}
          newestOnTop
          closeOnClick
          pauseOnHover
          theme="light"
        />
        <AuthGate>
          <BrowserRouter>
            <Routes>
              <Route path="/platform/login" element={<PlatformLoginPage />} />
              <Route element={<PlatformProtectedRoute />}>
                <Route element={<PlatformShell />}>
                  <Route path="/platform" element={<PlatformDashboardPage />} />
                  <Route path="/platform/schools" element={<PlatformSchoolsPage />} />
                  <Route path="/platform/schools/new" element={<Navigate to="/platform/schools" replace />} />
                  <Route path="/platform/schools/:schoolId" element={<PlatformSchoolDetailPage />} />
                  <Route path="/platform/schools/:schoolId/edit" element={<SchoolEditRedirect />} />
                  <Route path="/platform/users" element={<PlatformUsersPage />} />
                </Route>
              </Route>
              {usesPathTenant() ? (
                <>
                  <Route path="/:schoolSlug" element={<SchoolLandingPage />} />
                  <Route path="/:schoolSlug/login" element={<LoginPage />} />
                  <Route path="/:schoolSlug/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/:schoolSlug/reset-password" element={<ResetPasswordPage />} />
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/:schoolSlug/dashboard" element={<DashboardPage />} />
                      <Route path="/:schoolSlug/website" element={<WebsitePage />} />
                      <Route path="/:schoolSlug/academics" element={<AcademicsPage />} />
                      <Route path="/:schoolSlug/academics/years/:yearId" element={<AcademicYearPage />} />
                      <Route path="/:schoolSlug/academics/classes/:classId" element={<AcademicClassPage />} />
                      <Route path="/:schoolSlug/students" element={<StudentsPage />} />
                      <Route path="/:schoolSlug/students/promotions" element={<PromotionsPage />} />
                      <Route path="/:schoolSlug/students/:studentId" element={<StudentDetailPage />} />
                      <Route path="/:schoolSlug/marks" element={<ScoresPage />} />
                      <Route path="/:schoolSlug/marks/tests" element={<AcademicTestsPage />} />
                      <Route path="/:schoolSlug/marks/reports" element={<ReportsPage />} />
                      <Route path="/:schoolSlug/marks/report-card" element={<ReportCardSetupPage />} />
                      <Route path="/:schoolSlug/attendance" element={<AttendancePage />} />
                      <Route path="/:schoolSlug/attendance/insights" element={<AttendanceInsightsPage />} />
                      <Route path="/:schoolSlug/attendance/staff" element={<StaffAttendancePage />} />
                      <Route path="/:schoolSlug/fees" element={<FeesPage />} />
                      <Route path="/:schoolSlug/fees/bills" element={<BillsPage />} />
                      <Route path="/:schoolSlug/fees/transactions" element={<TransactionsPage />} />
                      <Route path="/:schoolSlug/fees/bills/:billId" element={<BillDetailPage />} />
                      <Route path="/:schoolSlug/staff" element={<StaffPage />} />
                      <Route path="/:schoolSlug/staff/:staffId" element={<StaffDetailPage />} />
                    </Route>
                  </Route>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="*" element={<LooseSchoolRedirect />} />
                </>
              ) : (
                <>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppShell />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/website" element={<WebsitePage />} />
                      <Route path="/academics" element={<AcademicsPage />} />
                      <Route path="/academics/years/:yearId" element={<AcademicYearPage />} />
                      <Route path="/academics/classes/:classId" element={<AcademicClassPage />} />
                      <Route path="/students" element={<StudentsPage />} />
                      <Route path="/students/promotions" element={<PromotionsPage />} />
                      <Route path="/students/:studentId" element={<StudentDetailPage />} />
                      <Route path="/marks" element={<ScoresPage />} />
                      <Route path="/marks/tests" element={<AcademicTestsPage />} />
                      <Route path="/marks/reports" element={<ReportsPage />} />
                      <Route path="/marks/report-card" element={<ReportCardSetupPage />} />
                      <Route path="/attendance" element={<AttendancePage />} />
                      <Route path="/attendance/insights" element={<AttendanceInsightsPage />} />
                      <Route path="/attendance/staff" element={<StaffAttendancePage />} />
                      <Route path="/fees" element={<FeesPage />} />
                      <Route path="/fees/bills" element={<BillsPage />} />
                      <Route path="/fees/transactions" element={<TransactionsPage />} />
                      <Route path="/fees/bills/:billId" element={<BillDetailPage />} />
                      <Route path="/staff" element={<StaffPage />} />
                      <Route path="/staff/:staffId" element={<StaffDetailPage />} />
                    </Route>
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </>
              )}
            </Routes>
          </BrowserRouter>
        </AuthGate>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}

function HomePage() {
  if (resolveSchoolSlug()) return <SchoolLandingPage />
  return <RunSchoolLandingPage />
}

function LooseSchoolRedirect() {
  const slug = resolveSchoolSlug()
  if (slug) return <Navigate to={schoolPath('/')} replace />
  return <LoginPage />
}

function SchoolEditRedirect() {
  const { schoolId = '' } = useParams()
  return <Navigate to={schoolId ? `/platform/schools/${schoolId}` : '/platform/schools'} replace />
}

function AuthGate({ children }: { children: ReactNode }) {
  const schoolReady = useAuthStore((state) => state.hasHydrated)
  const platformReady = usePlatformAuthStore((state) => state.hasHydrated)
  if (!schoolReady || !platformReady) return <div className="min-h-svh bg-background" />
  return children
}
