import { BrowserRouter, Route, Routes } from 'react-router-dom';
import DashboardPage from './pages/DashboardPage';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import RoomPage from './pages/RoomPage';
import BookingPage from './pages/BookingPage';
import ServicePage from './pages/ServicePage';
import ServiceUsagePage from './pages/ServiceUsagePage';
import InvoicePage from './pages/InvoicePage';
import CustomerPage from './pages/CustomerPage';
import StaffPage from './pages/StaffPage';
import PromotionPage from './pages/PromotionPage';
import ReportPage from './pages/ReportPage';
import SettingsPage from './pages/SettingsPage';
import LoginPage from './pages/LoginPage';
import CustomerHomePage from './pages/CustomerHomePage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import RoomSearchPage from './pages/RoomSearchPage';
import BookingInfoPage from './pages/BookingInfoPage';
import BookingConfirmPage from './pages/BookingConfirmPage';
import BookingSuccessPage from './pages/BookingSuccessPage';
import MyBookingsPage from './pages/MyBookingsPage';
import CustomerProfilePage from './pages/CustomerProfilePage';
import { ROLES, STAFF_ROLES } from './utils/auth';
import { LanguageProvider } from './context/LanguageContext';

function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/rooms" element={<RoomSearchPage />} />
        <Route path="/booking-info" element={<BookingInfoPage />} />
        <Route path="/booking/info" element={<BookingInfoPage />} />
        <Route path="/booking-confirm" element={<BookingConfirmPage />} />
        <Route path="/booking/confirm" element={<BookingConfirmPage />} />
        <Route path="/booking-success" element={<BookingSuccessPage />} />
        <Route path="/booking/success" element={<BookingSuccessPage />} />
        <Route path="/my-bookings" element={<MyBookingsPage />} />
        <Route path="/" element={<CustomerHomePage />} />
        <Route path="/customer" element={<CustomerHomePage />} />
        <Route element={<ProtectedRoute roles={[ROLES.CUSTOMER]} />}>
          <Route path="/profile" element={<CustomerProfilePage />} />
        </Route>

        {/* Khu vực quản trị: Admin và Lễ tân */}
        <Route element={<ProtectedRoute roles={STAFF_ROLES} verifySession />}>
          <Route path="/" element={<Layout />}>
            <Route path="room-management" element={<RoomPage />} />
            <Route path="bookings" element={<BookingPage />} />
            <Route path="services" element={<ServicePage />} />
            <Route path="service-usage" element={<ServiceUsagePage />} />
            <Route path="invoices" element={<InvoicePage />} />
            <Route path="customers" element={<CustomerPage />} />

            {/* Chỉ Admin */}
            <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="promotions" element={<PromotionPage />} />
              <Route path="reports" element={<ReportPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>
        </Route>
        </Routes>
      </BrowserRouter>
    </LanguageProvider>
  );
}

export default App;
