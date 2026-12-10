// Guards dashboard pages:
//  • not logged in       → send to /login
//  • wrong role          → send to your own dashboard
//  • correct role        → show the page
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ROLE_HOME } from '../utils/constants'
import FullPageLoader from './FullPageLoader'

export default function ProtectedRoute({ roles }) {
  const { session, profile, loading } = useAuth()            // current login state
  const location = useLocation()                             // the page they tried to open

  if (loading) return <FullPageLoader />                     // still checking
  if (!session || !profile) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} /> // remember where they wanted to go
  }
  if (!roles.includes(profile.role)) return <Navigate to={ROLE_HOME[profile.role]} replace /> // wrong dashboard
  return <Outlet />                                          // allowed → render the nested page
}
