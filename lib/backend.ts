import "server-only";
import { db, usandoBaseReal, type Db } from "./db";
import { MAX_CITAS_RESERVA, TODAS_HORAS, esSabado, horasDelDia } from "./config";
import { hashOk, hashPassword, passwordOk } from "./auth";
import { cleanCedula, datosCliente, esFecha, genId, soloDigitos } from "./rules";
import { documentoExtranjero, tieneDocumento } from "./documento";
import type { Cita, ConfigAdmin, ConfigPublica, Disponibilidad } from "./types";

export { usandoBaseReal };
export class BackendError extends Error {}

const CITA = `id, cedula, tratamiento_id, to_char(fecha, 'YYYY-MM-DD') as fecha, hora, nombre, telefono, cirugia, notas,
  notas_admin, estado, pago, falta_justificada, recordatorio_enviado, recordatorio_fecha, sobrecupo, por_aprobar, por_comprar, creada_por, creada, actualizada,
  (select sesiones_contratadas from tratamientos where id = citas.tratamiento_id) as trat_total,
  case when tratamiento_id is null then null else sesiones_usadas(tratamiento_id) end as trat_usadas,
  numero_sesion(tratamiento_id, fecha, hora) as trat_numero,
  paquete_orden(tratamiento_id) as trat_orden, drenajes_anteriores(tratamiento_id) as trat_previos,
  case when por_comprar then numero_compra(cedula, fecha, hora) end as compra_numero,
  case when por_comprar then (select x.sesiones_contratadas from tratamientos x where x.cedula = citas.cedula and x.tipo = 'drenaje' and x.estado <> 'cancelado' order by x.creado desc limit 1) end as compra_paquete`;
const entero = (v: unknown, min: number, max: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max && String(v ?? "").trim() !== "" ? n : null;
};

function mensaje(e: unknown) {
  const m = (e as Error)?.message || "Error";
  if (/duplicate key|unique/i.test(m)) return "Ese registro ya existe";
  return m;
}

export async function claveEnfermeriaOk(pw: string) {
  const [k] = await (await db()).query(`select clave_enfermeria from configuracion where id = 1`);
  return hashOk(pw, k?.clave_enfermeria);
}
export async function bloqueado(clave: string) {
  const d = await db();
  const [r] = await d.query(`select bloqueado_hasta > now() as b, ceil(extract(epoch from bloqueado_hasta - now()) / 60)::int as min
                             from intentos where clave = $1`, [clave]);
  return r?.b ? (r.min as number) : 0;
}
export async function fallo(clave: string, max: number, minutos: number) {
  const d = await db();
  await d.query(
    `insert into intentos (clave, fallos) values ($1, 1)
     on conflict (clave) do update set
       fallos = case when intentos.bloqueado_hasta < now() then 1 else intentos.fallos + 1 end,
       bloqueado_hasta = case when (case when intentos.bloqueado_hasta < now() then 1 else intentos.fallos + 1 end) >= $2
                              then now() + make_interval(mins => $3) else intentos.bloqueado_hasta end,
       actualizado = now()`,
    [clave, max, minutos],
  );
}
export async function exito(clave: string) {
  await (await db()).query(`delete from intentos where clave = $1`, [clave]);
}

async function porId(d: Db, id: string): Promise<Cita> {
  const [r] = await d.query<Cita>(`select ${CITA} from citas where id = $1`, [id]);
  if (!r) throw new Error("No encontramos esa cita");
  return r;
}
function esDueño(c: Cita, p: { cedula?: string; ultimos4?: string }) {
  return c.cedula === cleanCedula(p.cedula)
    && soloDigitos(p.ultimos4).length === 4 && soloDigitos(c.telefono).endsWith(soloDigitos(p.ultimos4));
}
async function configPublica(d: Db): Promise<ConfigPublica> {
  const [k] = await d.query(`select * from configuracion where id = 1`);
  return {
    nombre_centro: k.nombre_centro, direccion: k.direccion, piso: k.piso, mapa: k.mapa, whatsapp: k.whatsapp,
    indicaciones: String(k.indicaciones).split("\n").map((s) => s.trim()).filter(Boolean),
    mensaje_sin_qr: k.mensaje_sin_qr, horas_min_cambio: k.horas_min_cambio,
  };
}
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");

/* eslint-disable @typescript-eslint/no-explicit-any */
async function ejecutar(action: string, p: any): Promise<any> {
  const d = await db();
  switch (action) {
    case "config":
      return configPublica(d);
    case "availability": {
      if (!esFecha(p.fecha)) throw new Error("Fecha inválida");
      const base = horasDelDia(p.fecha);
      const rows = (await d.query(`select * from disponibilidad($1::date, $2::int[])`, [p.fecha, esSabado(p.fecha) ? TODAS_HORAS : base]))
        .filter((x: { hora: number; cupo: number }) => base.includes(x.hora) || x.cupo > 0);
      const r: Disponibilidad = {
        fecha: p.fecha,
        cerrado: rows[0]?.cerrado_dia || rows.every((x) => x.cupo === 0),
        horas: rows.map((x) => ({ hora: x.hora, cupo: x.cupo, ocupados: x.ocupados, pasada: x.pasada })),
      };
      return r;
    }
    case "create": {
      const c = datosCliente(p);
      if (!esFecha(p.fecha)) throw new Error("Fecha inválida");
      await d.query(`select unir_importada($1, $2, $3)`, [c.cedula, c.telefono, c.nombre]);
      const [r] = await d.tx((t) => t.query(
        `select (crear_cita($1, $2::date, $3, $4, $5, $6, $7, $8, $9, false, false, null)).id`,
        [genId(), p.fecha, Number(p.hora), c.nombre, c.cedula, c.telefono, c.cirugia, c.notas, Boolean(p.acepto)],
      ));
      return porId(d, r.id);
    }
    case "createVarias": {
      const c = datosCliente(p);
      const pedidas: { fecha: string; hora: number }[] = (Array.isArray(p.citas) ? p.citas : [])
        .map((x: any) => ({ fecha: String(x?.fecha ?? ""), hora: Number(x?.hora) }));
      if (!pedidas.length || pedidas.length > MAX_CITAS_RESERVA) throw new Error(`Elige entre 1 y ${MAX_CITAS_RESERVA} citas`);
      if (pedidas.some((x) => !esFecha(x.fecha) || !Number.isInteger(x.hora))) throw new Error("Fecha inválida");
      if (!p.acepto) throw new Error("Debes aceptar el uso de tus datos para reservar");
      pedidas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora - b.hora);
      await d.query(`select unir_importada($1, $2, $3)`, [c.cedula, c.telefono, c.nombre]);
      let actual = pedidas[0];
      let ids: string[];
      try {
        ids = await d.tx(async (t) => {
          const l: string[] = [];
          for (actual of pedidas) {
            const [r] = await t.query(
              `select (crear_cita($1, $2::date, $3, $4, $5, $6, $7, $8, true, false, false, null)).id`,
              [genId(), actual.fecha, actual.hora, c.nombre, c.cedula, c.telefono, c.cirugia, c.notas]);
            l.push(r.id);
          }
          return l;
        });
      } catch (e) {
        if ((e as { code?: string }).code === "P0001") return { conflicto: { ...actual, motivo: mensaje(e) } };
        throw e;
      }
      return { citas: await Promise.all(ids.map((id) => porId(d, id))) };
    }
    case "find": {
      const cedula = cleanCedula(p.cedula);
      if (!cedula || soloDigitos(p.ultimos4).length !== 4)
        throw new Error("Escribe tu cédula o documento y los últimos 4 dígitos de tu celular");
      const rows = await d.query<Cita>(
        `select ${CITA} from citas where cedula = $1 and estado = 'confirmada'
           and fecha + make_time(hora, 0, 0) + interval '1 hour' > ahora_ec() order by fecha, hora`, [cedula]);
      return rows.filter((r) => esDueño(r, p));
    }
    case "recordarme": {
      const cedula = cleanCedula(p.cedula);
      const tel = soloDigitos(p.telefono);
      if (!cedula || tel.length < 7) return null;
      const sel = `select c.cedula, c.nombre, c.telefono, coalesce((select cirugia from citas where cedula = c.cedula and cirugia <> '' order by creada desc limit 1),
          (select tipo_cirugia from tratamientos where cedula = c.cedula order by creado desc limit 1)) as cirugia from clientes c`;
      let [c] = await d.query(`${sel} where c.cedula = $1`, [cedula]);
      if (!c) [c] = await d.query(
        `${sel} where c.codigo is not null and c.cedula ~ '^PCT[0-9]' and right(regexp_replace(c.telefono, '[^0-9]', '', 'g'), 9) = $1 order by c.actualizado desc limit 1`, [tel.slice(-9)]);
      if (!c || soloDigitos(c.telefono).slice(-9) !== tel.slice(-9)) return null;
      const [t] = await d.query(
        `select sesiones_contratadas as total, usadas, agendadas, (select paquete_auto from configuracion where id = 1) as nuevo,
                case when estado = 'activo' then greatest(0, sesiones_contratadas - usadas - agendadas) else 0 end::int as libres,
                numero_compra(cedula, 'infinity'::date, 0) as hechos
           from tratamientos_resumen where cedula = $1 and estado <> 'cancelado' and tipo = 'drenaje'
          order by (estado = 'activo' and not paquete_lleno(id)) desc, creado desc limit 1`, [c.cedula]);
      return { nombre: c.nombre, cirugia: c.cirugia ?? "", paquete: t ? { total: t.total, usadas: t.usadas, agendadas: t.agendadas, nuevo: t.nuevo, libres: t.libres, hechos: t.hechos } : null };
    }
    case "reschedule":
    case "cancel": {
      const c = await porId(d, p.id);
      if (!esDueño(c, p)) throw new Error("Los datos no coinciden");
      if (action === "cancel") await d.tx((t) => t.query(`select cancelar_cita($1, false)`, [c.id]));
      else await d.tx((t) => t.query(`select mover_cita($1, $2::date, $3, false, false)`, [c.id, p.fecha, Number(p.hora)]));
      return porId(d, c.id);
    }
    case "getBooking": {
      const [r] = await d.query<Cita>(`select ${CITA} from citas where id = $1`, [p.id]);
      return r ?? null;
    }
    case "getQr": {
      const [h] = await d.query(`select horas_hasta($1::date, $2) <= -1 as vencida`, [p.fecha, Number(p.hora)]);
      if (h?.vencida) return null;
      const [r] = await d.query(`select imagen, mime from qr_ascensor where fecha = $1::date and hora = $2`, [p.fecha, Number(p.hora)]);
      if (r) return { mime: r.mime, base64: b64(r.imagen), respaldo: false };
      if (p.conRespaldo) {
        const [k] = await d.query(`select qr_respaldo, qr_respaldo_mime from configuracion where id = 1 and qr_respaldo is not null`);
        if (k) return { mime: k.qr_respaldo_mime, base64: b64(k.qr_respaldo), respaldo: true };
      }
      return null;
    }
    case "getQrRespaldo": {
      const [k] = await d.query(`select qr_respaldo, qr_respaldo_mime from configuracion where id = 1 and qr_respaldo is not null`);
      return k ? { mime: k.qr_respaldo_mime, base64: b64(k.qr_respaldo), respaldo: true } : null;
    }

    case "adminList":
      return d.query(`select ${CITA} from citas where fecha = $1::date order by hora, creada`, [p.fecha]);
    case "adminAvisos": {
      const [porAprobar, porTerminar] = await Promise.all([
        d.query(
          `select c.id, c.cedula, c.nombre, c.telefono, to_char(c.fecha, 'YYYY-MM-DD') as fecha, c.hora, c.por_comprar,
                  case when c.por_comprar then numero_compra(c.cedula, c.fecha, c.hora) end as compra_numero,
                  (select x.sesiones_contratadas from tratamientos x where x.cedula = c.cedula and x.tipo = 'drenaje' and x.estado <> 'cancelado' order by x.creado desc limit 1) as compra_paquete,
                  (select paquete_auto from configuracion where id = 1) as paquete_nuevo,
                  array(select to_char(f.fecha, 'YYYY-MM-DD') from citas f where f.cedula = c.cedula and f.estado = 'no_asistio'
                          and not f.falta_justificada and f.fecha > hoy_ec() - 90 order by f.fecha) as faltas
             from citas c where c.por_aprobar and c.estado = 'confirmada' and c.fecha + make_time(c.hora, 0, 0) + interval '1 hour' > ahora_ec()
            order by c.fecha, c.hora`),
        d.query(
          `select x.*, (select to_char(min(c.fecha), 'YYYY-MM-DD') from citas c where c.tratamiento_id = x.id and c.estado = 'confirmada' and c.fecha >= hoy_ec()) as proxima
             from (select t.id, t.cedula, k.nombre, k.telefono, t.sesiones_contratadas as total, t.sesiones_contratadas - sesiones_usadas(t.id) as quedan
                     from tratamientos t join clientes k on k.cedula = t.cedula
                    where t.estado = 'activo' and t.tipo = 'drenaje' and not t.aviso_fin
                      and not exists (select 1 from tratamientos o where o.cedula = t.cedula and o.id <> t.id and o.estado = 'activo' and o.tipo = 'drenaje')
                      and exists (select 1 from citas c where c.tratamiento_id = t.id and estado_ocupa(c.estado) and c.fecha > hoy_ec() - 30)) x
            where x.quedan between 1 and 2 order by x.quedan, x.nombre`),
      ]);
      return { porAprobar, porTerminar };
    }
    case "aprobarCitas":
      return d.tx(async (t) => {
        const r = await t.query(`select id from citas where id = any($1::text[]) and por_aprobar and estado = 'confirmada' order by fecha, hora`, [p.ids]);
        if (!r.length) throw new Error("Esa reserva ya no está esperando aprobación");
        for (const c of r) await t.query(`select aprobar_cita($1)`, [c.id]);
        return true;
      });
    case "rechazarCitas":
      return d.tx(async (t) => {
        const r = await t.query(`select id from citas where id = any($1::text[]) and por_aprobar and estado = 'confirmada'`, [p.ids]);
        if (!r.length) throw new Error("Esa reserva ya no está esperando aprobación");
        for (const c of r) await t.query(`select cancelar_cita($1, true)`, [c.id]);
        return true;
      });
    case "paqueteAvisado":
      await d.query(`update tratamientos set aviso_fin = true where id = $1::uuid`, [p.id]);
      return true;
    case "adminCreate": {
      const c = datosCliente(p);
      if (!esFecha(p.fecha)) throw new Error("Fecha inválida");
      await d.query(`select unir_importada($1, $2, $3)`, [c.cedula, c.telefono, c.nombre]);
      const [r] = await d.tx((t) => t.query(
        `select (crear_cita($1, $2::date, $3, $4, $5, $6, $7, $8, false, true, $9, $10::uuid)).id`,
        [genId(), p.fecha, Number(p.hora), c.nombre, c.cedula, c.telefono, c.cirugia, c.notas, Boolean(p.forzar), p.tratamiento_id || null],
      ));
      return porId(d, r.id);
    }
    case "adminMove":
      await d.tx((t) => t.query(`select mover_cita($1, $2::date, $3, true, $4)`, [p.id, p.fecha, Number(p.hora), Boolean(p.forzar)]));
      return porId(d, p.id);
    case "adminCancel":
      await d.tx((t) => t.query(`select cancelar_cita($1, true)`, [p.id]));
      return porId(d, p.id);
    case "marcarAsistencia":
      await d.tx((t) => t.query(`select marcar_asistencia($1, $2)`, [p.id, p.estado]));
      return porId(d, p.id);
    case "setPagoCita":
      if (!["pendiente", "abono", "pagado"].includes(p.pago)) throw new Error("Pago inválido");
      await d.query(`update citas set pago = $2, actualizada = now() where id = $1`, [p.id, p.pago]);
      await d.query(`select registrar($1, (select cedula from citas where id = $1), 'pago', 'admin', $2)`, [p.id, p.pago]);
      return porId(d, p.id);
    case "marcarRecordatorio":
      await d.query(`update citas set recordatorio_enviado = $2, recordatorio_fecha = case when $2 then now() end where id = $1`, [p.id, p.enviado !== false]);
      return porId(d, p.id);
    case "updateNotaSesion":
      await d.query(`update citas set notas_admin = $2, actualizada = now() where id = $1`, [p.id, String(p.notas_admin || "")]);
      return porId(d, p.id);
    case "setTratamientoCita":
      await d.query(`update citas set tratamiento_id = $2::uuid, por_aprobar = por_aprobar and not (por_comprar and $2::uuid is not null),
           por_comprar = por_comprar and $2::uuid is null, actualizada = now() where id = $1`, [p.id, p.tratamiento_id || null]);
      return porId(d, p.id);
    case "adminRecent":
      return d.query(
        `select n.id, n.cita_id, n.cedula, c.nombre, n.accion, n.actor, n.detalle, n.creado
         from novedades n left join clientes c on c.cedula = n.cedula
         order by n.id desc limit $1`, [Number(p.limit) || 50]);

    case "adminClientes": {
      const q = String(p.q || "").trim();
      return d.query(
        `select r.*, to_char(r.ultima_fecha, 'YYYY-MM-DD') as ultima_fecha,
                t.sesiones_contratadas as trat_total, t.usadas as trat_usadas, t.estetica as trat_estetica, t.estado as trat_estado, t.tipo as trat_tipo, t.tipo_cirugia as trat_cirugia, paquete_orden(t.id) as trat_orden,
                (select count(*)::int from tratamientos a where a.cedula = r.cedula and a.tipo = 'drenaje' and a.estado <> 'cancelado') as paquetes,
                (select to_char(min(c.fecha), 'YYYY-MM-DD') from citas c where c.cedula = r.cedula and c.estado = 'confirmada' and c.fecha >= hoy_ec()) as proxima_fecha
         from clientes_resumen r
         left join lateral (select * from tratamientos_resumen x where x.cedula = r.cedula order by (x.estado = 'activo') desc, x.creado desc limit 1) t on true
         where $1 = '' or r.cedula ilike '%' || $1 || '%' or r.nombre ilike '%' || $1 || '%' or r.telefono ilike '%' || $1 || '%' or coalesce(r.codigo, '') ilike '%' || $1 || '%'
         order by r.actualizado desc limit 300`, [q]);
    }
    case "adminCliente": {
      const cedula = cleanCedula(p.cedula);
      const [cliente] = await d.query(`select *, to_char(ultima_fecha, 'YYYY-MM-DD') as ultima_fecha from clientes_resumen where cedula = $1`, [cedula]);
      if (!cliente) throw new Error("No existe ese cliente");
      const [citas, tratamientos] = await Promise.all([
        d.query(`select ${CITA} from citas where cedula = $1 order by fecha desc, hora desc`, [cedula]),
        d.query(`select * from tratamientos_resumen where cedula = $1 order by creado desc`, [cedula]),
      ]);
      return { cliente, citas, tratamientos };
    }
    case "buscarCliente": {
      const [c] = await d.query(`select cedula, nombre, telefono from clientes where cedula = $1`, [cleanCedula(p.cedula)]);
      if (!c) return null;
      const tratamientos = await d.query(`select * from tratamientos_resumen where cedula = $1 and estado = 'activo' order by creado desc`, [c.cedula]);
      return { ...c, tratamientos };
    }
    case "updateCliente": {
      const nueva = cleanCedula(p.nueva_cedula);
      if (nueva && nueva !== cleanCedula(p.cedula)) {
        if (!documentoExtranjero(nueva)) throw new Error("Revisa la cédula o el documento");
        const [ya] = await d.query(`select nombre from clientes where cedula = $1`, [nueva]);
        if (ya) throw new Error(`Esa cédula ya es de ${ya.nombre}`);
        await d.query(`update clientes set cedula = $2, actualizado = now() where cedula = $1`, [cleanCedula(p.cedula), nueva]);
        await d.query(`update novedades set cedula = $2 where cedula = $1`, [cleanCedula(p.cedula), nueva]);
        p = { ...p, cedula: nueva };
      }
      await d.query(
        `update clientes set nombre = coalesce($2, nombre), telefono = coalesce($3, telefono), notas = coalesce($4, notas), actualizado = now()
         where cedula = $1`, [cleanCedula(p.cedula), p.nombre?.trim() || null, p.telefono?.trim() || null, typeof p.notas === "string" ? p.notas : null]);
      return { cedula: cleanCedula(p.cedula) };
    }
    case "unirClientes": {
      const a = cleanCedula(p.cedula), b = cleanCedula(p.otra);
      if (!a || !b || a === b) throw new Error("Elige otra clienta");
      return d.tx(async (t) => {
        const filas = await t.query(`select * from clientes where cedula = any($1::text[]) for update`, [[a, b]]);
        const A1 = filas.find((x: Record<string, unknown>) => x.cedula === a), B1 = filas.find((x: Record<string, unknown>) => x.cedula === b);
        if (!A1 || !B1) throw new Error("No encontré una de las dos clientas");
        const real = tieneDocumento;
        const [queda, sale] = real(a) || !real(b) ? [A1, B1] : [B1, A1];
        await t.query(`update citas set cedula = $1 where cedula = $2`, [queda.cedula, sale.cedula]);
        await t.query(`update tratamientos set cedula = $1 where cedula = $2`, [queda.cedula, sale.cedula]);
        await t.query(`update novedades set cedula = $1 where cedula = $2`, [queda.cedula, sale.cedula]);
        for (const tipo of ["drenaje", "curacion"]) {
          const act = await t.query(
            `select * from tratamientos where cedula = $1 and tipo = $2 and estado = 'activo' order by automatico, creado`, [queda.cedula, tipo]);
          if (act.length < 2) continue;
          const [base, ...rep] = act;
          const ids = rep.map((x: Record<string, unknown>) => x.id);
          const max = (k: string) => Math.max(...act.map((x: Record<string, unknown>) => Number(x[k]) || 0));
          const primero = (k: string) => act.map((x: Record<string, unknown>) => x[k]).find((v: unknown) => v) || "";
          const pago = act.some((x: Record<string, unknown>) => x.pago === "pagado") ? "pagado" : act.some((x: Record<string, unknown>) => x.pago === "abono") ? "abono" : "pendiente";
          await t.query(`update citas set tratamiento_id = $1::uuid where tratamiento_id = any($2::uuid[])`, [base.id, ids]);
          await t.query(`delete from tratamientos where id = any($1::uuid[])`, [ids]);
          await t.query(
            `update tratamientos set sesiones_contratadas = $2::int, sesiones_previas = least($3::int, $2::int), tipo_cirugia = $4::text, estetica = $5::text, pago = $6::text,
               notas = $7::text, automatico = $8::boolean, actualizado = now() where id = $1::uuid`,
            [base.id, max("sesiones_contratadas"), max("sesiones_previas"), primero("tipo_cirugia"), primero("estetica"), pago,
             act.map((x: Record<string, unknown>) => x.notas).filter(Boolean).join("\n"), act.every((x: Record<string, unknown>) => x.automatico)]);
          await t.query(`select revisar_tratamiento($1::uuid)`, [base.id]);
        }
        await t.query(`delete from clientes where cedula = $1`, [sale.cedula]);
        await t.query(
          `update clientes set telefono = coalesce(nullif(telefono, ''), $2), codigo = coalesce(codigo, $3),
             notas = case when coalesce($4, '') = '' then notas when coalesce(notas, '') = '' then $4 else notas || E'\n' || $4 end,
             acepto_datos = acepto_datos or $5, acepto_fecha = coalesce(acepto_fecha, $6), actualizado = now()
           where cedula = $1`,
          [queda.cedula, sale.telefono || null, sale.codigo || null, sale.notas || "", Boolean(sale.acepto_datos), sale.acepto_fecha || null]);
        await t.query(`select registrar(null, $1, 'union', 'admin', $2)`, [queda.cedula, `Se unió con la ficha repetida de ${sale.nombre} (${sale.cedula})`]);
        return { cedula: queda.cedula };
      });
    }
    case "eliminarTratamiento": {
      return d.tx(async (t) => {
        const [tr] = await t.query(`select cedula from tratamientos where id = $1::uuid`, [p.id]);
        if (!tr) throw new Error("Ese paquete ya no existe");
        let destino: string | null = p.mover_a || null;
        if (destino) {
          const [ok] = await t.query(`select 1 from tratamientos where id = $1::uuid and cedula = $2 and id <> $3::uuid`, [destino, tr.cedula, p.id]);
          if (!ok) destino = null;
        }
        await t.query(`update citas set tratamiento_id = $2::uuid where tratamiento_id = $1::uuid`, [p.id, destino]);
        await t.query(`delete from tratamientos where id = $1::uuid`, [p.id]);
        if (destino) await t.query(`select revisar_tratamiento($1::uuid)`, [destino]);
        await t.query(`select registrar(null, $1, 'paquete', 'admin', $2)`, [tr.cedula, destino ? "Se borró un paquete repetido y sus citas pasaron a otro" : "Se borró un paquete"]);
        return true;
      });
    }
    case "crearTratamiento": {
      const n = Number(p.sesiones_contratadas);
      if (!n || n < 1) throw new Error("Pon cuántas sesiones tiene el paquete");
      const valores = [cleanCedula(p.cedula), String(p.tipo_cirugia || "").trim(), n, Math.min(entero(p.sesiones_previas, 0, 60) ?? 0, n), p.pago || "pendiente", String(p.notas || ""),
         String(p.estetica || "").trim(), p.tipo === "curacion" ? "curacion" : "drenaje"];
      const [auto] = await d.query(
        `select id from tratamientos x where cedula = $1 and automatico and estado = 'activo'
           and not exists (select 1 from tratamientos o where o.cedula = x.cedula and o.id <> x.id and o.estado <> 'cancelado')`, [valores[0]]);
      const [t] = auto
        ? await d.query(
            `update tratamientos set tipo_cirugia = $2, sesiones_contratadas = $3, sesiones_previas = $4, pago = $5, notas = $6, estetica = $7, tipo = $8,
               automatico = false, origen = 'admin', actualizado = now() where id = $9::uuid and cedula = $1 returning id`, [...valores, auto.id])
        : await d.query(
            `insert into tratamientos (cedula, tipo_cirugia, sesiones_contratadas, sesiones_previas, pago, notas, estetica, tipo) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`, valores);
      await d.query(`update citas set tratamiento_id = $1 where cedula = $2 and tratamiento_id is null and not por_comprar and estado in ('confirmada', 'completada', 'no_asistio') and fecha >= hoy_ec()`, [t.id, cleanCedula(p.cedula)]);
      if (p.tipo !== "curacion") {
        const l = await d.query(`select id from citas where cedula = $1 and por_comprar and por_aprobar and estado = 'confirmada' order by fecha, hora`, [cleanCedula(p.cedula)]);
        for (const c of l) {
          const [x] = await d.query(`select paquete_lleno($1::uuid) as lleno`, [t.id]);
          if (x.lleno) break;
          await d.tx((q) => q.query(`select aprobar_cita($1)`, [c.id]));
        }
      }
      await d.query(`select registrar(null, $1, 'tratamiento', 'admin', $2)`, [cleanCedula(p.cedula), `${p.tipo_cirugia || "Paquete"} · ${n} sesiones`]);
      await d.query(`select revisar_tratamiento($1)`, [t.id]);
      return t;
    }
    case "updateTratamiento":
      await d.query(
        `update tratamientos set tipo_cirugia = coalesce($2, tipo_cirugia), sesiones_contratadas = coalesce($3, sesiones_contratadas),
           estado = coalesce($4, estado), pago = coalesce($5, pago), notas = coalesce($6, notas),
           sesiones_previas = coalesce($7, sesiones_previas), estetica = coalesce($8, estetica),
           tipo = case when $9::text in ('drenaje', 'curacion') then $9::text else tipo end,
           origen = case when $3::int is not null or $7::int is not null then 'admin' else origen end,
           automatico = false,
           actualizado = now() where id = $1::uuid`,
        [p.id, p.tipo_cirugia ?? null, entero(p.sesiones_contratadas, 1, 60), p.estado ?? null, p.pago ?? null, p.notas ?? null, entero(p.sesiones_previas, 0, 60), p.estetica ?? null, p.tipo ?? null]);
      if (!p.estado) await d.query(`select revisar_tratamiento($1)`, [p.id]);
      return true;
    case "exportar":
      return d.query(
        `select c.*, to_char(c.fecha, 'YYYY-MM-DD') as fecha, t.tipo_cirugia as tratamiento, t.sesiones_contratadas, numero_sesion(c.tratamiento_id, c.fecha, c.hora) as drenaje_numero
         from citas c left join tratamientos t on t.id = c.tratamiento_id
         where c.fecha between $1::date and $2::date order by c.fecha, c.hora, c.creada`, [p.desde, p.hasta]);

    case "setQr": {
      const horas: number[] = (p.horas || []).map(Number).filter((h: number) => TODAS_HORAS.includes(h));
      const fechas: string[] = (p.fechas || [p.fecha]).filter(esFecha);
      if (!horas.length || !fechas.length || !p.base64) throw new Error("Elige la imagen y al menos una hora");
      const img = Buffer.from(p.base64, "base64");
      await d.tx(async (t) => {
        for (const f of fechas) for (const h of horas)
          await t.query(
            `insert into qr_ascensor (fecha, hora, imagen, mime) values ($1::date, $2, $3, $4)
             on conflict (fecha, hora) do update set imagen = excluded.imagen, mime = excluded.mime, subido = now()`,
            [f, h, img, p.mime]);
      });
      return true;
    }
    case "qrStatus":
      return (await d.query(`select hora from qr_ascensor where fecha = $1::date`, [p.fecha])).map((r) => r.hora);
    case "deleteQr":
      await d.query(`delete from qr_ascensor where fecha = $1::date and hora = $2`, [p.fecha, Number(p.hora)]);
      return true;

    case "listExcepciones":
      return d.query(`select id, to_char(fecha, 'YYYY-MM-DD') as fecha, hora, cupo, motivo from excepciones
                      where fecha >= hoy_ec() order by fecha, hora nulls first`);
    case "crearExcepcion": {
      if (!esFecha(p.fecha)) throw new Error("Fecha inválida");
      const cupo = Math.max(0, Number(p.cupo) || 0);
      const horas: (number | null)[] = p.todoDia ? [null] : (p.horas || []).map(Number).filter((h: number) => TODAS_HORAS.includes(h));
      if (!horas.length) throw new Error("Elige las horas");
      await d.tx(async (t) => {
        for (const h of horas)
          await t.query(
            `insert into excepciones (fecha, hora, cupo, motivo) values ($1::date, $2, $3, $4)
             on conflict (fecha, hora) do update set cupo = excluded.cupo, motivo = excluded.motivo`,
            [p.fecha, h, cupo, String(p.motivo || "")]);
      });
      return ejecutar("listExcepciones", {});
    }
    case "horaCupo": {
      const hora = Number(p.hora), cupo = Number(p.cupo);
      if (!esFecha(p.fecha) || !TODAS_HORAS.includes(hora)) throw new Error("Hora inválida");
      if (!Number.isInteger(cupo) || cupo < 0 || cupo > 4) throw new Error("Elige de 0 a 4 personas");
      await d.tx(async (t) => {
        await t.query(
          `insert into excepciones (fecha, hora, cupo, motivo) values ($1::date, $2::int, $3::int, '')
           on conflict (fecha, hora) do update set cupo = excluded.cupo, motivo = ''`, [p.fecha, hora, cupo]);
        await t.query(
          `delete from excepciones where fecha = $1::date and hora = $2::int and cupo = cupo_dia($1::date, $2::int)
             and not exists (select 1 from excepciones x where x.fecha = $1::date and x.hora is null)`, [p.fecha, hora]);
      });
      return true;
    }
    case "borrarExcepcion":
      await d.query(`delete from excepciones where id = $1::uuid`, [p.id]);
      return ejecutar("listExcepciones", {});

    case "getConfigAdmin": {
      const pub = await configPublica(d);
      const [k] = await d.query(`select permitir_mismo_dia, no_asistio_descuenta, faltas_perdonadas, faltas_para_aprobar, paquete_auto, qr_respaldo is not null as tiene, coalesce(clave_enfermeria, '') <> '' as enf from configuracion where id = 1`);
      const r: ConfigAdmin = { ...pub, permitir_mismo_dia: k.permitir_mismo_dia, no_asistio_descuenta: k.no_asistio_descuenta, faltas_perdonadas: k.faltas_perdonadas, faltas_para_aprobar: k.faltas_para_aprobar, paquete_auto: k.paquete_auto, tiene_qr_respaldo: k.tiene, enfermeria_activa: k.enf };
      return r;
    }
    case "updateConfig": {
      const c = p as Partial<ConfigAdmin>;
      const ind = Array.isArray(c.indicaciones) ? c.indicaciones.join("\n") : null;
      await d.query(
        `update configuracion set
           nombre_centro = coalesce($1, nombre_centro), direccion = coalesce($2, direccion), piso = coalesce($3, piso),
           mapa = coalesce($4, mapa), whatsapp = coalesce($5, whatsapp), indicaciones = coalesce($6, indicaciones),
           mensaje_sin_qr = coalesce($7, mensaje_sin_qr), permitir_mismo_dia = coalesce($8, permitir_mismo_dia),
           horas_min_cambio = coalesce($9, horas_min_cambio), no_asistio_descuenta = coalesce($10, no_asistio_descuenta),
           faltas_perdonadas = coalesce($11, faltas_perdonadas), faltas_para_aprobar = coalesce($12, faltas_para_aprobar),
           paquete_auto = coalesce($13, paquete_auto)
         where id = 1`,
        [c.nombre_centro ?? null, c.direccion ?? null, c.piso ?? null, c.mapa ?? null, c.whatsapp ?? null, ind,
         c.mensaje_sin_qr ?? null, c.permitir_mismo_dia ?? null, c.horas_min_cambio != null ? Number(c.horas_min_cambio) : null,
         c.no_asistio_descuenta ?? null, c.faltas_perdonadas != null ? Math.max(0, Math.min(5, Number(c.faltas_perdonadas))) : null,
         c.faltas_para_aprobar != null ? Math.max(0, Math.min(5, Number(c.faltas_para_aprobar))) : null,
         c.paquete_auto != null ? entero(c.paquete_auto, 0, 60) : null]);
      return ejecutar("getConfigAdmin", {});
    }
    case "setClaveEnfermeria": {
      const clave = String(p.clave ?? "");
      if (clave && clave.length < 6) throw new Error("La clave debe tener al menos 6 caracteres");
      if (clave && passwordOk(clave)) throw new Error("Usa una clave distinta a la de administración");
      await d.query(`update configuracion set clave_enfermeria = $1 where id = 1`, [clave ? hashPassword(clave) : null]);
      return { activa: Boolean(clave) };
    }
    case "enfAgenda": {
      if (!esFecha(p.fecha)) throw new Error("Fecha inválida");
      return d.query(
        `select id, hora, nombre, estado, to_char(fecha, 'YYYY-MM-DD') as fecha,
                (select sesiones_contratadas from tratamientos where id = citas.tratamiento_id) as trat_total,
                numero_sesion(tratamiento_id, fecha, hora) as trat_numero,
                paquete_orden(tratamiento_id) as trat_orden, drenajes_anteriores(tratamiento_id) as trat_previos
           from citas where fecha = $1::date and estado in ('confirmada', 'completada', 'no_asistio') and not por_aprobar order by hora, creada`, [p.fecha]);
    }
    case "enfMarcar": {
      if (!["completada", "no_asistio", "confirmada"].includes(String(p.estado))) throw new Error("Estado inválido");
      const [c] = await d.query(`select fecha > hoy_ec() as futura from citas where id = $1`, [p.id]);
      if (!c) throw new Error("No encontramos esa cita");
      if (c.futura) throw new Error("Solo se marca la asistencia el día de la cita");
      return d.tx(async (t) => {
        await t.query(`select marcar_asistencia($1, $2)`, [p.id, p.estado]);
        await t.query(`update novedades set actor = 'enfermeria' where id = (select max(id) from novedades where cita_id = $1)`, [p.id]);
        return true;
      });
    }
    case "enfGarantia": {
      const g = await ejecutar("adminGarantia", {}) as { faltas_perdonadas: number; tratamientos: Record<string, unknown>[] };
      return { faltas_perdonadas: g.faltas_perdonadas, tratamientos: g.tratamientos.map((t) => Object.fromEntries(Object.entries(t).filter(([k]) => !["telefono", "cedula", "notas", "pago"].includes(k)))) };
    }
    case "adminGarantia": {
      const [k] = await d.query(`select faltas_perdonadas from configuracion where id = 1`);
      const trats = await d.query(
        `select t.*, to_char(t.creado, 'YYYY-MM-DD') as desde, c.nombre, c.telefono, c.codigo
           from tratamientos_resumen t join clientes c on c.cedula = t.cedula
          where t.estado = 'activo' and t.tipo = 'drenaje'
          order by c.nombre`);
      const ids = trats.map((t) => t.id);
      const citas = ids.length ? await d.query(
        `select id, tratamiento_id, to_char(fecha, 'YYYY-MM-DD') as fecha, hora, estado, falta_justificada
           from citas where tratamiento_id = any($1::uuid[]) and estado in ('confirmada', 'completada', 'no_asistio')
          order by fecha, hora`, [ids]) : [];
      return { faltas_perdonadas: k.faltas_perdonadas, tratamientos: trats.map((t) => ({ ...t, citas: citas.filter((c) => c.tratamiento_id === t.id) })) };
    }
    case "justificarFalta": {
      const [c] = await d.query(`update citas set falta_justificada = $2 where id = $1 and estado = 'no_asistio' returning id, cedula`, [p.id, Boolean(p.justificada)]);
      if (!c) throw new Error("Solo se puede justificar una cita marcada como No asistió");
      await d.query(`select registrar($1, $2, 'garantia', 'admin', $3)`, [c.id, c.cedula, p.justificada ? "Falta justificada" : "Falta ya no justificada"]);
      return { ok: true };
    }
    case "restaurarGarantia": {
      const [t] = await d.query(`update tratamientos set garantia_restaurada = $2 where id = $1 returning cedula`, [p.id, Boolean(p.restaurada)]);
      if (!t) throw new Error("Paquete no encontrado");
      await d.query(`select registrar(null, $1, 'garantia', 'admin', $2)`, [t.cedula, p.restaurada ? "Garantía devuelta" : "Garantía quitada"]);
      return { ok: true };
    }
    case "setQrRespaldo":
      await d.query(`update configuracion set qr_respaldo = $1, qr_respaldo_mime = $2 where id = 1`,
        [p.base64 ? Buffer.from(p.base64, "base64") : null, p.base64 ? p.mime : null]);
      return ejecutar("getConfigAdmin", {});
    default:
      throw new Error("Acción desconocida: " + action);
  }
}

const CON_QR = new Set(["getQr", "qrStatus", "availability", "adminList", "setQr"]);
let ultimaLimpieza = 0;
async function limpiarQr() {
  const ahora = Date.now();
  if (ahora - ultimaLimpieza < 60_000) return;
  ultimaLimpieza = ahora;
  try { await (await db()).query(`select limpiar_qr_vencidos()`); } catch (e) { console.error("[limpiarQr]", (e as Error).message); }
}

export async function call<T = any>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (CON_QR.has(action)) await limpiarQr();
  try {
    return await ejecutar(action, payload);
  } catch (e) {
    console.error(`[${action}]`, (e as Error).message);
    throw new BackendError(mensaje(e));
  }
}
