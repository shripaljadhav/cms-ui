import { Injectable, Logger } from '@nestjs/common'
import { getClickhouseClient, isClickHouseEnabled } from './clickhouse'
import { INSIGHTS_MOCK_QOE } from './insights.fallback'

const EMPTY_REVENUE: { stream: string; amount: string; share: string; trend: string }[] = []

@Injectable()
export class InsightsService {
  private readonly logger = new Logger(InsightsService.name)
  private readonly client = isClickHouseEnabled() ? getClickhouseClient() : null

  private async withClickHouse<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    if (!this.client) return fallback
    try {
      return await fn()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.logger.warn(`ClickHouse unavailable (${label}), using fallback data: ${msg}`)
      return fallback
    }
  }

  async ensureSchema() {
    if (!this.client) return
    await this.client.exec({
      query: `
        CREATE TABLE IF NOT EXISTS qoe_events (
          ts DateTime,
          tenant String,
          session_id String,
          device String,
          country String,
          startup_ms UInt32,
          rebuffer_ratio Float32,
          error_code String
        ) ENGINE = MergeTree
        ORDER BY (tenant, ts)
      `,
    })

    await this.client.exec({
      query: `
        CREATE TABLE IF NOT EXISTS revenue_events (
          ts DateTime,
          tenant String,
          stream String,
          amount Float64
        ) ENGINE = MergeTree
        ORDER BY (tenant, ts)
      `,
    })
  }

  async ingestQoeEvent(ev: {
    ts?: string
    tenant: string
    session_id: string
    device?: string
    country?: string
    startup_ms?: number
    rebuffer_ratio?: number
    error_code?: string
  }) {
    if (!this.client) return
    await this.ensureSchema()
    const ts = ev.ts ? new Date(ev.ts) : new Date()
    await this.client.insert({
      table: 'qoe_events',
      values: [
        {
          ts,
          tenant: ev.tenant,
          session_id: ev.session_id,
          device: ev.device ?? 'unknown',
          country: ev.country ?? 'unknown',
          startup_ms: Math.max(0, Math.floor(ev.startup_ms ?? 0)),
          rebuffer_ratio: Number(ev.rebuffer_ratio ?? 0),
          error_code: ev.error_code ?? '',
        },
      ],
      format: 'JSONEachRow',
    })
  }

  async ingestRevenueEvent(ev: { ts?: string; tenant: string; stream: string; amount: number }) {
    if (!this.client) return
    await this.ensureSchema()
    const ts = ev.ts ? new Date(ev.ts) : new Date()
    await this.client.insert({
      table: 'revenue_events',
      values: [{ ts, tenant: ev.tenant, stream: ev.stream, amount: Number(ev.amount ?? 0) }],
      format: 'JSONEachRow',
    })
  }

  async getQoeMetrics(tenant: string) {
    return this.withClickHouse(
      'qoe-metrics',
      async () => {
        await this.ensureSchema()
        const res = await this.client!.query({
          query: `
        SELECT
          quantile(0.95)(startup_ms) AS startup_p95,
          avg(rebuffer_ratio) AS rebuffer_avg,
          avg(if(error_code != '', 1, 0)) AS error_rate
        FROM qoe_events
        WHERE tenant = {tenant:String}
          AND ts >= now() - INTERVAL 7 DAY
      `,
          query_params: { tenant },
          format: 'JSONEachRow',
        })
        const rows = await res.json<{ startup_p95: number; rebuffer_avg: number; error_rate: number }>()
        const row = rows[0] ?? { startup_p95: 0, rebuffer_avg: 0, error_rate: 0 }
        return [
          { name: 'Startup time p95', value: `${(row.startup_p95 / 1000).toFixed(2)}s`, change: '—', target: '<1.5s' },
          { name: 'Rebuffer ratio', value: `${(row.rebuffer_avg * 100).toFixed(2)}%`, change: '—', target: '<0.5%' },
          { name: 'Error rate', value: `${(row.error_rate * 100).toFixed(2)}%`, change: '—', target: '<0.1%' },
        ]
      },
      INSIGHTS_MOCK_QOE,
    )
  }

  async getRevenueBreakdown(tenant: string) {
    return this.withClickHouse(
      'revenue-breakdown',
      async () => {
        await this.ensureSchema()
        const res = await this.client!.query({
          query: `
        SELECT stream, sum(amount) AS amount
        FROM revenue_events
        WHERE tenant = {tenant:String}
          AND ts >= now() - INTERVAL 30 DAY
        GROUP BY stream
        ORDER BY amount DESC
      `,
          query_params: { tenant },
          format: 'JSONEachRow',
        })
        const rows = await res.json<{ stream: string; amount: number }>()
        if (rows.length === 0) return EMPTY_REVENUE
        const total = rows.reduce((acc, r) => acc + (r.amount ?? 0), 0) || 1
        return rows.map((r) => ({
          stream: r.stream,
          amount: `₹${r.amount.toFixed(1)}L`,
          share: `${Math.round((r.amount / total) * 100)}%`,
          trend: '—',
        }))
      },
      EMPTY_REVENUE,
    )
  }
}
