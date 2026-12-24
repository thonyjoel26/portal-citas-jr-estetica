import "server-only";
import { promises as fs } from "fs";
import path from "path";

export interface Db {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query<T = any>(text: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

export const usandoBaseReal = () => Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { __db?: Promise<Db> };

export function db(): Promise<Db> {
  if (!g.__db) g.__db = usandoBaseReal() ? conectarPostgres() : conectarPrueba();
  return g.__db;
}

async function conectarPostgres(): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(process.env.DATABASE_URL!, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    ssl: "require",
    types: {
      fecha: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const envolver = (s: any): Db => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    query: async (text, params = []) => [...(await s.unsafe(text, params as any[]))],
    tx: (fn) => sql.begin((t) => fn(envolver(t))) as unknown as Promise<never>,
  });
  return envolver(sql);
}

async function conectarPrueba(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pglite");
  await fs.mkdir(dir, { recursive: true });
  const pg = new PGlite(dir, { parsers: { 1082: (x: string) => x } });
  await pg.exec(await fs.readFile(path.join(process.cwd(), "supabase", "schema.sql"), "utf8"));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const envolver = (s: any, enTx: boolean): Db => ({
    query: async (text, params = []) => (await s.query(text, params)).rows,
    tx: (fn) => (enTx ? fn(envolver(s, true)) : pg.transaction((t) => fn(envolver(t, true)))),
  });
  return envolver(pg, false);
}
