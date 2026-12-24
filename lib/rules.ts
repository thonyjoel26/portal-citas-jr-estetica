import crypto from "crypto";
import { cedulaValida } from "./client";
import { revisarDocumento } from "./documento";

export function norm(s: string) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]/g, " ").replace(/\s+/g, " ").trim();
}
export function nameMatches(stored: string, given: string) {
  const a = norm(stored).split(" ");
  const g = norm(given).split(" ").filter(Boolean);
  return g.length > 0 && g.every((w) => a.includes(w));
}
export const cleanCedula = (c: unknown) => String(c || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
export const soloDigitos = (s: unknown) => String(s || "").replace(/\D/g, "");
export const genId = () => crypto.randomBytes(8).toString("base64url").slice(0, 10).toLowerCase().replace(/[-_]/g, "x");
export const esFecha = (f: unknown): f is string => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f);

export function datosCliente(p: { nombre?: string; cedula?: string; telefono?: string; cirugia?: string; notas?: string; doc_pais?: string; doc_tipo?: string }) {
  const nombre = String(p.nombre || "").replace(/\s+/g, " ").trim();
  const cedula = cleanCedula(p.cedula);
  const telefono = String(p.telefono || "").replace(/[^0-9+]/g, "");
  if (nombre.length < 3) throw new Error("Escribe el nombre completo");
  if (cedula.length < 5) throw new Error("Cédula o documento inválido");
  if (p.doc_pais && !revisarDocumento(cedula, String(p.doc_pais), String(p.doc_tipo || ""), cedulaValida).ok)
    throw new Error(`Ese documento no tiene el formato de ${p.doc_pais}. Revísalo o usa tu pasaporte.`);
  if (soloDigitos(telefono).length < 7) throw new Error("Teléfono inválido");
  return { nombre, cedula, telefono, cirugia: String(p.cirugia || "").trim(), notas: String(p.notas || "").trim() };
}
