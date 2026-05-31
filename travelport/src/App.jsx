import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ErrorBoundary from "./components/ErrorBoundary";
import AdminRoute from "./components/AdminRoute";
import UserRoute from "./components/UserRoute";
import MainLayout from "./components/MainLayout";
import ScrollToTop from "./components/ScrollToTop";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import About from "./pages/About";
import Contact from "./pages/Contact";
import RoutesPage from "./pages/Routes";
import Packages from "./pages/Packages";
import CustomPlan from "./pages/CustomPlan";
import PackagePlanner from "./pages/PackagePlanner";
import PackageDetail from "./pages/PackageDetail";
import PackageBookingSuccess from "./pages/PackageBookingSuccess";
import MyTrips from "./pages/MyTrips";
import BusSearch from "./pages/BusSearch";
import SeatSelection from "./pages/SeatSelection";
import Profile from "./pages/Profile";
import TripTracking from "./pages/TripTracking";
import PaymentReturn from "./pages/PaymentReturn";
import AdminLayout from "./admin/AdminLayout";
import AdminLogin from "./admin/pages/AdminLogin";
import AdminDashboard from "./admin/pages/AdminDashboard";
import AdminBuses from "./admin/pages/AdminBuses";
import AdminRoutes from "./admin/pages/AdminRoutes";
import AdminBookings from "./admin/pages/AdminBookings";
import AdminPackageTrips from "./admin/pages/AdminPackageTrips";
import AdminPackages from "./admin/pages/AdminPackages";
import AdminUsers from "./admin/pages/AdminUsers";
import AdminReviews from "./admin/pages/AdminReviews";
import { Navigate } from "react-router-dom";

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<MainLayout />}>
            {/* Public Routes */}
            <Route index element={<Home />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="routes" element={<RoutesPage />} />
            <Route path="packages" element={<Packages />} />
            <Route path="packages/:id" element={<PackageDetail />} />
            <Route path="custom-plan" element={
              <UserRoute>
                <CustomPlan />
              </UserRoute>
            } />
            <Route path="package-plan" element={
              <UserRoute>
                <PackagePlanner />
              </UserRoute>
            } />
            <Route path="package-booking-success" element={
              <UserRoute>
                <PackageBookingSuccess />
              </UserRoute>
            } />

            {/* User Protected Routes */}
            <Route path="buses" element={<BusSearch />} />
            <Route path="seats" element={
              <UserRoute>
                <SeatSelection />
              </UserRoute>
            } />
            <Route path="profile" element={
              <UserRoute>
                <Profile />
              </UserRoute>
            } />
            <Route path="tracking/trip/:tripId" element={
              <UserRoute>
                <TripTracking />
              </UserRoute>
            } />
            <Route path="my-trips" element={
              <UserRoute>
                <MyTrips />
              </UserRoute>
            } />
            <Route path="payment/esewa/return" element={
              <UserRoute>
                <PaymentReturn />
              </UserRoute>
            } />
            <Route path="payment/khalti/return" element={
              <UserRoute>
                <PaymentReturn />
              </UserRoute>
            } />
          </Route>

          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="buses" element={<AdminBuses />} />
            <Route path="routes" element={<AdminRoutes />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="package-trips" element={<AdminPackageTrips />} />
            <Route path="packages" element={<AdminPackages />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="reviews" element={<AdminReviews />} />
          </Route>

          {/* Catch all route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastContainer position="top-right" autoClose={3000} />
    </ErrorBoundary>
  );
}

export default App;
