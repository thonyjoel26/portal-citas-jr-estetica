import { call } from "@/lib/backend";
import { isAdmin } from "@/lib/auth";

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("No autorizado", { status: 401 });
  const u = new URL(req.url);
  const respaldo = u.searchParams.get("respaldo") === "1";
  const qr = await (respaldo
    ? call<{ mime: string; base64: string } | null>("getQrRespaldo")
    : call<{ mime: string; base64: string } | null>("getQr", { fecha: u.searchParams.get("fecha"), hora: Number(u.searchParams.get("hora")) }));
  if (!qr) return new Response("Sin QR", { status: 404 });
  return new Response(Buffer.from(qr.base64, "base64"), {
    headers: { "Content-Type": qr.mime, "Cache-Control": "private, no-store" },
  });
}
