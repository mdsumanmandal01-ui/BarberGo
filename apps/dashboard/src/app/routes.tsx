import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingState } from '../components/common/States';
import { AppLayout } from '../components/layout/AppLayout';
import { AlertsPage } from '../features/alerts/AlertsPage';
import { ApplicationLogsPage } from '../features/application-logs/ApplicationLogsPage';
import { LoginPage } from '../features/authentication/LoginPage';
import { RegisterPage } from '../features/authentication/RegisterPage';
import { CrashReportsPage } from '../features/crash-reports/CrashReportsPage';
import { LoginActivityPage } from '../features/login-activity/LoginActivityPage';
import { OverviewPage } from '../features/overview/OverviewPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { UsersPage } from '../features/users/UsersPage';
import { useAuth } from '../stores/auth-store';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState message="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route path="crashes" element={<CrashReportsPage />} />
        <Route path="logs" element={<ApplicationLogsPage />} />
        <Route path="login-activity" element={<LoginActivityPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="alerts" element={<AlertsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
