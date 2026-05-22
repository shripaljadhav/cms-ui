/**
 * Temporal connection settings from the environment.
 * Used when wiring @temporalio/client or Worker (Cloud: address + namespace + apiKey + TLS).
 */

export type TemporalConnectionEnv = {
  /** gRPC host:port, e.g. localhost:7233 or REGION.aws.api.temporal.io:7233 */
  address: string
  /** Namespace id; Cloud values look like `quickstart-xxx.accountid` */
  namespace: string
  /** Empty for local Docker; set for Temporal Cloud API key auth */
  apiKey: string
  /** Task queue for workers/clients once workflows exist */
  taskQueue: string
}

export function getTemporalConnectionEnv(): TemporalConnectionEnv {
  return {
    address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233',
    namespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
    apiKey: process.env.TEMPORAL_API_KEY ?? '',
    taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? 'ottcms',
  }
}

/** True when Cloud API key auth is configured (typical for Temporal Cloud). */
export function isTemporalCloudConfigured(): boolean {
  const k = process.env.TEMPORAL_API_KEY
  return typeof k === 'string' && k.length > 0
}
