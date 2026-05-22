import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function RootRedirect() {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <div className="auth-loading-screen">
        <p className="section-eyebrow">OTT CMS</p>
        <p>Loading…</p>
      </div>
    )
  }

  return <Navigate to={status === 'authenticated' ? '/dashboard' : '/login'} replace />
}
