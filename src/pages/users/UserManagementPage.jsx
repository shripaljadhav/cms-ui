import { useCallback, useEffect, useMemo, useState } from 'react'
import FieldLabel from '../../components/common/FieldLabel'
import { getApiErrorMessage } from '../../lib/api'
import { H } from '../../lib/fieldHints'
import { deactivateUser, inviteUser, listIamRoles, listIamUsers, updateUser } from '../../lib/iamApi'

export default function UserManagementPage() {
  const [memberships, setMemberships] = useState([])
  const [roles, setRoles] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRoleId, setInviteRoleId] = useState('')
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState(null)
  const [inviteSuccess, setInviteSuccess] = useState(null)
  const [rowBusyId, setRowBusyId] = useState(null)
  const [rowError, setRowError] = useState(null)

  const load = useCallback(async (signal) => {
    setFetchError(null)
    setLoading(true)
    try {
      const results = await Promise.allSettled([listIamUsers({ signal }), listIamRoles({ signal })])
      const [uRes, rRes] = results
      const aborted =
        signal?.aborted ||
        (uRes.status === 'rejected' && uRes.reason?.name === 'AbortError') ||
        (rRes.status === 'rejected' && rRes.reason?.name === 'AbortError')
      if (aborted) return

      let errMsg = null

      if (uRes.status === 'fulfilled') {
        setMemberships(Array.isArray(uRes.value) ? uRes.value : [])
      } else {
        setMemberships([])
        errMsg = getApiErrorMessage(uRes.reason)
      }

      if (rRes.status === 'fulfilled') {
        const r = Array.isArray(rRes.value) ? rRes.value : []
        setRoles(r)
        setInviteRoleId((prev) => prev || (r[0]?.id ?? ''))
      } else {
        setRoles([])
        const roleErr = getApiErrorMessage(rRes.reason)
        errMsg = errMsg ? `${errMsg}; ${roleErr}` : roleErr
      }

      setFetchError(errMsg)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const rows = useMemo(() => {
    return memberships.map((m) => ({
      membershipId: m.id,
      userId: m.user?.id,
      name: m.user?.name || '—',
      email: m.user?.email ?? '—',
      roleId: m.role?.id ?? '',
      role: m.role?.name ?? '—',
      status: m.user?.status ?? '—',
      lastActive: m.user?.createdAt ? new Date(m.user.createdAt).toLocaleString() : '—',
    }))
  }, [memberships])

  const kpis = useMemo(() => {
    const total = rows.length
    const admins = rows.filter((r) => r.role === 'Admin').length
    const suspended = rows.filter((r) => String(r.status).toLowerCase() === 'suspended').length
    return { total, admins, suspended }
  }, [rows])

  const sendInvite = async () => {
    setInviteError(null)
    setInviteSuccess(null)
    if (!inviteEmail.trim() || !inviteRoleId) {
      setInviteError('Enter email and pick a role.')
      return
    }
    setInviteBusy(true)
    try {
      const res = await inviteUser({ email: inviteEmail.trim(), roleId: inviteRoleId })
      setInviteSuccess(res.type === 'invite_created' ? 'Invite created.' : 'Membership updated.')
      setInviteEmail('')
      await load(undefined)
    } catch (e) {
      setInviteError(getApiErrorMessage(e))
    } finally {
      setInviteBusy(false)
    }
  }

  const onRoleChange = async (userId, roleId) => {
    if (!userId || !roleId) return
    setRowError(null)
    setRowBusyId(userId)
    try {
      await updateUser(userId, { roleId })
      await load(undefined)
    } catch (e) {
      setRowError(getApiErrorMessage(e))
    } finally {
      setRowBusyId(null)
    }
  }

  const onDeactivate = async (userId, email) => {
    if (!userId) return
    if (!window.confirm(`Deactivate ${email}? They will not be able to sign in until reactivated.`)) return
    setRowError(null)
    setRowBusyId(userId)
    try {
      await deactivateUser(userId)
      await load(undefined)
    } catch (e) {
      setRowError(getApiErrorMessage(e))
    } finally {
      setRowBusyId(null)
    }
  }

  const onReactivate = async (userId) => {
    if (!userId) return
    setRowError(null)
    setRowBusyId(userId)
    try {
      await updateUser(userId, { status: 'active' })
      await load(undefined)
    } catch (e) {
      setRowError(getApiErrorMessage(e))
    } finally {
      setRowBusyId(null)
    }
  }

  return (
    <div className="user-management-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Identity & access</p>
            <h2 className="page-title">User management</h2>
            <p className="page-subtitle">Staff accounts and roles.</p>
          </div>
        </div>
      </section>

      {fetchError ? (
        <section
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
            {fetchError}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => load(undefined)}>
            Retry
          </button>
        </section>
      ) : null}

      {rowError ? (
        <section
          role="alert"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {rowError}
          </p>
        </section>
      ) : null}

      <section className="kpi-grid">
        <div className="dashboard-card kpi-card">
          <p className="card-label">Total memberships</p>
          <h3 className="card-value">{loading ? '…' : kpis.total}</h3>
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Admins</p>
          <h3 className="card-value">{loading ? '…' : kpis.admins}</h3>
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Suspended</p>
          <h3 className="card-value">{loading ? '…' : kpis.suspended}</h3>
        </div>
      </section>

      <div className="admin-layout">
        <div className="details-main-stack">
          <section className="dashboard-card">
            <div className="section-header">
              <h2>Access roster</h2>
            </div>
            <div className="table-wrap">
              <table className="dashboard-table">
                <caption className="sr-only">People and access</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    <th scope="col">Role</th>
                    <th scope="col">Joined</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6}>Loading…</td>
                    </tr>
                  ) : fetchError && rows.length === 0 ? (
                    <tr>
                      <td colSpan={6}>Roster could not be loaded.</td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No team members yet.</td>
                    </tr>
                  ) : (
                    rows.map((user) => {
                      const suspended = String(user.status).toLowerCase() === 'suspended'
                      const busy = rowBusyId === user.userId
                      return (
                        <tr key={user.membershipId}>
                          <td>{user.name}</td>
                          <td>{user.email}</td>
                          <td>
                            <select
                              className="table-inline-select"
                              aria-label={`Role for ${user.email}`}
                              value={user.roleId}
                              disabled={busy || !user.userId || !roles.length || suspended}
                              onChange={(e) => void onRoleChange(user.userId, e.target.value)}
                            >
                              {!user.roleId ? <option value="">—</option> : null}
                              {roles.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>{user.lastActive}</td>
                          <td>
                            <span className={`status-chip ${String(user.status).toLowerCase()}`}>{user.status}</span>
                          </td>
                          <td>
                            {suspended ? (
                              <button
                                type="button"
                                className="secondary-btn"
                                disabled={busy || !user.userId}
                                onClick={() => void onReactivate(user.userId)}
                              >
                                {busy ? '…' : 'Reactivate'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="secondary-btn"
                                disabled={busy || !user.userId}
                                onClick={() => void onDeactivate(user.userId, user.email)}
                              >
                                {busy ? '…' : 'Deactivate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="details-side-panel">
          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Invite user</h2>
            </div>
            <div className="side-stack">
              {inviteError ? (
                <p className="page-subtitle" role="alert" style={{ color: '#f87171' }}>
                  {inviteError}
                </p>
              ) : null}
              {inviteSuccess ? (
                <p className="page-subtitle" style={{ color: '#86efac' }}>
                  {inviteSuccess}
                </p>
              ) : null}
              <div className="form-field">
                <FieldLabel htmlFor="inv-email" hint={H.users.email}>
                  Email
                </FieldLabel>
                <input
                  id="inv-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="editor@company.com"
                  autoComplete="email"
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="inv-role" hint={H.users.role}>
                  Role
                </FieldLabel>
                <select
                  id="inv-role"
                  value={inviteRoleId}
                  onChange={(e) => setInviteRoleId(e.target.value)}
                  disabled={!roles.length}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <button className="primary-btn full-width" type="button" disabled={inviteBusy} onClick={() => void sendInvite()}>
                {inviteBusy ? 'Sending…' : 'Send invite'}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
