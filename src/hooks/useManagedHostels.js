// The hostels the logged-in warden/admin is allowed to manage,
// plus the hostel currently picked in the dropdown ('' = all of them).
import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useFetch } from './useFetch'
import { listManagedHostels } from '../services/hostelService'

const NO_HOSTELS = []                                               // one shared empty list (keeps React from re-running effects)

export function useManagedHostels() {
  const { profile } = useAuth()                                    // who is logged in
  const { data, loading } = useFetch(() => listManagedHostels(profile), [profile?.id]) // load their hostels
  const [hostelId, setHostelId] = useState('')                     // selected hostel filter
  return { hostels: data || NO_HOSTELS, loading, hostelId, setHostelId }
}
