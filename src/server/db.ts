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

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL tanımlı değil');
  }
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
    pool.on('error', (error) => console.error('[db] boşta bağlantı hatası:', error.message));
  }
  return pool;
}

async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = getPool().query(SCHEMA).then(() => undefined).catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

export async function query<T extends QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

/** Birden çok sorguyu tek işlemde çalıştırır; hata olursa hepsi geri alınır. */
export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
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
