import { NextResponse } from "next/server";
import { call, BackendError, bloqueado, fallo, exito, claveEnfermeriaOk } from "@/lib/backend";
import { isAdmin, passwordOk, startSession, endSession, startSessionEnf, ipDe } from "@/lib/auth";

const PERMITIDAS = new Set([
  "availability", "horaCupo", "adminList", "adminGarantia", "justificarFalta", "restaurarGarantia", "adminRecent", "adminCreate", "adminMove", "adminCancel",
  "adminAvisos", "aprobarCitas", "rechazarCitas", "paqueteAvisado",
  "marcarAsistencia", "setPagoCita", "marcarRecordatorio", "updateNotaSesion", "setTratamientoCita",
  "adminClientes", "adminCliente", "buscarCliente", "updateCliente", "unirClientes", "eliminarTratamiento", "crearTratamiento", "updateTratamiento",
  "setQr", "qrStatus", "deleteQr", "listExcepciones", "crearExcepcion", "borrarExcepcion",
  "getConfigAdmin", "updateConfig", "setQrRespaldo", "setClaveEnfermeria",
]);

export async function POST(req: Request) {
  try {
    const { action, payload } = await req.json();
    if (action === "login") {
      const clave = "login:" + ipDe(req);
      const min = await bloqueado(clave);
      if (min) return NextResponse.json({ error: `Demasiados intentos. Espera ${min} minutos.` }, { status: 429 });
      if (!passwordOk(payload?.password)) {
        if (await claveEnfermeriaOk(payload?.password)) {
          await exito(clave);
          await startSessionEnf();
          return NextResponse.json({ data: "enfermeria" });
        }
        await fallo(clave, 5, 15);
        return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
      }
      await exito(clave);
      await startSession();
      return NextResponse.json({ data: true });
    }
    if (action === "logout") {
      await endSession();
      return NextResponse.json({ data: true });
    }
    if (!(await isAdmin())) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
    if (!PERMITIDAS.has(action)) return NextResponse.json({ error: "No permitido" }, { status: 403 });
    return NextResponse.json({ data: await call(action, payload || {}) });
  } catch (e) {
    const msg = e instanceof BackendError ? e.message : "Algo salió mal";
    if (!(e instanceof BackendError)) console.error(e);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
