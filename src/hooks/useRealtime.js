// useRealtime calls `onChange` whenever rows in a table are inserted,
// updated or deleted – live, without refreshing the page (Supabase Realtime).
// Example:  useRealtime('complaints', () => reload(true))
import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

export function useRealtime(table, onChange, filter) {
  const callback = useRef(onChange)                   // keep the latest callback without re-subscribing
  callback.current = onChange

  useEffect(() => {
    const channel = supabase
      .channel(`rt-${table}-${filter || 'all'}-${Math.random().toString(36).slice(2)}`) // unique channel name
      .on(
        'postgres_changes',                           // listen to database changes
        { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, // e.g. filter: 'user_id=eq.123'
        (payload) => callback.current(payload),       // run the callback with the changed row
      )
      .subscribe()                                    // start listening

    return () => { supabase.removeChannel(channel) }  // stop when the component unmounts
  }, [table, filter])
}
