import 'dotenv/config'
import { GetObjectCommand } from '@aws-sdk/client-s3'
import { PrismaClient } from '@prisma/client'
import { spawn } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs/promises'
import { createS3Client } from '../storage/s3.client'
import { createWriteStream } from 'node:fs'

const prisma = new PrismaClient()
const s3 = createS3Client()

async function appendLog(jobId: string, line: string) {
  await prisma.pipelineJob.update({
    where: { id: jobId },
    data: { logs: { push: line } },
  })
}

function probeDurationSec(file: string): Promise<number | null> {
  return new Promise((resolve) => {
    const p = spawn(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    )
    let out = ''
    p.stdout.on('data', (d) => {
      out += d.toString()
    })
    p.on('error', () => resolve(null))
    p.on('close', () => {
      const n = parseFloat(out.trim())
      resolve(Number.isFinite(n) ? n : null)
    })
  })
}

async function runTranscode(job: any) {
  const inputUri = job.inputUri
  if (!inputUri) throw new Error('Missing inputUri')
  if (!inputUri.startsWith('s3://')) throw new Error(`Unsupported inputUri: ${inputUri}`)
  const [, , bucket, ...keyParts] = inputUri.split('/')
  const key = keyParts.join('/')
  if (!bucket || !key) throw new Error('Invalid s3 uri')

  const downloadDir = path.resolve(process.cwd(), '..', 'media-work', job.contentId, job.id)
  await fs.mkdir(downloadDir, { recursive: true })
  const localInput = path.join(downloadDir, 'source.bin')
  const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
  const body = obj.Body
  if (!body || typeof (body as any).pipe !== 'function') throw new Error('S3 body stream missing')
  await new Promise<void>((resolve, reject) => {
    const ws = createWriteStream(localInput)
    ;(body as any).pipe(ws)
    ws.on('finish', () => resolve())
    ws.on('error', reject)
  })

  const outputDir = path.resolve(process.cwd(), '..', 'media-output', job.contentId, job.id)
  await fs.mkdir(outputDir, { recursive: true })
  const outPlaylist = path.join(outputDir, 'master.m3u8')

  // Minimal HLS ladder for local: 720p only
  const args = [
    '-y',
    '-i',
    localInput,
    '-vf',
    'scale=w=1280:h=720:force_original_aspect_ratio=decrease',
    '-c:a',
    'aac',
    '-c:v',
    'h264',
    '-preset',
    'veryfast',
    '-hls_time',
    '4',
    '-hls_playlist_type',
    'vod',
    '-hls_segment_filename',
    path.join(outputDir, 'seg_%03d.ts'),
    outPlaylist,
  ]

  await appendLog(job.id, `ffmpeg ${args.join(' ')}`)

  await new Promise<void>((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stderrTail = ''
    p.stdout.on('data', (d) => appendLog(job.id, d.toString().slice(0, 800)).catch(() => {}))
    p.stderr.on('data', (d) => {
      const s = d.toString()
      stderrTail = (stderrTail + s).slice(-1200)
      appendLog(job.id, s.slice(0, 800)).catch(() => {})
    })
    p.on('error', (e) => reject(new Error(`Cannot start ffmpeg (is it installed and on PATH?): ${String(e?.message ?? e)}`)))
    p.on('exit', (code) => {
      if (code === 0) resolve()
      else
        reject(
          new Error(
            `ffmpeg exited ${code}${stderrTail ? ` — ${stderrTail.trim().slice(-500)}` : ''}`,
          ),
        )
    })
  })

  const durationSec = await probeDurationSec(localInput)
  const contentRow = await prisma.content.findUnique({ where: { id: job.contentId } })
  const prevProc =
    contentRow?.processing && typeof contentRow.processing === 'object'
      ? (contentRow.processing as Record<string, unknown>)
      : {}
  await prisma.content.update({
    where: { id: job.contentId },
    data: {
      processing: {
        ...prevProc,
        ...(durationSec != null ? { durationSec } : {}),
        durationProbedAt: new Date().toISOString(),
      } as object,
    },
  })
  if (durationSec != null) {
    await appendLog(job.id, `ffprobe duration ${durationSec}s`)
  }

  await prisma.pipelineJob.update({
    where: { id: job.id },
    data: { status: 'succeeded', progress: 100, outputUri: outPlaylist },
  })
}

async function runPackage(job: any) {
  // For local demo, transcode already produces HLS master playlist.
  const latestTranscode = await prisma.pipelineJob.findFirst({
    where: { contentId: job.contentId, type: 'transcode', status: 'succeeded' },
    orderBy: { updatedAt: 'desc' },
  })
  if (!latestTranscode?.outputUri) throw new Error('No transcode output to package')
  await appendLog(job.id, `Using transcode output ${latestTranscode.outputUri}`)
  await prisma.pipelineJob.update({
    where: { id: job.id },
    data: { status: 'succeeded', progress: 100, outputUri: latestTranscode.outputUri, logs: { push: 'Packaging complete (local)' } },
  })
  await prisma.content.update({
    where: { id: job.contentId },
    data: { outputManifest: latestTranscode.outputUri },
  })

  const content = await prisma.content.findFirst({
    where: { id: job.contentId },
    include: { adScenario: true },
  })
  if (content) {
    const { loadAdPolicyContext } = await import('../ads/ad-policy-context')
    const { buildAdBreakPlan, extractDurationSec } = await import('../ads/ad-break-plan')
    const ctx = await loadAdPolicyContext(prisma, content.tenantId)
    const durationSec = extractDurationSec(content.processing)
    const plan = buildAdBreakPlan({
      contentId: content.id,
      genre: content.genre,
      adControls: content.adControls,
      adCustomBindings: content.adCustomBindings,
      adScenario: content.adScenario,
      ssaiConfig: ctx.primarySsai,
      durationSec,
      adsEnabled: ctx.adsEnabled,
      genreBlacklist: ctx.genreBlacklist,
      genreBlacklistEnforced: ctx.genreBlacklistEnforced,
      policyDefaults: ctx.defaultAdControls,
      targetingKeys: ctx.targetingKeys,
      vastVersion: ctx.vastVersion,
    })
    await prisma.content.update({
      where: { id: content.id },
      data: { adBreakPlan: plan as object },
    })
    await appendLog(job.id, `Ad break plan: ${plan.cues.length} cue(s), mode ${plan.delivery.mode}`)
  }
}

async function runQc(job: any) {
  const packaged = await prisma.pipelineJob.findFirst({
    where: { contentId: job.contentId, type: 'package', status: 'succeeded' },
    orderBy: { updatedAt: 'desc' },
  })
  if (!packaged?.outputUri) throw new Error('No packaged output')
  await fs.access(packaged.outputUri)
  const text = await fs.readFile(packaged.outputUri, 'utf8')
  if (!text.includes('#EXTM3U')) throw new Error('Invalid HLS playlist')
  await prisma.pipelineJob.update({
    where: { id: job.id },
    data: { status: 'succeeded', progress: 100, outputUri: packaged.outputUri, logs: { push: 'QC passed: playlist OK' } },
  })
}

async function tick() {
  const job = await prisma.pipelineJob.findFirst({
    where: { status: 'queued' },
    orderBy: { createdAt: 'asc' },
    include: { content: true },
  })
  if (!job) return

  await prisma.pipelineJob.update({
    where: { id: job.id },
    data: { status: 'running', progress: 5, logs: { push: 'Started' } },
  })

  try {
    if (job.type === 'ingest') {
      await prisma.pipelineJob.update({
        where: { id: job.id },
        data: { status: 'succeeded', progress: 100, logs: { push: `Ingested ${job.inputUri}` } },
      })
    } else if (job.type === 'transcode') {
      await runTranscode(job)
    } else if (job.type === 'package') {
      await runPackage(job)
    } else if (job.type === 'qc') {
      await runQc(job)
    } else {
      await prisma.pipelineJob.update({
        where: { id: job.id },
        data: { status: 'succeeded', progress: 100, logs: { push: `No-op local worker for ${job.type} yet` } },
      })
    }
  } catch (err: any) {
    await prisma.pipelineJob.update({
      where: { id: job.id },
      data: { status: 'failed', error: String(err?.message ?? err), logs: { push: `Failed: ${String(err?.message ?? err)}` } },
    })
  }
}

async function main() {
  // eslint-disable-next-line no-constant-condition
  while (true) {
    await tick()
    await new Promise((r) => setTimeout(r, 1000))
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

