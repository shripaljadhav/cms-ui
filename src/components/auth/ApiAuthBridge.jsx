import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { setUnauthorizedHandler } from '../../lib/api'

/** Signs the user out and returns to sign-in when the session is no longer valid. */
export default function ApiAuthBridge() {
  const navigate = useNavigate()
  const { logout } = useAuth()

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (typeof window === 'undefined') return
      logout()
      const path = `${window.location.pathname}${window.location.search}`
      if (path.startsWith('/login') || path.startsWith('/register')) return
      navigate('/login', { replace: true, state: { from: path } })
    })
    return () => setUnauthorizedHandler(null)
  }, [navigate, logout])

  return null
}
