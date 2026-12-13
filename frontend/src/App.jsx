import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BookingFormPage } from './pages/BookingFormPage';
import { SearchBookingsPage } from './pages/SearchBookingsPage';
import { BookingDetailsPage } from './pages/BookingDetailsPage';
import { AgenciesPage } from './pages/AgenciesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/bookings/new" element={<BookingFormPage />} />
                <Route path="/bookings/search" element={<SearchBookingsPage />} />
                <Route path="/bookings/:id" element={<BookingDetailsPage />} />
                <Route path="/bookings/:id/edit" element={<BookingFormPage />} />
                <Route path="/agencies" element={<AgenciesPage />} />
                <Route path="/settings" element={<SettingsPage />} />

                <Route element={<ProtectedRoute requiredRole="ADMIN" />}>
                  <Route path="/employees" element={<EmployeesPage />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
