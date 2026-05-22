/**
 * Accessible inline alert when a screen fails to load data, with optional retry.
 */
export default function FetchErrorBanner({ message, onRetry }) {
  if (!message) return null
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="dashboard-card"
      style={{
        marginBottom: '1rem',
        borderColor: 'rgba(248, 113, 113, 0.35)',
        background: 'rgba(127, 29, 29, 0.2)',
      }}
    >
      <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
        {message}
      </p>
      {onRetry ? (
        <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  )
}
