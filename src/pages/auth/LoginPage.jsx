import LoginForm from '../../components/auth/LoginForm'
import { PRODUCT_UI } from '../../config/productUi'

export default function LoginPage() {
  return (
    <section className="login-page">
      <div className="login-left glass-card">
        <div className="badge">OTT CMS Studio</div>

        <h1 className="login-title">Manage content, distribution, and monetization in one place.</h1>

        {PRODUCT_UI ? (
          <p className="login-subtitle">Sign in with your organization account.</p>
        ) : (
          <>
            <p className="login-subtitle">
              Built for OTT teams handling long-form video, live, ads, subscriptions, and multi-brand services.
            </p>
            <div className="login-metrics">
              <div className="metric-card">
                <h3>124K+</h3>
                <p>Assets managed</p>
              </div>
              <div className="metric-card">
                <h3>38</h3>
                <p>Distribution regions</p>
              </div>
              <div className="metric-card">
                <h3>99.99%</h3>
                <p>Operational uptime</p>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="login-right glass-card">
        <LoginForm />
      </div>
    </section>
  )
}
