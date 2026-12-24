"use client";
import { useState } from "react";
import { api, nombreBonito, waLink } from "@/lib/client";
import { fechaLarga, rangoHora } from "@/lib/config";

const A = "/api/admin" as const;

export interface PorAprobar { id: string; cedula: string; nombre: string; telefono: string; fecha: string; hora: number; faltas: string[]; por_comprar: boolean; compra_numero: number | null; compra_paquete: number | null; paquete_nuevo: number }
export interface PorTerminar { id: string; cedula: string; nombre: string; telefono: string; total: number; quedan: number; proxima: string | null }
export interface AvisosAdmin { porAprobar: PorAprobar[]; porTerminar: PorTerminar[] }

const primerNombre = (n: string) => nombreBonito(n).split(" ")[0];
const diaHora = (c: { fecha: string; hora: number }) => `${fechaLarga(c.fecha).toLowerCase()}, ${rangoHora(c.hora)}`;
const dm = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;

export function PorAprobarCard({ lista, centro, abrirFicha, onCambio }: {
  lista: PorAprobar[]; centro: string; abrirFicha: (cedula: string) => void; onCambio: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [avisar, setAvisar] = useState<{ nombre: string; telefono: string; txt: string; ok: boolean } | null>(null);
  const grupos = new Map<string, PorAprobar[]>();
  lista.forEach((c) => grupos.set(c.cedula, [...(grupos.get(c.cedula) ?? []), c]));
  if (!lista.length && !avisar) return null;

  async function resolver(citas: PorAprobar[], aprobar: boolean) {
    const c = citas[0];
    const cuales = citas.map(diaHora).join("; ");
    if (!aprobar && !confirm(`¿Rechazar la reserva de ${nombreBonito(c.nombre)} (${cuales})? La hora queda libre para otra persona.`)) return;
    setOcupado(true); setError("");
    try {
      await api(A, aprobar ? "aprobarCitas" : "rechazarCitas", { ids: citas.map((x) => x.id) });
      const una = citas.length === 1;
      setAvisar({ nombre: c.nombre, telefono: c.telefono, ok: aprobar, txt: aprobar
        ? `Hola ${primerNombre(c.nombre)}, ${una ? "tu cita" : "tus citas"} en ${centro} ${una ? "quedó aprobada" : "quedaron aprobadas"}: ${cuales}.${citas.some((x) => x.por_comprar) ? " Ya tienes activo tu nuevo paquete de drenajes." : ""}\n\nTu código QR está en ${location.origin}/mi-cita. Si no puedes venir, por favor cancélala a tiempo ahí mismo. ¡Te esperamos!`
        : `Hola ${primerNombre(c.nombre)}, no pudimos confirmar tu reserva en ${centro} (${cuales}). Escríbenos por aquí y te ayudamos a encontrar otra opción.` });
    } catch (e) { setError((e as Error).message); }
    setOcupado(false);
    onCambio();
  }

  const preguntar = (g: PorAprobar[]) => {
    const c = g.find((x) => x.por_comprar);
    if (!c || c.telefono.replace(/\D/g, "").length < 7) return undefined;
    return waLink(c.telefono, `Hola ${primerNombre(c.nombre)}, ya completaste tu paquete${c.compra_paquete ? ` de ${c.compra_paquete} drenajes` : ""} en ${centro}. Tu reserva (${diaHora(c)}) sería tu drenaje ${c.compra_numero} y es parte de un paquete nuevo de ${c.paquete_nuevo || 10}. ¿Te gustaría comprarlo? Tu hora está apartada mientras nos confirmas.`);
  };

  return (
    <section className="overflow-hidden rounded-[10px] border border-[#ecd9a6] bg-surface">
      <h2 className="flex justify-between bg-[#fdf5e2] px-4 py-2.5 text-sm font-semibold text-[#7a5d05]">
        Esperan tu aprobación{grupos.size > 0 && <span className="tabular-nums">{grupos.size}</span>}
      </h2>
      {error && <p role="alert" className="px-4 pt-3 text-xs text-danger">{error}</p>}
      {avisar && (
        <div role="status" className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5 text-[13px]">
          <span><b className="font-semibold">{nombreBonito(avisar.nombre)}</b>: {avisar.ok ? "aprobada" : "rechazada, hora libre"}</span>
          <span className="flex shrink-0 items-center gap-2">
            <a className="btn-wa min-h-9 px-3 py-1 text-xs" href={waLink(avisar.telefono, avisar.txt)} target="_blank" rel="noreferrer" onClick={() => setAvisar(null)}>Avisarle</a>
            <button aria-label="Cerrar" className="min-h-9 px-1 text-muted hover:text-ink" onClick={() => setAvisar(null)}>✕</button>
          </span>
        </div>
      )}
      <ul className="divide-y divide-line">
        {[...grupos.values()].map((g) => (
          <li key={g[0].cedula} className="px-4 py-3">
            <button className="text-left text-sm font-semibold underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => abrirFicha(g[0].cedula)}>{nombreBonito(g[0].nombre)}</button>
            {g.some((c) => c.por_comprar) && (
              <p className="mt-0.5 text-xs leading-relaxed">
                Completó su paquete{g[0].compra_paquete ? ` de ${g[0].compra_paquete}` : ""}. <b>¿Compró otro?</b> Al aprobar se crea su paquete de {g[0].paquete_nuevo || 10} drenajes.
              </p>
            )}
            {g[0].faltas.length > 0 && <p className="mt-0.5 text-xs leading-relaxed text-danger">
              Ha faltado {g[0].faltas.length} {g[0].faltas.length === 1 ? "vez" : "veces"} sin justificar en los últimos 3 meses ({g[0].faltas.map(dm).join(", ")}).
            </p>}
            <p className="mt-0.5 text-xs text-muted">{g.length === 1 ? "La hora está apartada" : "Las horas están apartadas"} hasta que decidas.</p>
            <ul className="mt-2 space-y-2">
              {g.map((c) => (
                <li key={c.id} className="rounded-lg border border-line p-2.5">
                  <p className="text-[13px] font-semibold">{fechaLarga(c.fecha)}</p>
                  <p className="text-xs tabular-nums text-muted">{rangoHora(c.hora)}{c.por_comprar && <b className="font-semibold text-ink">, drenaje {c.compra_numero}</b>}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button disabled={ocupado} className="btn-primary min-h-11 px-2 py-1 text-xs lg:min-h-9" onClick={() => resolver([c], true)}>{c.por_comprar ? "Sí compró" : "Aprobar"}</button>
                    <button disabled={ocupado} className="btn-danger min-h-11 px-2 py-1 text-xs lg:min-h-9" onClick={() => resolver([c], false)}>Rechazar</button>
                  </div>
                </li>
              ))}
            </ul>
            {g.length > 1 && <button disabled={ocupado} className="btn-ghost mt-2 min-h-11 w-full px-2 py-1 text-xs lg:min-h-9" onClick={() => resolver(g, true)}>Aprobar las {g.length}</button>}
            {preguntar(g) && <a className="btn-wa mt-2 min-h-11 w-full px-2 py-1 text-xs lg:min-h-9" href={preguntar(g)} target="_blank" rel="noreferrer">Preguntarle por WhatsApp</a>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PorTerminarCard({ lista, centro, abrirFicha, onCambio }: {
  lista: PorTerminar[]; centro: string; abrirFicha: (cedula: string) => void; onCambio: () => void;
}) {
  const [todas, setTodas] = useState(false);
  if (!lista.length) return null;
  const avisada = (id: string) => api(A, "paqueteAvisado", { id }).then(onCambio).catch((e) => alert((e as Error).message));
  const mensaje = (p: PorTerminar) =>
    `Hola ${primerNombre(p.nombre)}, ¿cómo te has sentido con tus drenajes? Te ${p.quedan === 1 ? "queda 1 drenaje" : `quedan ${p.quedan} drenajes`} de tu paquete en ${centro}. Si quieres continuar, te ayudamos a separar tu siguiente paquete. ¿Te gustaría que te contemos las opciones?`;
  return (
    <section className="overflow-hidden rounded-[10px] border border-line bg-surface">
      <h2 className="flex justify-between px-4 py-2.5 text-sm font-semibold">Paquetes por terminar<span className="tabular-nums text-muted">{lista.length}</span></h2>
      <ul>
        {(todas ? lista : lista.slice(0, 4)).map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
            <div className="min-w-0">
              <button className="block max-w-full truncate text-left text-[13px] font-semibold hover:underline" onClick={() => abrirFicha(p.cedula)}>{nombreBonito(p.nombre)}</button>
              <p className="text-xs tabular-nums text-muted">{p.quedan === 1 ? "Le queda 1" : `Le quedan ${p.quedan}`} de {p.total}</p>
            </div>
            <span className="flex shrink-0 items-center gap-1">
              {p.telefono.replace(/\D/g, "").length >= 9 && (
                <a className="btn-wa min-h-11 px-3 py-1 text-xs lg:min-h-9" href={waLink(p.telefono, mensaje(p))} target="_blank" rel="noreferrer" onClick={() => avisada(p.id)}>Ofrecer</a>
              )}
              <button className="min-h-11 px-2 text-xs font-medium text-muted underline underline-offset-4 hover:text-ink lg:min-h-9" aria-label={`Quitar aviso de ${nombreBonito(p.nombre)}`} onClick={() => avisada(p.id)}>Quitar</button>
            </span>
          </li>
        ))}
      </ul>
      {lista.length > 4 && (
        <button className="min-h-11 w-full border-t border-line text-xs font-medium text-muted underline underline-offset-4 hover:text-ink" onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver las ${lista.length}`}</button>
      )}
    </section>
  );
}
