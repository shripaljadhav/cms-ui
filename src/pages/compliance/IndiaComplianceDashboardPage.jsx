import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'

export default function IndiaComplianceDashboardPage() {
  const { data, loading, error, retry } = useTenantApiObject('/api/compliance/india/dashboard')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportErr, setReportErr] = useState(null)
  const [reportData, setReportData] = useState(null)

  const generateReport = async () => {
    setReportBusy(true)
    setReportErr(null)
    try {
      const q = buildTenantQuery()
      const res = await apiPost(`/api/compliance/india/reports/generate?${q}`, {})
      setReportData(res)
    } catch (e) {
      setReportErr(getApiErrorMessage(e))
    } finally {
      setReportBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Compliance · India (IT Rules 2021)"
      title="India compliance dashboard"
      subtitle="Classification coverage, GRO SLA posture, officer roster completeness, and regulatory reporting."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link className="secondary-btn" to="/compliance/india/gro">
            GRO cases
          </Link>
          <Link className="secondary-btn" to="/compliance/india/officers">
            Officer roster
          </Link>
          <button type="button" className="primary-btn" disabled={reportBusy} onClick={generateReport}>
            {reportBusy ? 'Generating…' : 'Generate monthly report'}
          </button>
        </div>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {reportErr ? <FetchErrorBanner message={reportErr} onRetry={() => setReportErr(null)} /> : null}

      <div className="dashboard-grid" style={{ marginBottom: 24 }}>
        {[
          { label: 'Titles missing classification', value: data?.unclassifiedCount ?? '—', tone: data?.unclassifiedCount > 0 ? 'review' : 'active' },
          { label: 'Open GRO cases', value: data?.openCasesCount ?? '—', tone: 'default' },
          { label: 'SLA breached cases', value: data?.slaBreachedCount ?? '—', tone: data?.slaBreachedCount > 0 ? 'review' : 'active' },
          {
            label: 'Officer roster',
            value: data?.officerRosterComplete ? 'Complete' : 'Incomplete',
            tone: data?.officerRosterComplete ? 'active' : 'review',
          },
        ].map((card) => (
          <div key={card.label} className="dashboard-card">
            <p className="section-eyebrow">{card.label}</p>
            <p className="metric-value" style={{ marginTop: 8 }}>
              {loading ? '…' : card.value}
            </p>
            <span className={`status-chip ${card.tone === 'review' ? 'review' : card.tone === 'active' ? 'active' : ''}`} style={{ marginTop: 8, display: 'inline-block' }}>
              {card.tone === 'review' ? 'Attention' : card.tone === 'active' ? 'OK' : '—'}
            </span>
          </div>
        ))}
      </div>

      {reportData ? (
        <div className="dashboard-card">
          <h2 className="section-header">Latest generated report</h2>
          <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
            Snapshot for compliance review. Download or archive outside the app if your policy requires it.
          </p>
          <div className="asset-info-table">
            <div className="asset-info-row">
              <span>Generated</span>
              <strong>
                {reportData.generatedAt
                  ? new Date(reportData.generatedAt).toLocaleString()
                  : '—'}
              </strong>
            </div>
            <div className="asset-info-row">
              <span>GRO cases (total)</span>
              <strong>{reportData.totalCases ?? '—'}</strong>
            </div>
            <div className="asset-info-row">
              <span>Resolved</span>
              <strong>{reportData.resolvedCases ?? '—'}</strong>
            </div>
            <div className="asset-info-row">
              <span>Pending</span>
              <strong>{reportData.pendingCases ?? '—'}</strong>
            </div>
            <div className="asset-info-row">
              <span>SLA breached</span>
              <strong>{reportData.slaBreachedCases ?? '—'}</strong>
            </div>
            <div className="asset-info-row">
              <span>Titles with classification</span>
              <strong>
                {reportData.classifiedPercent != null ? `${reportData.classifiedPercent}%` : '—'}
              </strong>
            </div>
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
