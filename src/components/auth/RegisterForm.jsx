import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { safePostAuthPath } from '../../lib/authRedirect'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function RegisterForm() {
  const navigate = useNavigate()
  const location = useLocation()
  const { register } = useAuth()
  const from = location.state?.from

  const [form, setForm] = useState({
    email: '',
    password: '',
    confirm: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('Passwords do not match.')
      return
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setLoading(true)
    try {
      await register({ email: form.email, password: form.password, tenantKey: 'demo', remember: true })
      navigate(safePostAuthPath(from), { replace: true })
    } catch (err) {
      const msg = getApiErrorMessage(err)
      setError(
        msg
          ? `Registration failed: ${msg}`
          : 'Registration failed. This email may already be registered.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="form-header">
        <p className="form-caption">Create an account</p>
        <h2>Join OTT CMS</h2>
        <p className="form-description">
          Register with email and password on the <strong>demo</strong> tenant. An administrator can assign roles later.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="login-form">
        {error && <div className="inline-alert error">{error}</div>}
        <div className="form-group">
          <FieldLabel htmlFor="register-email" hint={H.auth.email}>
            Work email
          </FieldLabel>
          <input
            id="register-email"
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
          <FieldLabel htmlFor="register-password" hint={H.auth.password}>
            Password
          </FieldLabel>
          <input
            id="register-password"
            type="password"
            name="password"
            placeholder="At least 6 characters"
            value={form.password}
            onChange={handleChange}
            required
            minLength={6}
            autoComplete="new-password"
          />
        </div>

        <div className="form-group">
          <FieldLabel htmlFor="register-confirm" hint={H.auth.confirmPassword}>
            Confirm password
          </FieldLabel>
          <input
            id="register-confirm"
            type="password"
            name="confirm"
            placeholder="Repeat password"
            value={form.confirm}
            onChange={handleChange}
            required
            minLength={6}
            autoComplete="new-password"
          />
        </div>

        <button type="submit" className="primary-btn full-width" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="access-note" style={{ marginTop: '1.25rem' }}>
        Already have an account?{' '}
        <Link to="/login" state={from ? { from } : undefined}>
          Sign in
        </Link>
      </p>
    </div>
  )
}
