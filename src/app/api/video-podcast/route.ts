import { NextRequest } from 'next/server'
import { isVideoDatabaseConfigured, query, transaction } from '@/server/db'
import { clientIp, envNumber, isSameOrigin, json, RateLimiter, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard'
import { getSessionUser, isAuthConfigured } from '@/server/session'
import { fetchHeyGenVideo, parseVideoRequest, submitHeyGenVideo, videoJobIdPattern, VideoPodcastError } from '@/server/video-podcast'
import type { VideoJob, VideoJobStatus } from '@/lib/video-avatars'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

interface JobRow {
  id: string
  owner_id: string
  title: string
  input_hash: string
  provider_id: string | null
  status: VideoJobStatus
  created_at: Date
}

const statusLimit = new RateLimiter(20, 1000, 60_000)
const submitLimit = new RateLimiter(5, 60, 60_000)
const replayWindowMs = 23 * 60 * 60 * 1000

function response(body: unknown, status = 200) {
  return json(body, status, { 'Cache-Control': 'private, no-store' })
}

function jobView(row: JobRow, videoUrl?: string): VideoJob {
  return { id: row.id, title: row.title, status: row.status, videoUrl }
}

function serviceKey() {
  return isVideoDatabaseConfigured() && isAuthConfigured() ? process.env.HEYGEN_API_KEY?.trim() : undefined
}

function handleError(error: unknown) {
  if (error instanceof VideoPodcastError) return response({ error: error.message }, error.status)
  console.error('[video-podcast] Unexpected storage error', error instanceof Error ? error.name : 'unknown')
  return response({ error: 'Video stüdyosuna ulaşılamadı. Lütfen biraz sonra tekrar deneyin.' }, 503)
}

async function claimJob(ownerId: string, input: ReturnType<typeof parseVideoRequest>) {
  return transaction(async (client) => {
    // Quota reservation and replay detection are atomic across runtime instances.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('podcastyap.video-podcast.submit'))")
    const { rows: [existing] } = await client.query<JobRow>(
      'SELECT * FROM video_podcast_jobs WHERE id = $1', [input.requestId],
    )
    if (existing) {
      if (existing.owner_id !== ownerId || existing.input_hash !== input.inputHash) {
        throw new VideoPodcastError('Bu video isteği değiştirilemez. Yeni bir istek başlatın.', 409)
      }
      if (!existing.provider_id && existing.status === 'submitting' &&
          Date.now() - existing.created_at.getTime() >= replayWindowMs) {
        throw new VideoPodcastError('Bu isteğin süresi doldu. Yeni bir video isteği başlatın.', 409)
      }
      return existing
    }

    const { rows: [quota] } = await client.query<{ all: number; owned: number }>(
      `SELECT count(*)::int AS "all",
              count(*) FILTER (WHERE owner_id = $1)::int AS owned
       FROM video_podcast_jobs
       WHERE created_at > now() - interval '24 hours'`, [ownerId],
    )
    if (quota.all >= envNumber(process.env.VIDEO_PODCAST_DAILY_JOBS, 6) ||
        quota.owned >= envNumber(process.env.VIDEO_PODCAST_DAILY_JOBS_PER_USER, 2)) {
      throw new VideoPodcastError('Günlük video üretim sınırına ulaşıldı. Lütfen daha sonra tekrar deneyin.', 429)
    }
    const { rows: [job] } = await client.query<JobRow>(
      'INSERT INTO video_podcast_jobs (id, owner_id, title, input_hash) VALUES ($1, $2, $3, $4) RETURNING *',
      [input.requestId, ownerId, input.title, input.inputHash],
    )
    return job
  }, 'video')
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return response({ error: 'İzin verilmeyen kaynak.' }, 403)
  const user = getSessionUser(request)
  if (!user) return response({ error: 'Video hazırlamak için giriş yapın.' }, 401)
  const key = serviceKey()
  if (!key) return response({ error: 'Video üretimi şu anda kullanıma kapalı.' }, 503)
  if (!takeAll(clientIp(request), [[submitLimit, 1]])) return rateLimitedResponse(60)

  try {
    const read = await readJsonBody(request, 64 * 1024)
    if (!read.ok) return read.response
    const input = parseVideoRequest(read.body, user.id)
    const job = await claimJob(user.id, input)
    if (job.status !== 'submitting') return response({ job: jobView(job) }, 202)

    let providerId: string
    try {
      providerId = await submitHeyGenVideo(key, input)
    } catch (error) {
      if (error instanceof VideoPodcastError && error.definitive) {
        await query(
          "UPDATE video_podcast_jobs SET status = 'failed' WHERE id = $1 AND owner_id = $2 AND status = 'submitting'",
          [job.id, user.id], 'video',
        )
      }
      throw error
    }
    const [updated] = await query<JobRow>(
      `UPDATE video_podcast_jobs SET provider_id = $3, status = 'processing'
       WHERE id = $1 AND owner_id = $2 AND status = 'submitting' RETURNING *`,
      [job.id, user.id, providerId], 'video',
    )
    const [saved] = updated ? [updated] : await query<JobRow>(
      'SELECT * FROM video_podcast_jobs WHERE id = $1 AND owner_id = $2', [job.id, user.id], 'video',
    )
    return response({ job: jobView(saved) }, 202)
  } catch (error) {
    return handleError(error)
  }
}

export async function GET(request: NextRequest) {
  const key = serviceKey()
  const user = getSessionUser(request)
  const id = request.nextUrl.searchParams.get('id')
  if (!user || !key) return response({ available: Boolean(key), job: null })
  if (id !== null && !videoJobIdPattern.test(id)) return response({ error: 'Video kimliği geçersiz.' }, 400)
  if (!takeAll(clientIp(request), [[statusLimit, 1]])) return rateLimitedResponse(30)

  try {
    const [job] = id
      ? await query<JobRow>('SELECT * FROM video_podcast_jobs WHERE owner_id = $1 AND id = $2', [user.id, id], 'video')
      : await query<JobRow>('SELECT * FROM video_podcast_jobs WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 1', [user.id], 'video')
    if (!job) {
      return id ? response({ error: 'Video bulunamadı.' }, 404) : response({ available: true, job: null })
    }
    if (!job.provider_id || job.status === 'failed') return response({ available: true, job: jobView(job) })

    const result = await fetchHeyGenVideo(key, job.provider_id)
    if (result.status !== job.status && result.status !== 'processing') {
      await query('UPDATE video_podcast_jobs SET status = $3 WHERE id = $1 AND owner_id = $2 AND status = $4',
        [job.id, user.id, result.status, job.status], 'video')
    }
    const status = result.status === 'processing' && job.status === 'completed' ? job.status : result.status
    return response({ available: true, job: jobView({ ...job, status }, result.videoUrl) })
  } catch (error) {
    return handleError(error)
  }
}
