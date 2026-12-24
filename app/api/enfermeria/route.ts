import { NextResponse } from "next/server";
import { call, BackendError, bloqueado, fallo, exito, claveEnfermeriaOk } from "@/lib/backend";
import { isEnfermeria, startSessionEnf, endSessionEnf, ipDe } from "@/lib/auth";

const PERMITIDAS = new Set(["enfAgenda", "enfMarcar", "enfGarantia", "availability"]);

export async function POST(req: Request) {
  try {
    const { action, payload } = await req.json();
    if (action === "login") {
      const clave = "enf:" + ipDe(req);
      const min = await bloqueado(clave);
      if (min) return NextResponse.json({ error: `Demasiados intentos. Espera ${min} minutos.` }, { status: 429 });
      if (!(await claveEnfermeriaOk(String(payload?.password || "")))) {
        await fallo(clave, 5, 15);
        return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
      }
      await exito(clave);
      await startSessionEnf();
      return NextResponse.json({ data: true });
    }
    if (action === "logout") {
      await endSessionEnf();
      return NextResponse.json({ data: true });
    }
    if (!(await isEnfermeria())) return NextResponse.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
    if (!PERMITIDAS.has(action)) return NextResponse.json({ error: "No permitido" }, { status: 403 });
    return NextResponse.json({ data: await call(action, payload || {}) });
  } catch (e) {
    const msg = e instanceof BackendError ? e.message : "Algo salió mal";
    if (!(e instanceof BackendError)) console.error(e);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
