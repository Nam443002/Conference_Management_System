import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { MainLayout } from '../layouts/MainLayout'

const LoginPage = lazy(() =>
  import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
)
const VerifyEmailPage = lazy(() =>
  import('../pages/AuthPages').then((m) => ({ default: m.VerifyEmailPage })),
)
const ForgotPasswordPage = lazy(() =>
  import('../pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })),
)
const ResetPasswordPage = lazy(() =>
  import('../pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })),
)
const DashboardPage = lazy(() =>
  import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const ConferencesPage = lazy(() =>
  import('../pages/ConferencesPage').then((m) => ({ default: m.ConferencesPage })),
)
const ConferenceDetailPage = lazy(() =>
  import('../pages/ConferenceDetailPage').then((m) => ({ default: m.ConferenceDetailPage })),
)
const SubmissionsPage = lazy(() =>
  import('../pages/SubmissionsPage').then((m) => ({ default: m.SubmissionsPage })),
)
const PaperDetailPage = lazy(() =>
  import('../pages/PaperDetailPage').then((m) => ({ default: m.PaperDetailPage })),
)
const ReviewersPage = lazy(() =>
  import('../pages/ReviewersPage').then((m) => ({ default: m.ReviewersPage })),
)
const ReviewerRequestsPage = lazy(() =>
  import('../pages/ReviewerRequestsPage').then((m) => ({ default: m.ReviewerRequestsPage })),
)
const DocumentsPage = lazy(() =>
  import('../pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
)
const UsersPage = lazy(() =>
  import('../pages/UsersPage').then((m) => ({ default: m.UsersPage })),
)
const AuditLogsPage = lazy(() =>
  import('../pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
)
const ReportsPage = lazy(() =>
  import('../pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)
const ProfilePage = lazy(() =>
  import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
)

function RouteFallback() {
  return (
    <div
      className="page-container"
      style={{
        minHeight: '40vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#64748b',
        fontSize: '14px',
      }}
    >
      Đang tải trang...
    </div>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Auth routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected application */}
          <Route
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="conferences" element={<ConferencesPage />} />
            <Route path="conferences/:id" element={<ConferenceDetailPage />} />
            <Route path="submissions" element={<SubmissionsPage />} />
            <Route path="submissions/:id" element={<PaperDetailPage />} />
            <Route
              path="reviewers"
              element={
                <ProtectedRoute roles={['Administrator', 'Organizer', 'Reviewer']}>
                  <ReviewersPage />
                </ProtectedRoute>
              }
            />
            <Route path="reviewer-requests" element={<ReviewerRequestsPage />} />
            <Route path="documents" element={<DocumentsPage />} />
            <Route
              path="users"
              element={
                <ProtectedRoute roles={['Administrator']}>
                  <UsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="audit-logs"
              element={
                <ProtectedRoute roles={['Administrator', 'Organizer']}>
                  <AuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <ProtectedRoute roles={['Administrator', 'Organizer']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route path="profile" element={<ProfilePage />} />
            <Route
              path="settings"
              element={
                <ProtectedRoute roles={['Administrator']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
