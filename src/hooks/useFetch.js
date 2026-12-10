// useFetch runs an async function (usually a service call) and tracks
// loading / error / data for you.
// Example:  const { data, loading, error, reload } = useFetch(() => listRooms(), [])
import { useState, useEffect, useCallback, useRef } from 'react'
import { friendlyError } from '../utils/errors'

export function useFetch(fetcher, deps = []) {
  const [data, setData] = useState(null)              // the result
  const [loading, setLoading] = useState(true)        // true while waiting
  const [error, setError] = useState('')              // readable error message
  const fetcherRef = useRef(fetcher)                  // always call the latest version of fetcher
  fetcherRef.current = fetcher

  // quiet = true reloads in the background without showing skeletons again
  const reload = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true)                      // show loading state
    setError('')                                      // clear old error
    try {
      setData(await fetcherRef.current())             // run the request and store the result
    } catch (err) {
      setError(friendlyError(err))                    // store a readable message
    } finally {
      setLoading(false)                               // done either way
    }
  }, [])

  useEffect(() => { reload() }, deps)                 // run again when deps change

  return { data, setData, loading, error, reload }
}
