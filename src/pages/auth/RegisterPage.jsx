import RegisterForm from '../../components/auth/RegisterForm'

export default function RegisterPage() {
  return (
    <section className="login-page">
      <div className="login-left glass-card">
        <div className="badge">OTT / UGC Streaming Platform</div>

        <h1 className="login-title">Onboard operators and reviewers in minutes.</h1>

        <p className="login-subtitle">
          Self-service signup for your streaming operations team. Larger organizations typically use single sign-on and
          administrator invites instead.
        </p>
      </div>

      <div className="login-right glass-card">
        <RegisterForm />
      </div>
    </section>
  )
}
