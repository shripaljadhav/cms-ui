import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function GuestOnly({ children }) {
  const { status } = useAuth()

  if (status === 'loading') {
    return (
      <div className="auth-loading-screen">
        <p className="section-eyebrow">OTT CMS</p>
        <p>Loading…</p>
      </div>
    )
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }

  return children
}
