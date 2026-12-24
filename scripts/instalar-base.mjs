import fs from "fs";
import postgres from "postgres";
const url = process.env.DATABASE_URL;
if (!url) { console.log("Falta DATABASE_URL en .env.local"); process.exit(1); }
const sql = postgres(url, { prepare: false, ssl: "require", max: 1 });
try {
  await sql.unsafe(fs.readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  const t = await sql`select table_name from information_schema.tables where table_schema = 'public' order by 1`;
  console.log("Listo. Tablas:", t.map((x) => x.table_name).join(", "));
} catch (e) {
  console.error("Error:", e.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
