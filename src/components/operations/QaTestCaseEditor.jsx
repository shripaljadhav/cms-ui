import { useEffect, useState } from 'react'
import FieldLabel from '../common/FieldLabel'
import { H } from '../../lib/fieldHints'

const STATUS_OPTIONS = [
  { value: 'not_run', label: 'Not run' },
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped', label: 'Skipped' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'manual_pass', label: 'Manual pass' },
  { value: 'manual_fail', label: 'Manual fail' },
]

const emptyStep = (n) => ({ step: n, action: '', expected: '', actual: '' })

export default function QaTestCaseEditor({ open, initial, isNew, onClose, onSave, saving }) {
  const [form, setForm] = useState(null)

  useEffect(() => {
    if (!open) return
    const base = initial ?? {}
    setForm({
      id: base.id ?? '',
      name: base.name ?? base.feature ?? '',
      description: base.description ?? '',
      preconditions: base.preconditions ?? '',
      module: base.module ?? 'Manual',
      priority: base.priority ?? 'P2',
      route: base.route ?? '',
      automationSpec: base.automationSpec ?? '',
      expectedResult: base.expectedResult ?? '',
      actualResult: base.actualResult ?? '',
      status: base.status ?? 'not_run',
      steps: base.steps?.length ? base.steps.map((s, i) => ({ ...emptyStep(i + 1), ...s, step: i + 1 })) : [emptyStep(1)],
    })
  }, [open, initial])

  if (!open || !form) return null

  const setStep = (idx, field, value) => {
    setForm((f) => {
      const steps = [...f.steps]
      steps[idx] = { ...steps[idx], [field]: value }
      return { ...f, steps }
    })
  }

  const addStep = () => {
    setForm((f) => ({ ...f, steps: [...f.steps, emptyStep(f.steps.length + 1)] }))
  }

  const removeStep = (idx) => {
    setForm((f) => {
      const steps = f.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, step: i + 1 }))
      return { ...f, steps: steps.length ? steps : [emptyStep(1)] }
    })
  }

  const submit = (e) => {
    e.preventDefault()
    onSave({
      ...form,
      id: form.id.trim().toUpperCase(),
      name: form.name.trim(),
      steps: form.steps.map((s, i) => ({
        step: i + 1,
        action: s.action.trim(),
        expected: s.expected.trim(),
        actual: s.actual?.trim() || undefined,
      })),
    })
  }

  return (
    <div className="app-modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="app-modal-panel" style={{ maxWidth: '920px', width: '96%' }} onClick={(e) => e.stopPropagation()}>
        <div className="app-modal-header">
          <h2>{isNew ? 'New test case' : `Edit ${form.id}`}</h2>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="app-modal-body">
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="qa-id" hint={H.qa.testId}>
                  Test ID
                </FieldLabel>
                <input
                  id="qa-id"
                  required
                  disabled={!isNew}
                  value={form.id}
                  onChange={(e) => setForm((f) => ({ ...f, id: e.target.value }))}
                  placeholder="TC-MAN-001"
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="qa-name" hint={H.qa.testName}>
                  Test name
                </FieldLabel>
                <input
                  id="qa-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="qa-desc" hint={H.qa.testDescription}>
                  Test description
                </FieldLabel>
                <textarea
                  id="qa-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="qa-pre" hint={H.qa.preconditions}>
                  Pre conditions
                </FieldLabel>
                <textarea
                  id="qa-pre"
                  rows={2}
                  value={form.preconditions}
                  onChange={(e) => setForm((f) => ({ ...f, preconditions: e.target.value }))}
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="qa-status" hint={H.qa.status}>
                  Status
                </FieldLabel>
                <select
                  id="qa-status"
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="qa-spec" hint={H.qa.automationSpec}>
                  Playwright spec (optional)
                </FieldLabel>
                <input
                  id="qa-spec"
                  value={form.automationSpec}
                  onChange={(e) => setForm((f) => ({ ...f, automationSpec: e.target.value }))}
                  placeholder="e2e/tests/monetization.spec.js"
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="qa-exp" hint={H.qa.expectedResult}>
                  Expected result
                </FieldLabel>
                <textarea
                  id="qa-exp"
                  required
                  rows={2}
                  value={form.expectedResult}
                  onChange={(e) => setForm((f) => ({ ...f, expectedResult: e.target.value }))}
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="qa-act" hint={H.qa.actualResult}>
                  Actual result
                </FieldLabel>
                <textarea
                  id="qa-act"
                  rows={2}
                  value={form.actualResult}
                  onChange={(e) => setForm((f) => ({ ...f, actualResult: e.target.value }))}
                />
              </div>
            </div>

            <div className="section-header" style={{ marginTop: '1rem' }}>
              <h3>Steps</h3>
              <button type="button" className="secondary-btn" onClick={addStep}>
                Add step
              </button>
            </div>
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Action</th>
                    <th>Expected</th>
                    <th>Actual</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {form.steps.map((s, idx) => (
                    <tr key={idx}>
                      <td>{s.step}</td>
                      <td>
                        <input
                          type="text"
                          value={s.action}
                          onChange={(e) => setStep(idx, 'action', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={s.expected}
                          onChange={(e) => setStep(idx, 'expected', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={s.actual ?? ''}
                          onChange={(e) => setStep(idx, 'actual', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <button type="button" className="text-action" onClick={() => removeStep(idx)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="app-modal-footer">
            <button type="button" className="secondary-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save test case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
