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

// Warden pages
import WardenOverview from './pages/warden/WardenOverview'

// Admin pages
import AdminOverview from './pages/admin/AdminOverview'
import HostelsRooms from './pages/admin/HostelsRooms'
import UsersPage from './pages/admin/UsersPage'
import WardenAssignments from './pages/admin/WardenAssignments'
import FeesAdmin from './pages/admin/FeesAdmin'
import Reports from './pages/admin/Reports'
import ContactMessages from './pages/admin/ContactMessages'

// Pages shared by more than one role
import ComplaintDetail from './pages/shared/ComplaintDetail'
import ManageComplaints from './pages/shared/ManageComplaints'
import ManageApplications from './pages/shared/ManageApplications'
import ManageRooms from './pages/shared/ManageRooms'
import Residents from './pages/shared/Residents'
import Visitors from './pages/shared/Visitors'
import MaintenanceStaff from './pages/shared/MaintenanceStaff'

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
          <Route path="complaints/:id" element={<ComplaintDetail />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      {/* ---------- Warden ---------- */}
      <Route element={<ProtectedRoute roles={['warden']} />}>
        <Route path="/warden" element={<DashboardLayout />}>
          <Route index element={<WardenOverview />} />
          <Route path="applications" element={<ManageApplications />} />
          <Route path="rooms" element={<ManageRooms />} />
          <Route path="students" element={<Residents />} />
          <Route path="complaints" element={<ManageComplaints />} />
          <Route path="complaints/:id" element={<ComplaintDetail />} />
          <Route path="staff" element={<MaintenanceStaff />} />
          <Route path="visitors" element={<Visitors />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      {/* ---------- Admin ---------- */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="hostels" element={<HostelsRooms />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="wardens" element={<WardenAssignments />} />
          <Route path="applications" element={<ManageApplications />} />
          <Route path="allocations" element={<Residents />} />
          <Route path="fees" element={<FeesAdmin />} />
          <Route path="complaints" element={<ManageComplaints />} />
          <Route path="complaints/:id" element={<ComplaintDetail />} />
          <Route path="staff" element={<MaintenanceStaff />} />
          <Route path="visitors" element={<Visitors />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="reports" element={<Reports />} />
          <Route path="messages" element={<ContactMessages />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />                {/* any other URL */}
    </Routes>
  )
}
