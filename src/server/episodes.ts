// SUNUCU TARAFI: Bölüm arşivi (kaydedilen podcast bölümleri) ve bölüm içi anlamsal arama.
//
// - podcast_episodes: başlık, senaryo, zaman damgalı konuşma parçaları (segments), süre.
// - podcast_episode_audio: ses kaydı 4 MB'lık parçalar hâlinde (kalıcı disk gerekmez, Range ile oynatılır).
// - semantic_embeddings: senaryonun zaman damgalı pencerelerinin Gemini Embedding 2 vektörleri.
//
// Depolama modu açılışta seçilir: "CREATE EXTENSION vector" başarılıysa pgvector, değilse (canlıdaki
// postgres:18-alpine) real[] kolonu + uygulama içi kosinüs ("dizi" modu). Mevcut tablolara dokunulmaz.

import { createHash, randomUUID } from 'node:crypto'
import { chunkSegments, type EpisodeSegment, type TimingKind } from '@/lib/episode-timeline'
import { cosine, embed, embeddingModel, isSemanticEnabled, l2normalize, toPgVector } from '@/server/semantic/embeddings'

if (typeof window !== 'undefined') {
  throw new Error('src/server/episodes.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.')
}

export interface SqlClient {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }>
}
export type Embedder = (inputs: string[]) => Promise<number[][]>
export type StorageMode = 'pgvector' | 'array'

export const AUDIO_PART_BYTES = 4 * 1024 * 1024
export const ENTITY_TYPE = 'episode_chunk'
const MAX_SCRIPT_CHARS = 200_000
const MAX_SEGMENTS = 3000
const AUDIO_MIMES = new Set(['audio/wav', 'audio/mpeg', 'audio/mp3', 'audio/webm', 'audio/ogg', 'audio/mp4'])

const envNumber = (name: string, fallback: number) => {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}
export const maxAudioBytes = () => envNumber('PODCAST_ARCHIVE_MAX_AUDIO_MB', 100) * 1024 * 1024
const maxEpisodesPerOwner = () => envNumber('PODCAST_ARCHIVE_MAX_EPISODES', 200)

const EPISODE_SCHEMA = `
CREATE TABLE IF NOT EXISTS podcast_episodes (
  id               uuid PRIMARY KEY,
  owner_id         text NOT NULL,
  title            text NOT NULL,
  script           text NOT NULL,
  segments         jsonb NOT NULL DEFAULT '[]'::jsonb,
  timing           text NOT NULL DEFAULT 'estimated',
  duration_seconds real NOT NULL DEFAULT 0,
  audio_mime       text,
  audio_bytes      bigint NOT NULL DEFAULT 0,
  audio_ready      boolean NOT NULL DEFAULT false,
  content_hash     text NOT NULL,
  indexed_hash     text,
  indexed_at       timestamptz,
  index_error      text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS podcast_episodes_owner_idx ON podcast_episodes (owner_id, created_at DESC);
CREATE TABLE IF NOT EXISTS podcast_episode_audio (
  episode_id uuid NOT NULL REFERENCES podcast_episodes(id) ON DELETE CASCADE,
  part_no    int  NOT NULL,
  data       bytea NOT NULL,
  PRIMARY KEY (episode_id, part_no)
);
`

const embeddingTable = (mode: StorageMode) => `
CREATE TABLE IF NOT EXISTS semantic_embeddings (
  id              BIGSERIAL PRIMARY KEY,
  entity_type     TEXT NOT NULL,
  entity_id       TEXT NOT NULL,
  chunk_no        INT  NOT NULL DEFAULT 0,
  modality        TEXT NOT NULL,
  content_hash    TEXT NOT NULL,
  content_preview TEXT,
  model           TEXT NOT NULL,
  dim             INT  NOT NULL,
  embedding       ${mode === 'pgvector' ? 'vector(768)' : 'REAL[]'} NOT NULL,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, chunk_no, modality, model)
);
CREATE INDEX IF NOT EXISTS semantic_embeddings_entity ON semantic_embeddings (entity_type, entity_id);
`

export interface EpisodeInput {
  title: string
  script: string
  segments: EpisodeSegment[]
  timing: TimingKind
  durationSeconds: number
  audioMime: string | null
  audioBytes: number
}

export interface EpisodeSummary {
  id: string
  title: string
  durationSeconds: number
  timing: TimingKind
  audioReady: boolean
  createdAt: string
  preview: string
}

export interface EpisodeDetail extends EpisodeSummary {
  segments: EpisodeSegment[]
  audioMime: string | null
  audioBytes: number
}

export interface SearchMoment {
  start: number
  end: number
  text: string
  score: number
  segment: number
}

export interface SearchResult {
  id: string
  title: string
  score: number
  durationSeconds: number
  moments: SearchMoment[]
}

/** Gelen bölüm verisini doğrular; hata varsa Türkçe ileti döner. */
export function validateEpisodeInput(body: unknown): { ok: true; value: EpisodeInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Bölüm bilgisi eksik.' }
  const b = body as Record<string, unknown>
  const title = typeof b.title === 'string' ? b.title.replace(/\s+/g, ' ').trim().slice(0, 160) : ''
  const script = typeof b.script === 'string' ? b.script.trim() : ''
  if (!title) return { ok: false, error: 'Bölüm adı gerekli.' }
  if (!script || script.length > MAX_SCRIPT_CHARS) return { ok: false, error: 'Senaryo boş ya da çok uzun.' }
  const duration = Number(b.durationSeconds)
  if (!Number.isFinite(duration) || duration < 0 || duration > 4 * 3600) return { ok: false, error: 'Süre geçersiz.' }
  if (!Array.isArray(b.segments) || b.segments.length === 0 || b.segments.length > MAX_SEGMENTS) {
    return { ok: false, error: 'Konuşma parçaları geçersiz.' }
  }
  const segments: EpisodeSegment[] = []
  for (const raw of b.segments) {
    const s = raw as Record<string, unknown>
    const start = Number(s?.start)
    const end = Number(s?.end)
    if ((s?.speaker !== 'male' && s?.speaker !== 'female') || typeof s.text !== 'string' || !s.text.trim() ||
        !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || end > duration + 5) {
      return { ok: false, error: 'Konuşma parçaları geçersiz.' }
    }
    segments.push({ speaker: s.speaker, text: s.text.slice(0, 8000), start, end })
  }
  const audioBytes = Number(b.audioBytes ?? 0)
  const audioMime = typeof b.audioMime === 'string' ? b.audioMime.split(';')[0].trim().toLowerCase() : null
  if (!Number.isSafeInteger(audioBytes) || audioBytes < 0 || audioBytes > maxAudioBytes()) {
    return { ok: false, error: `Ses kaydı en fazla ${Math.round(maxAudioBytes() / 1024 / 1024)} MB olabilir.` }
  }
  if (audioBytes > 0 && (!audioMime || !AUDIO_MIMES.has(audioMime))) return { ok: false, error: 'Ses biçimi desteklenmiyor.' }
  return {
    ok: true,
    value: {
      title, script, segments, durationSeconds: duration, audioBytes,
      audioMime: audioBytes > 0 ? audioMime : null,
      timing: b.timing === 'exact' ? 'exact' : 'estimated',
    },
  }
}

const sha = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 32)
const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

function episodeHash(title: string, segments: EpisodeSegment[]) {
  return sha(JSON.stringify([title, segments.map((s) => [s.speaker, s.text, s.start])]))
}

interface EpisodeRow {
  id: string
  title: string
  script: string
  segments: EpisodeSegment[] | string
  timing: TimingKind
  duration_seconds: number
  audio_mime: string | null
  audio_bytes: string | number
  audio_ready: boolean
  created_at: Date | string
}

const parseJson = <T,>(value: T | string): T => (typeof value === 'string' ? JSON.parse(value) as T : value)

function summarize(row: EpisodeRow): EpisodeSummary {
  const segments = parseJson(row.segments)
  return {
    id: row.id,
    title: row.title,
    durationSeconds: Number(row.duration_seconds) || 0,
    timing: row.timing === 'exact' ? 'exact' : 'estimated',
    audioReady: Boolean(row.audio_ready),
    createdAt: new Date(row.created_at).toISOString(),
    preview: (segments[0]?.text ?? row.script ?? '').slice(0, 220),
  }
}

/** Türkçe büyük/küçük harf ve aksan farkını yok sayarak karşılaştırma için sadeleştirir. */
export function foldText(value: string): string {
  return value.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i')
}

interface ChunkRow {
  entity_id: string
  chunk_no: number
  content_preview: string | null
  metadata: { start?: number; end?: number; firstSegment?: number } | string
  embedding: number[] | string
  title: string
  duration_seconds: number
}

const toVector = (value: number[] | string): number[] =>
  typeof value === 'string' ? JSON.parse(value.startsWith('{') ? `[${value.slice(1, -1)}]` : value) : value.map(Number)

/** Bölüm arşivi ve anlamsal arama. SQL istemcisi ve embedder dışarıdan verilir (testte pglite + sahte embedder). */
export class EpisodeStore {
  private modeReady?: Promise<StorageMode>
  private ownerCache = new Map<string, { at: number; rows: ChunkRow[] }>()
  lastRunAt: string | null = null
  lastError: string | null = null
  private running = false

  constructor(private readonly sql: SqlClient, private readonly embedder: Embedder = embed) {}

  /** Şemayı idempotent kurar ve depolama modunu döner. Hata olursa bir sonraki çağrıda yeniden dener. */
  mode(): Promise<StorageMode> {
    if (!this.modeReady) {
      this.modeReady = this.setup().catch((error) => {
        this.modeReady = undefined
        throw error
      })
    }
    return this.modeReady
  }

  private async setup(): Promise<StorageMode> {
    let vectorAvailable = false
    try {
      await this.sql.query('CREATE EXTENSION IF NOT EXISTS vector')
      vectorAvailable = true
    } catch {
      console.log('[semantic] pgvector yok; dizi modu (real[] + uygulama içi kosinüs) kullanılacak')
    }
    await this.exec(EPISODE_SCHEMA)
    const existing = await this.sql.query<{ udt_name: string }>(
      `SELECT udt_name FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'semantic_embeddings' AND column_name = 'embedding'`,
    )
    let mode: StorageMode = existing.rows[0]
      ? (existing.rows[0].udt_name === 'vector' ? 'pgvector' : 'array')
      : (vectorAvailable ? 'pgvector' : 'array')
    try {
      await this.exec(embeddingTable(mode))
    } catch (error) {
      if (mode !== 'pgvector') throw error
      mode = 'array'
      await this.exec(embeddingTable(mode))
    }
    if (mode === 'pgvector') {
      await this.sql.query(
        'CREATE INDEX IF NOT EXISTS semantic_embeddings_hnsw ON semantic_embeddings USING hnsw (embedding vector_cosine_ops)',
      ).catch(() => undefined)
    }
    return mode
  }

  /** Çok komutlu şemayı komut komut çalıştırır (hazır ifade kullanan istemcilerle de uyumlu). */
  private async exec(schema: string) {
    for (const statement of schema.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
      await this.sql.query(statement)
    }
  }

  // ---------- Bölümler ----------

  async createEpisode(ownerId: string, input: EpisodeInput): Promise<{ id: string } | { error: string }> {
    await this.mode()
    const count = await this.sql.query<{ n: string | number }>('SELECT count(*) AS n FROM podcast_episodes WHERE owner_id = $1', [ownerId])
    if (Number(count.rows[0]?.n ?? 0) >= maxEpisodesPerOwner()) {
      return { error: `En fazla ${maxEpisodesPerOwner()} bölüm saklanabilir. Yeni bölüm için eskilerden birini silin.` }
    }
    const id = randomUUID()
    await this.sql.query(
      `INSERT INTO podcast_episodes (id, owner_id, title, script, segments, timing, duration_seconds, audio_mime, audio_bytes, audio_ready, content_hash)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11)`,
      [id, ownerId, input.title, input.script, JSON.stringify(input.segments), input.timing, input.durationSeconds,
        input.audioMime, input.audioBytes, false, episodeHash(input.title, input.segments)],
    )
    return { id }
  }

  /** Ses kaydının bir parçasını yazar; tüm parçalar geldiğinde kaydı "hazır" (oynatılabilir) yapar. */
  async putAudioPart(ownerId: string, id: string, partNo: number, bytes: Uint8Array): Promise<{ ok: true; ready: boolean } | { ok: false; status: number; error: string }> {
    if (!isUuid(id)) return { ok: false, status: 404, error: 'Bölüm bulunamadı.' }
    await this.mode()
    const found = await this.sql.query<{ audio_bytes: string | number }>(
      'SELECT audio_bytes FROM podcast_episodes WHERE id = $1 AND owner_id = $2', [id, ownerId])
    if (!found.rows[0]) return { ok: false, status: 404, error: 'Bölüm bulunamadı.' }
    const total = Number(found.rows[0].audio_bytes)
    const parts = Math.ceil(total / AUDIO_PART_BYTES)
    const expected = partNo === parts - 1 ? total - partNo * AUDIO_PART_BYTES : AUDIO_PART_BYTES
    if (!Number.isInteger(partNo) || partNo < 0 || partNo >= parts || bytes.length !== expected) {
      return { ok: false, status: 422, error: 'Ses parçası beklenen boyutta değil.' }
    }
    await this.sql.query(
      `INSERT INTO podcast_episode_audio (episode_id, part_no, data) VALUES ($1, $2, $3)
       ON CONFLICT (episode_id, part_no) DO UPDATE SET data = EXCLUDED.data`,
      [id, partNo, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)],
    )
    const stored = await this.sql.query<{ n: string | number; size: string | number | null }>(
      'SELECT count(*) AS n, sum(length(data)) AS size FROM podcast_episode_audio WHERE episode_id = $1', [id])
    const ready = Number(stored.rows[0]?.n) === parts && Number(stored.rows[0]?.size) === total
    if (ready) await this.sql.query('UPDATE podcast_episodes SET audio_ready = true, updated_at = now() WHERE id = $1', [id])
    return { ok: true, ready }
  }

  async listEpisodes(ownerId: string): Promise<EpisodeSummary[]> {
    await this.mode()
    const { rows } = await this.sql.query<EpisodeRow>(
      `SELECT id, title, '' AS script, segments, timing, duration_seconds, audio_mime, audio_bytes, audio_ready, created_at
         FROM podcast_episodes WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 500`, [ownerId])
    return rows.map(summarize)
  }

  async getEpisode(ownerId: string, id: string): Promise<EpisodeDetail | null> {
    if (!isUuid(id)) return null
    await this.mode()
    const { rows } = await this.sql.query<EpisodeRow>(
      `SELECT id, title, script, segments, timing, duration_seconds, audio_mime, audio_bytes, audio_ready, created_at
         FROM podcast_episodes WHERE id = $1 AND owner_id = $2`, [id, ownerId])
    const row = rows[0]
    if (!row) return null
    return { ...summarize(row), segments: parseJson(row.segments), audioMime: row.audio_mime, audioBytes: Number(row.audio_bytes) }
  }

  async deleteEpisode(ownerId: string, id: string): Promise<boolean> {
    if (!isUuid(id)) return false
    await this.mode()
    const { rows } = await this.sql.query<{ id: string }>(
      'DELETE FROM podcast_episodes WHERE id = $1 AND owner_id = $2 RETURNING id', [id, ownerId])
    if (!rows[0]) return false
    await this.sql.query('DELETE FROM semantic_embeddings WHERE entity_type = $1 AND entity_id = $2', [ENTITY_TYPE, id])
    this.ownerCache.delete(ownerId)
    return true
  }

  /** Oynatıcı için ses kaydının sahibi, biçimi ve boyutu. */
  async audioInfo(ownerId: string, id: string): Promise<{ mime: string; bytes: number } | null> {
    if (!isUuid(id)) return null
    await this.mode()
    const { rows } = await this.sql.query<{ audio_mime: string | null; audio_bytes: string | number; audio_ready: boolean }>(
      'SELECT audio_mime, audio_bytes, audio_ready FROM podcast_episodes WHERE id = $1 AND owner_id = $2', [id, ownerId])
    const row = rows[0]
    if (!row || !row.audio_ready || !row.audio_mime || Number(row.audio_bytes) <= 0) return null
    return { mime: row.audio_mime === 'audio/mp3' ? 'audio/mpeg' : row.audio_mime, bytes: Number(row.audio_bytes) }
  }

  /** Ses kaydının [start, end] bayt aralığını parçalardan okur (Range isteği için). */
  async readAudio(id: string, start: number, end: number): Promise<Uint8Array> {
    const first = Math.floor(start / AUDIO_PART_BYTES)
    const last = Math.floor(end / AUDIO_PART_BYTES)
    const { rows } = await this.sql.query<{ part_no: number; data: Uint8Array }>(
      'SELECT part_no, data FROM podcast_episode_audio WHERE episode_id = $1 AND part_no BETWEEN $2 AND $3 ORDER BY part_no',
      [id, first, last])
    const out = new Uint8Array(end - start + 1)
    let written = 0
    for (const row of rows) {
      const partStart = row.part_no * AUDIO_PART_BYTES
      const from = Math.max(start, partStart) - partStart
      const to = Math.min(end, partStart + row.data.length - 1) - partStart
      if (to < from) continue
      out.set(row.data.subarray(from, to + 1), Math.max(start, partStart) - start)
      written += to - from + 1
    }
    if (written !== out.length) throw new Error('Ses kaydı eksik')
    return out
  }

  /** Klasik arama (anahtar yoksa ya da embedding servisine ulaşılamazsa): kelime eşleşmesi + zaman damgası. */
  async classicSearch(ownerId: string, query: string, limit = 10): Promise<SearchResult[]> {
    await this.mode()
    const words = foldText(query).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2).slice(0, 8)
    if (words.length === 0) return []
    const { rows } = await this.sql.query<EpisodeRow>(
      `SELECT id, title, '' AS script, segments, timing, duration_seconds, audio_mime, audio_bytes, audio_ready, created_at
         FROM podcast_episodes WHERE owner_id = $1 ORDER BY created_at DESC LIMIT 500`, [ownerId])
    const results: SearchResult[] = []
    for (const row of rows) {
      const segments = parseJson(row.segments)
      const titleHits = words.filter((w) => foldText(row.title).includes(w)).length
      const moments: SearchMoment[] = []
      segments.forEach((segment, index) => {
        const text = foldText(segment.text)
        const hits = words.filter((w) => text.includes(w)).length
        if (hits > 0) moments.push({ start: segment.start, end: segment.end, text: segment.text.slice(0, 300), score: hits / words.length, segment: index })
      })
      if (moments.length === 0 && titleHits === 0) continue
      moments.sort((a, b) => b.score - a.score || a.start - b.start)
      const best = Math.max(moments[0]?.score ?? 0, titleHits / words.length)
      results.push({ id: row.id, title: row.title, score: best, durationSeconds: Number(row.duration_seconds) || 0, moments: moments.slice(0, 3) })
    }
    return results.sort((a, b) => b.score - a.score).slice(0, limit)
  }

  // ---------- Embedding ----------

  /** Bir bölümün zaman damgalı pencerelerini vektöre çevirir ve kaydeder (içerik değişmediyse atlar). */
  async indexEpisode(id: string): Promise<number> {
    const mode = await this.mode()
    const { rows } = await this.sql.query<EpisodeRow & { owner_id: string; content_hash: string; indexed_hash: string | null }>(
      'SELECT id, owner_id, title, segments, content_hash, indexed_hash FROM podcast_episodes WHERE id = $1', [id])
    const row = rows[0]
    if (!row || row.indexed_hash === row.content_hash) return 0
    const chunks = chunkSegments(parseJson(row.segments))
    const { model, dim } = embeddingModel()
    try {
      const vectors = await this.embedder(chunks.map((chunk) => `${row.title}\n${chunk.text}`))
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i]
        const vector = l2normalize(vectors[i])
        await this.sql.query(
          `INSERT INTO semantic_embeddings (entity_type, entity_id, chunk_no, modality, content_hash, content_preview, model, dim, embedding, metadata)
           VALUES ($1, $2, $3, 'text', $4, $5, $6, $7, $8${mode === 'pgvector' ? '::vector' : '::real[]'}, $9::jsonb)
           ON CONFLICT (entity_type, entity_id, chunk_no, modality, model) DO UPDATE SET
             content_hash = EXCLUDED.content_hash, content_preview = EXCLUDED.content_preview, dim = EXCLUDED.dim,
             embedding = EXCLUDED.embedding, metadata = EXCLUDED.metadata, created_at = now()`,
          [ENTITY_TYPE, id, chunk.chunkNo, sha(chunk.text), chunk.text.slice(0, 300), model, dim,
            mode === 'pgvector' ? toPgVector(vector) : vector,
            JSON.stringify({ start: chunk.start, end: chunk.end, firstSegment: chunk.firstSegment })],
        )
      }
      await this.sql.query('DELETE FROM semantic_embeddings WHERE entity_type = $1 AND entity_id = $2 AND (chunk_no >= $3 OR model <> $4)',
        [ENTITY_TYPE, id, chunks.length, model])
      await this.sql.query('UPDATE podcast_episodes SET indexed_hash = $2, indexed_at = now(), index_error = NULL WHERE id = $1',
        [id, row.content_hash])
      this.ownerCache.delete(row.owner_id)
      return chunks.length
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 200) : 'Bilinmeyen hata'
      await this.sql.query('UPDATE podcast_episodes SET index_error = $2 WHERE id = $1', [id, message]).catch(() => undefined)
      throw error
    }
  }

  /** Vektörü olmayan ya da içeriği değişmiş bölümleri işler. Aynı anda tek işçi çalışır. */
  async backfill(limit = envNumber('EMBEDDING_BACKFILL_LIMIT', 5000)): Promise<{ episodes: number; chunks: number }> {
    if (this.running) return { episodes: 0, chunks: 0 }
    this.running = true
    this.lastError = null
    let episodes = 0
    let chunks = 0
    try {
      await this.mode()
      const { rows } = await this.sql.query<{ id: string }>(
        `SELECT id FROM podcast_episodes WHERE indexed_hash IS DISTINCT FROM content_hash ORDER BY created_at LIMIT 1000`)
      for (const { id } of rows) {
        if (chunks >= limit) break
        try {
          chunks += await this.indexEpisode(id)
          episodes++
        } catch (error) {
          this.lastError = error instanceof Error ? error.message.slice(0, 200) : 'Bilinmeyen hata'
          console.warn('[semantic] bölüm işlenemedi:', id, this.lastError)
        }
      }
      return { episodes, chunks }
    } finally {
      this.lastRunAt = new Date().toISOString()
      this.running = false
    }
  }

  private async ownerChunks(ownerId: string): Promise<ChunkRow[]> {
    const cached = this.ownerCache.get(ownerId)
    if (cached && Date.now() - cached.at < 5 * 60_000) return cached.rows
    const mode = await this.mode()
    const { rows } = await this.sql.query<ChunkRow>(
      `SELECT s.entity_id, s.chunk_no, s.content_preview, s.metadata,
              ${mode === 'pgvector' ? 's.embedding::text' : 's.embedding'} AS embedding, e.title, e.duration_seconds
         FROM semantic_embeddings s JOIN podcast_episodes e ON e.id::text = s.entity_id
        WHERE s.entity_type = $1 AND s.model = $2 AND e.owner_id = $3`,
      [ENTITY_TYPE, embeddingModel().model, ownerId])
    const parsed = rows.map((row) => ({ ...row, embedding: toVector(row.embedding), metadata: parseJson(row.metadata) }))
    if (this.ownerCache.size > 50) this.ownerCache.clear()
    this.ownerCache.set(ownerId, { at: Date.now(), rows: parsed })
    return parsed
  }

  /** "Hangi bölümde X konuşuldu?": bölüm + en uygun anlar (zaman damgalı). */
  async semanticSearch(ownerId: string, query: string, limit = 10): Promise<SearchResult[]> {
    const mode = await this.mode()
    const [raw] = await this.embedder([query])
    const vector = l2normalize(raw)
    let scored: Array<ChunkRow & { score: number }>
    if (mode === 'pgvector') {
      const { rows } = await this.sql.query<ChunkRow & { score: number }>(
        `SELECT s.entity_id, s.chunk_no, s.content_preview, s.metadata, '' AS embedding, e.title, e.duration_seconds,
                1 - (s.embedding <=> $1::vector) AS score
           FROM semantic_embeddings s JOIN podcast_episodes e ON e.id::text = s.entity_id
          WHERE s.entity_type = $2 AND s.model = $3 AND e.owner_id = $4
          ORDER BY s.embedding <=> $1::vector LIMIT $5`,
        [toPgVector(vector), ENTITY_TYPE, embeddingModel().model, ownerId, limit * 8])
      scored = rows.map((row) => ({ ...row, score: Number(row.score), metadata: parseJson(row.metadata) }))
    } else {
      scored = (await this.ownerChunks(ownerId))
        .map((row) => ({ ...row, score: cosine(vector, row.embedding as number[]) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit * 8)
    }
    return this.refineMoments(groupMoments(scored, limit), query)
  }

  /**
   * Bir pencere birkaç konuşma içerir; anın saniyesini pencerenin içinde sorgu kelimelerinin (kök: ilk 5 harf)
   * en çok geçtiği konuşmaya kaydırır. Eşleşme yoksa pencerenin başlangıcı kalır. Ek embedding çağrısı yapmaz.
   */
  private async refineMoments(results: SearchResult[], query: string): Promise<SearchResult[]> {
    const stems = [...new Set(foldText(query).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)))]
    if (stems.length === 0 || results.length === 0) return results
    const { rows } = await this.sql.query<{ id: string; segments: EpisodeSegment[] | string }>(
      'SELECT id, segments FROM podcast_episodes WHERE id = ANY($1::uuid[])', [results.map((r) => r.id)])
    const segmentsById = new Map(rows.map((row) => [row.id, parseJson(row.segments)]))
    for (const result of results) {
      const segments = segmentsById.get(result.id)
      if (!segments) continue
      for (const moment of result.moments) {
        let best = -1
        let bestHits = 0
        for (let i = moment.segment; i < segments.length && segments[i].start < moment.end; i++) {
          const words = foldText(segments[i].text).split(/[^\p{L}\p{N}]+/u)
          const hits = stems.filter((stem) => words.some((w) => w.startsWith(stem))).length
          if (hits > bestHits) { best = i; bestHits = hits }
        }
        if (best >= 0) {
          moment.segment = best
          moment.start = segments[best].start
          moment.text = segments[best].text.slice(0, 300)
        }
      }
      // Aynı konuşmaya düşen anları tekilleştir.
      result.moments = result.moments.filter((m, i, all) => all.findIndex((o) => o.segment === m.segment) === i)
    }
    return results
  }

  /**
   * Bir bölüme anlamca en yakın diğer bölümler (bölüm vektörü = pencerelerin ortalaması).
   * Ölçümde konusu yakın bölümler 0,70 üstünde, ilgisizler 0,70 altında kaldı (SEMANTIC_SIMILAR_MIN ile ayarlanır).
   */
  async similarEpisodes(ownerId: string, id: string, limit = 4, minScore = Number(process.env.SEMANTIC_SIMILAR_MIN || 0.7)): Promise<Array<{ id: string; title: string; score: number; durationSeconds: number }>> {
    const rows = await this.ownerChunks(ownerId)
    const byEpisode = new Map<string, { title: string; duration: number; sum: number[] }>()
    for (const row of rows) {
      const vector = row.embedding as number[]
      const entry = byEpisode.get(row.entity_id) ?? { title: row.title, duration: Number(row.duration_seconds) || 0, sum: new Array(vector.length).fill(0) }
      for (let i = 0; i < vector.length; i++) entry.sum[i] += vector[i]
      byEpisode.set(row.entity_id, entry)
    }
    const target = byEpisode.get(id)
    if (!target) return []
    const targetVector = l2normalize(target.sum)
    return [...byEpisode.entries()]
      .filter(([other]) => other !== id)
      .map(([other, entry]) => ({ id: other, title: entry.title, durationSeconds: entry.duration, score: cosine(targetVector, l2normalize(entry.sum)) }))
      .filter((item) => item.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
  }

  async status() {
    const mode = await this.mode()
    const { rows } = await this.sql.query<{ total: string | number; embedded: string | number }>(
      `SELECT count(*) AS total, count(*) FILTER (WHERE indexed_hash = content_hash) AS embedded FROM podcast_episodes`)
    const total = Number(rows[0]?.total ?? 0)
    const embedded = Number(rows[0]?.embedded ?? 0)
    return { enabled: isSemanticEnabled(), mode, total, embedded, pending: total - embedded, lastRunAt: this.lastRunAt, lastError: this.lastError }
  }
}

/**
 * Pencere skorlarını bölümlere toplar: bölüm skoru en iyi anının skorudur, bölüm başına en fazla 3 an.
 * Eşikler gerçek ölçümle seçildi: ilgili anlar 0,65-0,78, ilgisiz sorgular en çok 0,62 (SEMANTIC_MIN_SCORE, SEMANTIC_GAP).
 */
export function groupMoments(scored: Array<ChunkRow & { score: number }>, limit: number, minScore = Number(process.env.SEMANTIC_MIN_SCORE || 0.63)): SearchResult[] {
  const top = scored[0]?.score ?? 0
  const floor = Math.max(minScore, top - Number(process.env.SEMANTIC_GAP || 0.08))
  const results = new Map<string, SearchResult>()
  for (const row of scored) {
    if (row.score < floor) continue
    const meta = parseJson(row.metadata)
    const result = results.get(row.entity_id) ?? { id: row.entity_id, title: row.title, score: row.score, durationSeconds: Number(row.duration_seconds) || 0, moments: [] }
    if (result.moments.length < 3) {
      result.moments.push({
        start: Number(meta.start) || 0, end: Number(meta.end) || 0, segment: Number(meta.firstSegment) || 0,
        text: (row.content_preview ?? '').replace(/^(Erkek|Kadın):\s*/, ''), score: row.score,
      })
    }
    results.set(row.entity_id, result)
  }
  return [...results.values()].sort((a, b) => b.score - a.score).slice(0, limit)
}
