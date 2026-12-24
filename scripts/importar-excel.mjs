import crypto from "crypto";
import fs from "fs";

const [archivo, flag, dir] = process.argv.slice(2);
const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
const id = () => crypto.randomBytes(8).toString("base64url").slice(0, 10).toLowerCase().replace(/[-_]/g, "x");

let q, tx, fin;
if (flag === "--pglite") {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite(dir, { parsers: { 1082: (x) => x } });
  await pg.exec(fs.readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  q = async (t, p = []) => (await pg.query(t, p)).rows;
  tx = (fn) => pg.transaction((t) => fn(async (s, p = []) => (await t.query(s, p)).rows));
  fin = () => pg.close();
} else {
  const postgres = (await import("postgres")).default;
  const sql = postgres(process.env.DATABASE_URL, { prepare: false, ssl: "require", max: 1 });
  await sql.unsafe(fs.readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
  q = (t, p = []) => sql.unsafe(t, p);
  tx = (fn) => sql.begin((t) => fn((s, p = []) => t.unsafe(s, p)));
  fin = () => sql.end();
}

try {
  await tx(async (t) => {
    const viejos = (await t(`select cedula from clientes where codigo is not null and cedula !~ '^[0-9]{10}$'`)).map((r) => r.cedula);
    if (viejos.length) {
      await t(`delete from citas where cedula = any($1)`, [viejos]);
      await t(`delete from tratamientos where cedula = any($1)`, [viejos]);
      await t(`delete from clientes where cedula = any($1)`, [viejos]);
    }
    const unidas = new Set((await t(`select codigo from clientes where codigo is not null`)).map((r) => r.codigo));

    const trat = {};
    for (const c of datos.clientes) {
      if (unidas.has(c.codigo)) continue;
      await t(`insert into clientes (cedula, codigo, nombre, telefono, notas, creado) values ($1, $2, $3, $4, $5, coalesce($6::timestamptz, now()))`,
        [c.cedula, c.codigo, c.nombre, c.telefono, c.notas, c.creado]);
    }
    for (const x of datos.tratamientos) {
      if (unidas.has(x.codigo)) continue;
      const [r] = await t(
        `insert into tratamientos (cedula, tipo_cirugia, tipo, estetica, sesiones_contratadas, sesiones_previas, estado, notas, origen)
         values ($1, $2, $3, $4, $5, $6, $7, $8, 'admin') returning id`,
        [x.cedula, x.tipo_cirugia, x.tipo, x.estetica, x.sesiones_contratadas, x.sesiones_previas, x.estado, x.notas]);
      trat[x.codigo] = r.id;
    }
    let n = 0;
    for (const c of datos.citas) {
      if (unidas.has(c.codigo)) continue;
      await t(
        `insert into citas (id, cedula, tratamiento_id, fecha, hora, nombre, telefono, cirugia, estado, notas_admin, creada_por, recordatorio_enviado)
         values ($1, $2, $3, $4::date, $5, $6, $7, $8, $9, $10, 'admin', $11)`,
        [id(), c.cedula, trat[c.codigo] ?? null, c.fecha, c.hora, c.nombre, c.telefono, c.cirugia, c.estado, c.notas_admin, c.estado !== "confirmada"]);
      n++;
    }
    await t(`select registrar(null, null, 'importacion', 'admin', $1)`,
      [`Excel de agenda: ${datos.clientes.length} pacientes, ${Object.keys(trat).length} paquetes, ${n} citas`]);
  });

  const [r] = await q(`select (select count(*) from clientes)::int as clientes, (select count(*) from tratamientos)::int as paquetes,
    (select count(*) from citas)::int as citas, (select count(*) from tratamientos where estado = 'activo')::int as activos`);
  console.log("Listo:", r);
  const muestra = await q(`select c.codigo, c.nombre, t.tipo, t.estetica, t.sesiones_contratadas, t.usadas, t.estado
    from tratamientos_resumen t join clientes c on c.cedula = t.cedula where t.estado = 'activo' order by c.codigo limit 6`);
  console.table(muestra);
} catch (e) {
  console.error("Error:", e.message);
  process.exitCode = 1;
} finally {
  await fin();
}
