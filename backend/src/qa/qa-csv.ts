import { BadRequestException } from '@nestjs/common'

type CatalogStep = { step: number; action: string; expected: string; actual?: string }

type TestCaseRecord = {
  id: string
  name: string
  feature: string
  description?: string
  preconditions?: string
  module: string
  priority: string
  route: string
  automationSpec: string
  automationStatus: string
  testType?: string
  source?: string
  steps: CatalogStep[]
  expectedResult: string
  actualResult?: string
  status?: string
}

const HEADERS = [
  'test id',
  'test name',
  'test description',
  'pre conditions',
  'preconditions',
  'steps',
  'expected result',
]

function parseCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"'
        i++
      } else inQ = !inQ
    } else if ((c === ',' && !inQ) || (c === '\t' && !inQ)) {
      out.push(cur.trim())
      cur = ''
    } else cur += c
  }
  out.push(cur.trim())
  return out
}

function parseStepsCell(raw: string): CatalogStep[] {
  const t = raw?.trim()
  if (!t) return [{ step: 1, action: '', expected: '' }]
  try {
    const j = JSON.parse(t)
    if (Array.isArray(j)) {
      return j.map((row, i) => ({
        step: Number(row.step) || i + 1,
        action: String(row.action ?? ''),
        expected: String(row.expected ?? row.expectedResult ?? ''),
        actual: row.actual != null ? String(row.actual) : undefined,
      }))
    }
  } catch {
    /* fall through */
  }
  const parts = t.split(/;|\n/).map((s) => s.trim()).filter(Boolean)
  return parts.map((part, i) => {
    const m = part.match(/^(\d+)[.)]\s*(.+?)(?:\s*\|\s*(.+))?$/)
    if (m) {
      return {
        step: Number(m[1]) || i + 1,
        action: m[2].trim(),
        expected: (m[3] ?? '').trim(),
      }
    }
    const pipe = part.split('|').map((s) => s.trim())
    return {
      step: i + 1,
      action: pipe[0] ?? part,
      expected: pipe[1] ?? '',
    }
  })
}

function rowToCase(cols: Record<string, string>, index: number): TestCaseRecord {
  const id =
    cols['test id']?.trim() ||
    `TC-MAN-${String(index + 1).padStart(3, '0')}`
  const name = cols['test name']?.trim() || 'Untitled test'
  return {
    id: id.toUpperCase(),
    name,
    feature: name,
    description: cols['test description']?.trim() || '',
    preconditions: cols['pre conditions']?.trim() || cols['preconditions']?.trim() || '',
    module: 'Manual',
    priority: 'P2',
    route: '',
    automationSpec: '',
    automationStatus: 'manual',
    testType: 'manual',
    source: 'upload',
    steps: parseStepsCell(cols['steps'] ?? ''),
    expectedResult: cols['expected result']?.trim() || '',
    actualResult: '',
    status: 'not_run',
  }
}

export function parseTestCaseCsv(text: string): TestCaseRecord[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim())
  if (lines.length === 0) throw new BadRequestException('CSV is empty')

  const first = parseCsvLine(lines[0]).map((h) => h.toLowerCase())
  const isHeader = first.some((h) => HEADERS.includes(h))
  const dataLines = isHeader ? lines.slice(1) : lines
  const headers = isHeader
    ? first
    : ['test id', 'test name', 'test description', 'pre conditions', 'steps', 'expected result']

  const cases: TestCaseRecord[] = []
  for (let i = 0; i < dataLines.length; i++) {
    const cells = parseCsvLine(dataLines[i])
    if (cells.every((c) => !c.trim())) continue
    const cols: Record<string, string> = {}
    headers.forEach((h, idx) => {
      cols[h] = cells[idx] ?? ''
    })
    cases.push(rowToCase(cols, cases.length))
  }
  if (!cases.length) throw new BadRequestException('No test rows found in CSV')
  return cases
}

export const QA_CSV_TEMPLATE = [
  'Test ID,Test Name,Test Description,Pre conditions,Steps,Expected Result',
  'TC-MAN-001,Login with valid operator,Verify admin can access CMS,User exists and tenant is active,"1. Open login page | Login form loads;2. Submit valid credentials | Dashboard loads",Operator lands on dashboard with sidebar',
].join('\n')
