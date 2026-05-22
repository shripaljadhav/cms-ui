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

function emptyStep(n) {
  return { step: n, action: '', expected: '', actual: '' }
}

export default function QaTestCaseEditor({ open, initial, onClose, onSave, saving }) {
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [preconditions, setPreconditions] = useState('')
  const [expectedResult, setExpectedResult] = useState('')
  const [actualResult, setActualResult] = useState('')
  const [status, setStatus] = useState('not_run')
  const [module, setModule] = useState('Manual')
  const [priority, setPriority] = useState('P2')
  const [automationSpec, setAutomationSpec] = useState('')
  const [steps, setSteps] = useState([emptyStep(1)])
  const [formError, setFormError] = useState(null)

  const isNew = !initial?.id

  useEffect(() => {
    if (!open) return
    setFormError(null)
    if (initial) {
      setId(initial.id ?? '')
      setName(initial.name ?? initial.feature ?? '')
      setDescription(initial.description ?? '')
      setPreconditions(initial.preconditions ?? '')
      setExpectedResult(initial.expectedResult ?? '')
      setActualResult(initial.actualResult ?? '')
      setStatus(initial.status ?? initial.lastRunStatus ?? 'not_run')
      setModule(initial.module ?? 'Manual')
      setPriority(initial.priority ?? 'P2')
      setAutomationSpec(initial.automationSpec ?? '')
      setSteps(
        initial.steps?.length
          ? initial.steps.map((s, i) => ({
              step: s.step ?? i + 1,
              action: s.action ?? '',
              expected: s.expected ?? '',
              actual: s.actual ?? '',
            }))
          : [emptyStep(1)],
      )
    } else {
      setId('')
      setName('')
      setDescription('')
      setPreconditions('')
      setExpectedResult('')
      setActualResult('')
      setStatus('not_run')
      setModule('Manual')
      setPriority('P2')
      setAutomationSpec('')
      setSteps([emptyStep(1)])
    }
  }, [open, initial])

  if (!open) return null

  const updateStep = (index, field, value) => {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value, step: i + 1 } : { ...s, step: i + 1 })),
    )
  }

  const addStep = () => setSteps((prev) => [...prev, emptyStep(prev.length + 1)])
  const removeStep = (index) => {
    setSteps((prev) => {
      if (prev.length <= 1) return prev
      return prev.filter((_, i) => i !== index).map((s, i) => ({ ...s, step: i + 1 }))
    })
  }

  const submit = (e) => {
    e.preventDefault()
    const tid = id.trim().toUpperCase()
    const tname = name.trim()
    if (isNew && !tid) {
      setFormError('Test ID is required.')
      return
    }
    if (!tname) {
      setFormError('Test name is required.')
      return
    }
    if (!expectedResult.trim()) {
      setFormError('Expected result is required.')
      return
    }
    const cleanSteps = steps
      .filter((s) => s.action.trim() || s.expected.trim())
      .map((s, i) => ({
        step: i + 1,
        action: s.action.trim(),
        expected: s.expected.trim(),
        actual: s.actual?.trim() || undefined,
      }))
    if (!cleanSteps.length) {
      setFormError('Add at least one step with action or expected result.')
      return
    }
    onSave({
      id: tid || initial.id,
      name: tname,
      description: description.trim(),
      preconditions: preconditions.trim(),
      expectedResult: expectedResult.trim(),
      actualResult: actualResult.trim(),
      status,
      module: module.trim(),
      priority: priority.trim(),
      automationSpec: automationSpec.trim(),
      steps: cleanSteps,
    })
  }

  return (
    <div className="app-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="qa-editor-title">
      <div className="app-modal" style={{ maxWidth: '920px', width: '96vw' }}>
        <div className="app-modal-header">
          <h2 id="qa-editor-title">{isNew ? 'New test case' : `Edit ${initial.id}`}</h2>
          <button type="button" className="secondary-btn" onClick={onClose}>
            Close
          </button>
        </div>
        <form onSubmit={submit} className="app-modal-body">
          {formError ? (
            <p className="page-subtitle" role="alert" style={{ color: '#fecaca' }}>
              {formError}
            </p>
          ) : null}
          <div className="form-grid-2">
            <div className="form-field">
              <FieldLabel htmlFor="qa-id" hint={H.qa.testId}>
                Test ID
              </FieldLabel>
              <input
                id="qa-id"
                value={id}
                disabled={!isNew}
                onChange={(e) => setId(e.target.value)}
                placeholder="TC-MAN-001"
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="qa-status" hint={H.qa.status}>
                Status
              </FieldLabel>
              <select id="qa-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-name" hint={H.qa.testName}>
                Test name
              </FieldLabel>
              <input id="qa-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-desc" hint={H.qa.testDescription}>
                Test description
              </FieldLabel>
              <textarea id="qa-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-pre" hint={H.qa.preconditions}>
                Pre conditions
              </FieldLabel>
              <textarea id="qa-pre" rows={2} value={preconditions} onChange={(e) => setPreconditions(e.target.value)} />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="qa-mod" hint={H.qa.module}>
                Module
              </FieldLabel>
              <input id="qa-mod" value={module} onChange={(e) => setModule(e.target.value)} />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="qa-pri" hint={H.qa.priority}>
                Priority
              </FieldLabel>
              <input id="qa-pri" value={priority} onChange={(e) => setPriority(e.target.value)} />
            </div>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-spec" hint={H.qa.automationSpec}>
                Playwright spec (optional)
              </FieldLabel>
              <input
                id="qa-spec"
                value={automationSpec}
                onChange={(e) => setAutomationSpec(e.target.value)}
                placeholder="e2e/tests/monetization.spec.js"
              />
            </div>
          </div>

          <div style={{ marginTop: '1rem' }}>
            <div className="section-header">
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
                    <th>
                      <FieldLabel hint={H.qa.stepAction}>Action</FieldLabel>
                    </th>
                    <th>
                      <FieldLabel hint={H.qa.stepExpected}>Expected</FieldLabel>
                    </th>
                    <th>
                      <FieldLabel hint={H.qa.stepActual}>Actual</FieldLabel>
                    </th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>
                        <input
                          value={s.action}
                          onChange={(e) => updateStep(i, 'action', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          value={s.expected}
                          onChange={(e) => updateStep(i, 'expected', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          value={s.actual ?? ''}
                          onChange={(e) => updateStep(i, 'actual', e.target.value)}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <button type="button" className="text-action" onClick={() => removeStep(i)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="form-grid-2" style={{ marginTop: '1rem' }}>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-exp" hint={H.qa.expectedResult}>
                Expected result
              </FieldLabel>
              <textarea id="qa-exp" rows={2} value={expectedResult} onChange={(e) => setExpectedResult(e.target.value)} required />
            </div>
            <div className="form-field" style={{ gridColumn: '1 / -1' }}>
              <FieldLabel htmlFor="qa-act" hint={H.qa.actualResult}>
                Actual result
              </FieldLabel>
              <textarea id="qa-act" rows={2} value={actualResult} onChange={(e) => setActualResult(e.target.value)} />
            </div>
          </div>

          <div className="app-modal-footer" style={{ marginTop: '1rem' }}>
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
