import { auditEventsToCsv, escapeCsvCell } from './audit-export'

describe('audit-export', () => {
  it('escapes commas and quotes in CSV cells', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"')
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""')
  })

  it('builds CSV with BOM and header', () => {
    const csv = auditEventsToCsv([
      {
        time: '2026-01-01T00:00:00.000Z',
        tenantKey: 'demo',
        actor: 'a@b.com',
        actorUserId: 'u1',
        action: 'POST /api/x',
        target: 't1',
        ip: '127.0.0.1',
        requestId: 'rid-1',
        metadata: '{}',
      },
    ])
    expect(csv.startsWith('\ufeff')).toBe(true)
    expect(csv).toContain('time,tenantKey,actor')
    expect(csv).toContain('rid-1')
  })
})
