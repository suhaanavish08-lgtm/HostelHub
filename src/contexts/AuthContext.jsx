// AuthContext keeps track of WHO is logged in and shares it with every page.
// Usage in any component:  const { profile, signOut } = useAuth()
import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'                       // Supabase client
import * as authService from '../services/authService'           // login/logout functions

const AuthContext = createContext(null)                           // the shared "box" of auth data

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)                    // Supabase login session (or null)
  const [profile, setProfile] = useState(null)                    // row from public.profiles (role, name …)
  const [loading, setLoading] = useState(true)                    // true until we know if someone is logged in
  const [isRecovery, setIsRecovery] = useState(false)             // true after clicking a reset-password link

  // Load the profile row for a user id.
  const loadProfile = useCallback(async (userId) => {
    try {
      const data = await authService.getProfile(userId)           // fetch the row
      if (!data.is_active) {                                      // account disabled by an admin
        await supabase.auth.signOut()                             // force logout
        setProfile(null)
        return null
      }
      setProfile(data)                                            // save it in state
      return data
    } catch {
      setProfile(null)                                            // no profile found
      return null
    }
  }, [])

  useEffect(() => {
    // 1. On first load, check for an existing session (user was already logged in).
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)                                    // may be null
      if (data.session) await loadProfile(data.session.user.id)   // fetch their profile
      setLoading(false)                                           // we now know the answer
    })

    // 2. Listen for login / logout / token refresh events.
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession)                                      // keep session in sync
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true)      // came from a reset link
      if (event === 'SIGNED_OUT') setProfile(null)                // clear the profile on logout
    })
    return () => listener.subscription.unsubscribe()              // stop listening when unmounted
  }, [loadProfile])

  // Log in, then load the profile so the caller knows which dashboard to open.
  const signIn = async (email, password) => {
    const newSession = await authService.signIn(email, password)  // throws on wrong password
    setSession(newSession)
    const p = await loadProfile(newSession.user.id)
    if (!p) throw new Error('This account has been deactivated. Contact the hostel office.')
    return p                                                      // { role: 'student' | 'warden' | 'admin', … }
  }

  const signOut = async () => {                                   // log out and clear state
    await authService.signOut()
    setSession(null)
    setProfile(null)
  }

  const refreshProfile = () => (session ? loadProfile(session.user.id) : null) // reload after editing profile

  const value = { session, profile, loading, isRecovery, setIsRecovery, signIn, signOut, refreshProfile }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider> // share with children
}

// Hook to read the auth data from any component.
export const useAuth = () => useContext(AuthContext)
