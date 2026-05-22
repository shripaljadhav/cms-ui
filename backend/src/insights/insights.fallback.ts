/** Demo data when ClickHouse is unavailable (local dev / cloud outage). */
export const INSIGHTS_MOCK_QOE = [
  { name: 'Startup time p95', value: '1.2s', change: '-8%', target: '<1.5s' },
  { name: 'Rebuffer ratio', value: '0.38%', change: '-0.1%', target: '<0.5%' },
  { name: 'Error rate', value: '0.09%', change: '+0.02%', target: '<0.1%' },
]

