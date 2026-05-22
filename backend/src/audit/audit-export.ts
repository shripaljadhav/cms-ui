/** RFC-style CSV cell escaping. */
export function escapeCsvCell(value: string): string {
  const s = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export type AuditExportRow = {
  time: string
  tenantKey?: string
  actor: string
  actorUserId: string
  action: string
  target: string
  ip: string
  requestId: string
  metadata: string
}

export function auditEventsToCsv(rows: AuditExportRow[]): string {
  const header = ['time', 'tenantKey', 'actor', 'actorUserId', 'action', 'target', 'ip', 'requestId', 'metadata']
  const lines = [header.join(',')]
  for (const r of rows) {
    lines.push(
      [
        escapeCsvCell(r.time),
        escapeCsvCell(r.tenantKey ?? ''),
        escapeCsvCell(r.actor),
        escapeCsvCell(r.actorUserId),
        escapeCsvCell(r.action),
        escapeCsvCell(r.target),
        escapeCsvCell(r.ip),
        escapeCsvCell(r.requestId),
        escapeCsvCell(r.metadata),
      ].join(','),
    )
  }
  return '\ufeff' + lines.join('\n')
}
