import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../api.js'
import { isOfflineError } from '../utils/format.js'

export function useApi(path, deps = []) {
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({
    loading: Boolean(path),
    data: null,
    error: '',
    offline: false,
  })

  const retry = useCallback(() => {
    setReloadKey((k) => k + 1)
  }, [])

  useEffect(() => {
    if (!path || path.includes('//') || path.includes('undefined')) {
      setState({ loading: false, data: null, error: '', offline: false })
      return undefined
    }

    const controller = new AbortController()
    let active = true
    setState((prev) => ({
      loading: true,
      data: prev.data,
      error: '',
      offline: false,
    }))

    apiRequest(path, { signal: controller.signal }).then(
      (data) => {
        if (active) setState({ loading: false, data, error: '', offline: false })
      },
      (error) => {
        if (!active || error?.name === 'AbortError') return
        setState({
          loading: false,
          data: null,
          error: error?.message || 'Request failed',
          offline: isOfflineError(error),
        })
      },
    )

    return () => {
      active = false
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, reloadKey, ...deps])

  return { ...state, retry }
}
