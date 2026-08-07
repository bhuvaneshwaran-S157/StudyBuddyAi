import { useCallback, useEffect, useState } from 'react'

// Every page fetches through this hook so loading/error/data states look and
// behave the same everywhere, instead of each page re-inventing its own
// try/catch/isLoading bookkeeping. Pass `null` as the fetcher to skip
// fetching (e.g. while waiting on another value the fetch depends on).
export function useApi(fetcher, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(fetcher))
  const [error, setError] = useState('')

  const load = useCallback(() => {
    if (!fetcher) {
      return Promise.resolve()
    }

    setLoading(true)
    setError('')

    return fetcher()
      .then((result) => setData(result))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    load()
  }, [load])

  return { data, loading, error, refetch: load }
}
