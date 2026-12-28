import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { MainLayout } from '../layouts/MainLayout'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../pages/AuthPages'
import { DashboardPage } from '../pages/DashboardPage'
import { ConferencesPage } from '../pages/ConferencesPage'
import { ConferenceDetailPage } from '../pages/ConferenceDetailPage'
import { SubmissionsPage } from '../pages/SubmissionsPage'
import { PaperDetailPage } from '../pages/PaperDetailPage'
import { ReviewersPage } from '../pages/ReviewersPage'
import { ReviewerRequestsPage } from '../pages/ReviewerRequestsPage'
import { DocumentsPage } from '../pages/DocumentsPage'
import { UsersPage } from '../pages/UsersPage'
import { AuditLogsPage } from '../pages/AuditLogsPage'
import { ReportsPage } from '../pages/ReportsPage'
import { ProfilePage } from '../pages/ProfilePage'
import { SettingsPage } from '../pages/SettingsPage'

export function AppRouter() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  )
}
