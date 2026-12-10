// App.jsx = the list of every page (route) in HostelHub.
import { Routes, Route } from 'react-router-dom'
import { isSupabaseConfigured } from './lib/supabase'
import ProtectedRoute from './components/ProtectedRoute'
import DashboardLayout from './layouts/DashboardLayout'
import SetupNotice from './components/SetupNotice'

// Public pages
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import CheckEmail from './pages/auth/CheckEmail'
import ForgotPassword from './pages/auth/ForgotPassword'
import ResetPassword from './pages/auth/ResetPassword'
import NotFound from './pages/NotFound'

// Student pages
import StudentOverview from './pages/student/StudentOverview'
import RoomExplorer from './pages/student/RoomExplorer'
import MyApplications from './pages/student/MyApplications'
import MyRoom from './pages/student/MyRoom'
import StudentFees from './pages/student/StudentFees'
import StudentComplaints from './pages/student/StudentComplaints'
import NewComplaint from './pages/student/NewComplaint'

// Pages every role uses (owned by Member 3)
import Announcements from './pages/shared/Announcements'
import Notifications from './pages/shared/Notifications'
import Profile from './pages/shared/Profile'

// Warden & admin pages → added by Member 4

export default function App() {
  if (!isSupabaseConfigured) return <SetupNotice />          // .env missing → explain how to fix it

  return (
    <Routes>
      {/* ---------- Public ---------- */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/check-email" element={<CheckEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* ---------- Student ---------- */}
      <Route element={<ProtectedRoute roles={['student']} />}>
        <Route path="/student" element={<DashboardLayout />}>
          <Route index element={<StudentOverview />} />
          <Route path="rooms" element={<RoomExplorer />} />
          <Route path="applications" element={<MyApplications />} />
          <Route path="my-room" element={<MyRoom />} />
          <Route path="fees" element={<StudentFees />} />
          <Route path="complaints" element={<StudentComplaints />} />
          <Route path="complaints/new" element={<NewComplaint />} />
          {/* complaints/:id (complaint detail) → added by Member 4 */}
          <Route path="announcements" element={<Announcements />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      {/* Warden & admin pages → added by Member 4 */}

      <Route path="*" element={<NotFound />} />                {/* any other URL */}
    </Routes>
  )
}
