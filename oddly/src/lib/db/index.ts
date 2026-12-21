import "server-only";
import { bootstrap } from "./bootstrap";

export type Row = Record<string, unknown>;

/** The one thing the app needs from a database. Pass JSON as text: `$1::text::jsonb`. */
export interface Db {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Several statements, no parameters. Migrations only. */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

async function connectPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  // prepare: false keeps us compatible with Supabase's transaction pooler.
  const sql = postgres(url, { prepare: false, max: 5, idle_timeout: 20, onnotice: () => {} });
  type Runner = Pick<typeof sql, "unsafe">;
  const wrap = (runner: Runner, begin: Db["tx"]): Db => ({
    query: async <T>(text: string, params: unknown[] = []) =>
      (await runner.unsafe(text, params as never[])) as unknown as T[],
    exec: async (text) => {
      await runner.unsafe(text);
    },
    tx: begin,
  });
  return wrap(sql, async <T>(fn: (db: Db) => Promise<T>) =>
    (await sql.begin((t) => {
      const inner: Db = wrap(t, (nested) => nested(inner));
      return fn(inner);
    })) as T,
  );
}

async function connectEmbedded(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdir } = await import("node:fs/promises");
  const dir = process.env.PGLITE_DIR || ".data/oddly";
  await mkdir(dir, { recursive: true });
  const lite = await PGlite.create(dir);
  type Runner = Pick<typeof lite, "query" | "exec">;
  const wrap = (runner: Runner, begin: Db["tx"]): Db => ({
    query: async <T>(text: string, params: unknown[] = []) =>
      (await runner.query<T>(text, params)).rows,
    exec: async (text) => {
      await runner.exec(text);
    },
    tx: begin,
  });
  return wrap(lite, <T>(fn: (db: Db) => Promise<T>) =>
    lite.transaction((t) => {
      const inner: Db = wrap(t as unknown as Runner, (nested) => nested(inner));
      return fn(inner);
    }) as Promise<T>,
  );
}

async function open(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Add your Supabase connection string to the deployment.");
  }
  const db = url ? await connectPostgres(url) : await connectEmbedded();
  await bootstrap(db);
  return db;
}

// Survives hot reloads in development, where modules are re-evaluated.
const store = globalThis as unknown as { __oddlyDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!store.__oddlyDb) {
    store.__oddlyDb = open().catch((error) => {
      store.__oddlyDb = undefined; // let the next request retry
      throw error;
    });
  }
  return store.__oddlyDb;
}

export async function query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await getDb()).query<T>(sql, params);
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await query<T>(sql, params))[0];
}
