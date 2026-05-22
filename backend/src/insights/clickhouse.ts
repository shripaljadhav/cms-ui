import { createClient, type ClickHouseClient } from '@clickhouse/client'

export function isClickHouseEnabled(): boolean {
  const flag = process.env.CLICKHOUSE_ENABLED?.toLowerCase()
  if (flag === '0' || flag === 'false' || flag === 'no') return false
  const mock = process.env.CLICKHOUSE_MOCK?.toLowerCase()
  if (mock === '1' || mock === 'true' || mock === 'yes') return false
  return true
}

export function getClickhouseClient(): ClickHouseClient {
  const url = process.env.CLICKHOUSE_URL ?? 'http://localhost:8123'
  return createClient({
    url,
    ...(process.env.CLICKHOUSE_USER ? { username: process.env.CLICKHOUSE_USER } : {}),
    ...(process.env.CLICKHOUSE_PASSWORD ? { password: process.env.CLICKHOUSE_PASSWORD } : {}),
    ...(process.env.CLICKHOUSE_DB ? { database: process.env.CLICKHOUSE_DB } : {}),
  })
}
