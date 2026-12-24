import { NextResponse } from "next/server";
import { call, BackendError, bloqueado, fallo, exito } from "@/lib/backend";
import { ipDe } from "@/lib/auth";
import type { Cita } from "@/lib/types";

const PERMITIDAS = new Set(["config", "availability", "create", "createVarias", "find", "recordarme", "reschedule", "cancel"]);

const limpiar = (r: Cita) => ({
  id: r.id, fecha: r.fecha, hora: r.hora, nombre: r.nombre, estado: r.estado,
  trat_total: r.trat_total, trat_usadas: r.trat_usadas, trat_numero: r.trat_numero, trat_orden: r.trat_orden, trat_previos: r.trat_previos,
  por_aprobar: r.por_aprobar, por_comprar: r.por_comprar, compra_numero: r.compra_numero, compra_paquete: r.compra_paquete,
});

export async function POST(req: Request) {
  try {
    const { action, payload } = await req.json();
    if (!PERMITIDAS.has(action)) return NextResponse.json({ error: "No permitido" }, { status: 403 });

    const verifica = action === "find" || action === "reschedule" || action === "cancel";
    const clave = "micita:" + ipDe(req);
    if (verifica) {
      const min = await bloqueado(clave);
      if (min) return NextResponse.json({ error: `Demasiados intentos. Espera ${min} minutos o escríbenos por WhatsApp.` }, { status: 429 });
    }
    let data;
    try {
      data = await call(action, payload || {});
    } catch (e) {
      if (verifica && /no coinciden/.test((e as Error).message)) await fallo(clave, 8, 15);
      throw e;
    }
    if (action === "find") {
      if ((data as Cita[]).length === 0) await fallo(clave, 8, 15);
      else await exito(clave);
      return NextResponse.json({ data: (data as Cita[]).map(limpiar) });
    }
    if (action === "createVarias")
      return NextResponse.json({ data: data.citas ? { citas: (data.citas as Cita[]).map(limpiar) } : data });
    if (action === "create" || action === "reschedule" || action === "cancel")
      return NextResponse.json({ data: limpiar(data as Cita) });
    return NextResponse.json({ data });
  } catch (e) {
    const msg = e instanceof BackendError ? e.message : "Algo salió mal. Intenta de nuevo.";
    if (!(e instanceof BackendError)) console.error(e);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
