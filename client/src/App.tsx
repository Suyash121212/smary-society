import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AuthProvider, getHomePathForRole, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminResidentsPage } from './pages/admin/AdminResidentsPage';
import { AdminVisitorsPage } from './pages/admin/AdminVisitorsPage';
import { LoginPage } from './pages/LoginPage';
import { ResidentAnnouncementsPage } from './pages/resident/ResidentAnnouncementsPage';
import { ResidentComplaintsPage } from './pages/resident/ResidentComplaintsPage';
import { ResidentDashboard } from './pages/resident/ResidentDashboard';
import { ResidentVisitorsPage } from './pages/resident/ResidentVisitorsPage';
import { SecurityGateConsole } from './pages/security/SecurityGateConsole';
import { SecurityNoticesPage } from './pages/security/SecurityNoticesPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';

function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

function LayoutOutlet() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Resident Portal */}
          <Route element={<ProtectedRoute allowedRoles={['resident']} />}>
            <Route element={<LayoutOutlet />}>
              <Route path="/resident" element={<ResidentDashboard />} />
              <Route path="/resident/visitors" element={<ResidentVisitorsPage />} />
              <Route path="/resident/complaints" element={<ResidentComplaintsPage />} />
              <Route path="/resident/announcements" element={<ResidentAnnouncementsPage />} />
            </Route>
          </Route>

          {/* Security Portal */}
          <Route element={<ProtectedRoute allowedRoles={['security']} />}>
            <Route element={<LayoutOutlet />}>
              <Route path="/security" element={<SecurityGateConsole />} />
              <Route path="/security/notices" element={<SecurityNoticesPage />} />
            </Route>
          </Route>

          {/* Admin Portal */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route element={<LayoutOutlet />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/visitors" element={<AdminVisitorsPage />} />
              <Route path="/admin/complaints" element={<AdminComplaintsPage />} />
              <Route path="/admin/announcements" element={<AdminAnnouncementsPage />} />
              <Route path="/admin/directory" element={<AdminResidentsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
