import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { safePostAuthPath } from '../../lib/authRedirect'
import { getApiErrorMessage } from '../../lib/api'
import { PRODUCT_UI } from '../../config/productUi'
import FieldLabel from '../common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function LoginForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const from = location.state?.from

  const [form, setForm] = useState({
    email: '',
    password: '',
    remember: true,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setLoading(true)
    try {
      await login({
        email: form.email,
        password: form.password,
        tenantKey: 'demo',
        remember: form.remember,
      })
      navigate(safePostAuthPath(from), { replace: true })
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setError(
        msg
          ? `Sign-in failed: ${msg}`
          : 'Sign-in failed. Check your email and password.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="form-header">
        <p className="form-caption">Welcome back</p>
        <h2>Sign in to OTT CMS</h2>
        <p className="form-description">
          Sign in with your work email and password. Sessions are validated on the server.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="login-form">
        {error && <div className="inline-alert error">{error}</div>}
        <div className="form-group">
          <FieldLabel htmlFor="login-email" hint={H.auth.email}>
            Work email
          </FieldLabel>
          <input
            id="login-email"
            type="email"
            name="email"
            placeholder="name@company.com"
            value={form.email}
            onChange={handleChange}
            required
            autoComplete="email"
          />
        </div>

        <div className="form-group">
          <FieldLabel htmlFor="login-password" hint={H.auth.password}>
            Password
          </FieldLabel>
          <input
            id="login-password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={form.password}
            onChange={handleChange}
            required
            minLength={6}
            autoComplete="current-password"
          />
        </div>

        <div className="form-row">
          <label className="checkbox-row" title={H.auth.remember}>
            <input
              type="checkbox"
              name="remember"
              checked={form.remember}
              onChange={handleChange}
            />
            <span>Keep me signed in</span>
          </label>
          <span className="secure-note">JWT session · 12h</span>
        </div>

        <button type="submit" className="primary-btn full-width" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in to dashboard'}
        </button>
      </form>

      {!PRODUCT_UI ? (
        <div className="access-note">
          <strong>Demo tenant:</strong> use seeded credentials after <code>npm run db:seed</code> in{' '}
          <code>backend/</code> — <strong>admin@demo.local</strong> / <strong>admin123</strong>
        </div>
      ) : null}

      <p className="access-note" style={{ marginTop: '1rem' }}>
        Need an account?{' '}
        <Link to="/register" state={from ? { from } : undefined}>
          Create an account
        </Link>
      </p>
    </div>
  )
}
