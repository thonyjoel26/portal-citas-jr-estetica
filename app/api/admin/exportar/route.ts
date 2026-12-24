import ExcelJS from "exceljs";
import { call } from "@/lib/backend";
import { isAdmin } from "@/lib/auth";
import { rangoHora } from "@/lib/config";
import { ESTADO_TEXTO, type Cita } from "@/lib/types";

type Fila = Cita & { tratamiento: string | null; sesiones_contratadas: number | null; drenaje_numero: number | null };
const PAGO: Record<string, string> = { pendiente: "Pendiente", abono: "Abono", pagado: "Pagado" };

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("No autorizado", { status: 401 });
  const u = new URL(req.url);
  const desde = u.searchParams.get("desde") || "2000-01-01";
  const hasta = u.searchParams.get("hasta") || "2100-12-31";
  const rows = await call<Fila[]>("exportar", { desde, hasta });
  const fecha = (v: string | Date | null) =>
    v ? new Date(v).toLocaleString("es-EC", { timeZone: "America/Guayaquil" }) : "";

  const wb = new ExcelJS.Workbook();
  wb.creator = "Portal de reservas";

  const citas = wb.addWorksheet("Citas", { views: [{ state: "frozen", ySplit: 1 }] });
  citas.columns = [
    { header: "Fecha", key: "fecha", width: 12 },
    { header: "Hora", key: "hora", width: 15 },
    { header: "Nombre", key: "nombre", width: 28 },
    { header: "Cédula", key: "cedula", width: 14 },
    { header: "Teléfono", key: "telefono", width: 14 },
    { header: "Cirugía", key: "cirugia", width: 22 },
    { header: "Estado", key: "estado", width: 22 },
    { header: "Pago", key: "pago", width: 11 },
    { header: "Paquete", key: "tratamiento", width: 24 },
    { header: "Sobrecupo", key: "sobrecupo", width: 10 },
    { header: "Agendada por", key: "creada_por", width: 12 },
    { header: "Recordatorio", key: "recordatorio", width: 18 },
    { header: "Notas del cliente", key: "notas", width: 30 },
    { header: "Notas de la sesión", key: "notas_admin", width: 40 },
    { header: "Reservada el", key: "creada", width: 18 },
  ];
  for (const r of rows) {
    citas.addRow({
      ...r,
      hora: rangoHora(r.hora),
      estado: ESTADO_TEXTO[r.estado] ?? r.estado,
      pago: PAGO[r.pago] ?? r.pago,
      tratamiento: r.tratamiento_id ? `${r.tratamiento || "Paquete"} · drenaje ${Math.min(r.drenaje_numero ?? 0, r.sesiones_contratadas ?? 0)} de ${r.sesiones_contratadas}` : "",
      sobrecupo: r.sobrecupo ? "Sí" : "",
      recordatorio: r.recordatorio_enviado ? fecha(r.recordatorio_fecha) || "Sí" : "",
      creada: fecha(r.creada),
    });
  }
  citas.getRow(1).font = { bold: true };
  citas.autoFilter = { from: "A1", to: "O1" };

  type Res = { nombre: string; cedula: string; telefono: string; cirugia: string; asistio: number; faltas: number; agendadas: number; canceladas: number; primera: string; ultima: string };
  const porCliente = new Map<string, Res>();
  for (const r of rows) {
    const c = porCliente.get(r.cedula) ?? { nombre: r.nombre, cedula: r.cedula, telefono: r.telefono, cirugia: r.cirugia, asistio: 0, faltas: 0, agendadas: 0, canceladas: 0, primera: r.fecha, ultima: r.fecha };
    if (r.estado === "completada") c.asistio++;
    else if (r.estado === "no_asistio") c.faltas++;
    else if (r.estado === "confirmada") c.agendadas++;
    else c.canceladas++;
    if (r.fecha < c.primera) c.primera = r.fecha;
    if (r.fecha > c.ultima) c.ultima = r.fecha;
    porCliente.set(r.cedula, c);
  }
  const res = wb.addWorksheet("Por cliente", { views: [{ state: "frozen", ySplit: 1 }] });
  res.columns = [
    { header: "Nombre", key: "nombre", width: 28 },
    { header: "Cédula", key: "cedula", width: 14 },
    { header: "Teléfono", key: "telefono", width: 14 },
    { header: "Cirugía", key: "cirugia", width: 22 },
    { header: "Asistió", key: "asistio", width: 9 },
    { header: "No asistió", key: "faltas", width: 10 },
    { header: "Por venir", key: "agendadas", width: 10 },
    { header: "Canceladas", key: "canceladas", width: 11 },
    { header: "Primera", key: "primera", width: 12 },
    { header: "Última", key: "ultima", width: 12 },
  ];
  [...porCliente.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)).forEach((c) => res.addRow(c));
  res.getRow(1).font = { bold: true };

  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="citas_${desde}_a_${hasta}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
