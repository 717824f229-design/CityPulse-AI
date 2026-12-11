import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dbClient = null;
let isPgPool = false;

export async function initDatabase() {
  if (dbClient) return dbClient;

  const dbUrl = process.env.DATABASE_URL;

  if (dbUrl && dbUrl.startsWith('postgres')) {
    try {
      console.log('[DB] Connecting to PostgreSQL via DATABASE_URL...');
      const { default: pg } = await import('pg');
      const pool = new pg.Pool({ connectionString: dbUrl });
      // Test query
      await pool.query('SELECT 1');
      console.log('[DB] Connected to external PostgreSQL successfully.');
      dbClient = pool;
      isPgPool = true;
    } catch (err) {
      console.warn('[DB] Failed connecting to DATABASE_URL, falling back to embedded PGlite:', err.message);
    }
  }

  if (!dbClient) {
    console.log('[DB] Initializing embedded persistent PostgreSQL (PGlite)...');
    const dbDir = path.resolve(process.cwd(), 'data/postgres');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    const { PGlite } = await import('@electric-sql/pglite');
    const pglite = new PGlite(dbDir);
    await pglite.query('SELECT 1');
    console.log('[DB] Embedded PostgreSQL (PGlite) initialized successfully at:', dbDir);
    dbClient = pglite;
    isPgPool = false;
  }

  // Run schema migration if not already run
  await runMigrations();

  return dbClient;
}

export async function query(sql, params = []) {
  if (!dbClient) {
    await initDatabase();
  }
  try {
    if (isPgPool) {
      const res = await dbClient.query(sql, params);
      return res;
    } else {
      // PGlite format
      const res = await dbClient.query(sql, params);
      return res;
    }
  } catch (err) {
    console.error('[DB Query Error]:', err.message, '\nSQL:', sql, '\nParams:', params);
    throw err;
  }
}

export async function runMigrations() {
  console.log('[DB] Verifying database schema...');
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const ddl = fs.readFileSync(schemaPath, 'utf8');

  // Split queries by semicolon to execute
  const statements = ddl
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    try {
      await dbClient.query(stmt);
    } catch (err) {
      // Ignore if table/index exists
      if (!err.message.includes('already exists')) {
        console.warn('[DB Migration Warning]:', err.message);
      }
    }
  }

  // Safety column additions
  try {
    await dbClient.query(`
      ALTER TABLE complaints ADD COLUMN IF NOT EXISTS ai_analysis TEXT;
      ALTER TABLE resolutions ADD COLUMN IF NOT EXISTS after_fix_photo_url TEXT;
      ALTER TABLE citizen_feedback ADD COLUMN IF NOT EXISTS reopen_reason TEXT;
    `);
  } catch (err) {
    // Ignore if columns exist
  }

  console.log('[DB] Schema verified. Ready with zero seeded records.');
}

export default {
  initDatabase,
  query,
  runMigrations
};
