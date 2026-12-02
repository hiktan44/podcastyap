// SUNUCU TARAFI: PostgreSQL bağlantısı ve şema. DATABASE_URL yalnız sunucuda (Coolify ortam değişkeni).
// Şema ilk sorguda "IF NOT EXISTS" ile kurulur; ayrı bir göç aracı gerekmez.

import { Pool, type PoolClient, type QueryResultRow } from 'pg';

if (typeof window !== 'undefined') {
  throw new Error('src/server/db.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email             text NOT NULL,
  name              text NOT NULL,
  password_hash     text,
  google_sub        text UNIQUE,
  email_verified_at timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose    text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  expires_at timestamptz NOT NULL,
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON auth_tokens (user_id, purpose);

`;

const VIDEO_SCHEMA = `
CREATE TABLE IF NOT EXISTS video_podcast_jobs (
  id            uuid PRIMARY KEY,
  owner_id      text NOT NULL,
  title         text NOT NULL,
  input_hash    text NOT NULL,
  provider_id   text,
  status        text NOT NULL DEFAULT 'submitting'
    CHECK (status IN ('submitting', 'processing', 'completed', 'failed')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS video_podcast_jobs_owner_idx ON video_podcast_jobs (owner_id, created_at DESC);
`;

type DatabaseScope = 'accounts' | 'video'
interface Connection {
  pool: Pool;
  schemaReady?: Promise<void>;
}

const connections: Partial<Record<DatabaseScope, Connection>> = {};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function isVideoDatabaseConfigured(): boolean {
  return Boolean(databaseUrl('video'));
}

function databaseUrl(scope: DatabaseScope): string | undefined {
  return scope === 'video'
    ? process.env.VIDEO_PODCAST_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim()
    : process.env.DATABASE_URL;
}

function getConnection(scope: DatabaseScope): Connection {
  const configured = connections[scope];
  if (configured) return configured;
  const connectionString = databaseUrl(scope);
  if (!connectionString) throw new Error('Veritabanı bağlantısı tanımlı değil');
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (error) => console.error('[db] boşta bağlantı hatası:', error.name));
  return connections[scope] = { pool };
}

async function readyPool(scope: DatabaseScope): Promise<Pool> {
  const connection = getConnection(scope);
  if (!connection.schemaReady) {
    connection.schemaReady = connection.pool.query(scope === 'video' ? VIDEO_SCHEMA : SCHEMA)
      .then(() => undefined).catch((error) => {
        connection.schemaReady = undefined;
        throw error;
      });
  }
  await connection.schemaReady;
  return connection.pool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
  scope: DatabaseScope = 'accounts',
): Promise<T[]> {
  const pool = await readyPool(scope);
  return (await pool.query<T>(text, params)).rows;
}

/**
 * Bölüm arşivinin ve anlamsal aramanın kullandığı bağlantı havuzu. Canlıda tanımlı olan veritabanı
 * VIDEO_PODCAST_DATABASE_URL olduğundan (yoksa DATABASE_URL) video kapsamının havuzu paylaşılır;
 * arşiv tabloları kendi modülünde (src/server/episodes.ts) "IF NOT EXISTS" ile kurulur.
 */
export async function archivePool(): Promise<Pool> {
  return readyPool('video');
}

/** Birden çok sorguyu tek işlemde çalıştırır; hata olursa hepsi geri alınır. */
export async function transaction<T>(fn: (client: PoolClient) => Promise<T>, scope: DatabaseScope = 'accounts'): Promise<T> {
  const pool = await readyPool(scope);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
