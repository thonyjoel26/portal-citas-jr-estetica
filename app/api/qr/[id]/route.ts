import { call } from "@/lib/backend";
import type { Cita } from "@/lib/types";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const r = await call<Cita | null>("getBooking", { id });
    if (!r || r.estado !== "confirmada" || r.por_aprobar) return new Response("No encontrado", { status: 404 });
    const qr = await call<{ mime: string; base64: string; respaldo: boolean } | null>("getQr", { fecha: r.fecha, hora: r.hora, conRespaldo: true });
    if (!qr) return new Response("Aún no hay QR", { status: 404 });
    return new Response(Buffer.from(qr.base64, "base64"), {
      headers: { "Content-Type": qr.mime, "Cache-Control": "private, no-store", "X-Qr-Respaldo": qr.respaldo ? "1" : "0" },
    });
  } catch {
    return new Response("Error", { status: 500 });
  }
}
