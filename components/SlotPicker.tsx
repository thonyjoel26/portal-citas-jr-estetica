"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { CUPO_NORMAL, DIAS_ADELANTE, DIAS_CERRADOS, diaSemana, parteDelDia, rangoHora, sumarDias } from "@/lib/config";
import { useHoy } from "@/lib/useHoy";
import type { Disponibilidad } from "@/lib/types";

export interface Slot { fecha: string; hora: number }

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

interface Props {
  endpoint?: "/api/public" | "/api/admin";
  value: Slot | null;
  onChange: (s: Slot | null) => void;
  actual?: Slot;
  admin?: boolean;
  numerado?: boolean;
}

export default function SlotPicker(props: Props) {
  const hoy = useHoy();
  if (!hoy) return <div className="h-72 rounded-2xl bg-surface-high animate-pulse" />;
  return <Picker {...props} hoy={hoy} />;
}

function Picker({ endpoint = "/api/public", value, onChange, actual, admin = false, numerado = false, hoy }: Props & { hoy: string }) {
  const dias = useMemo(() => Array.from({ length: DIAS_ADELANTE }, (_, i) => sumarDias(hoy, i)), [hoy]);
  const primerAbierto = dias.find((d) => !DIAS_CERRADOS.includes(diaSemana(d))) ?? dias[0];
  const [fecha, setFecha] = useState(value?.fecha ?? actual?.fecha ?? primerAbierto);
  const [res, setRes] = useState<{ fecha: string; d?: Disponibilidad; e?: string } | null>(null);
  const disp = res?.fecha === fecha ? res.d ?? null : null;
  const error = res?.fecha === fecha ? res.e ?? "" : "";

  useEffect(() => {
    let vivo = true;
    api<Disponibilidad>(endpoint, "availability", { fecha })
      .then((d) => vivo && setRes({ fecha, d }))
      .catch((e) => vivo && setRes({ fecha, e: e.message }));
    return () => { vivo = false; };
  }, [fecha, endpoint]);

  const MESES_LARGOS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const titulo = (n: string, t: string) => (
    <h2 className="text-base font-semibold">{numerado ? `${n}. ${t}` : t}</h2>
  );

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          {titulo("1", "Elige el día")}
          <span className="text-xs font-semibold text-muted">{MESES_LARGOS[mes - 1]} {anio}</span>
        </div>
        <div role="radiogroup" aria-label="Días" className="scroll-x -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1">
          {dias.map((d) => {
            const cerrado = DIAS_CERRADOS.includes(diaSemana(d));
            const dd = Number(d.split("-")[2]);
            const sel = d === fecha;
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={sel}
                disabled={cerrado}
                onClick={() => { setFecha(d); onChange(null); }}
                className={`flex min-h-[72px] min-w-[72px] shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-2xl px-4 py-2 transition-colors duration-[120ms] ${
                  sel ? "bg-brand text-white" : "border border-line bg-surface hover:bg-brand-soft/40"
                } disabled:opacity-35`}
              >
                <span className={`text-xs font-semibold ${sel ? "opacity-90" : "text-muted"}`}>{DIAS[diaSemana(d)]}</span>
                <span className="font-display text-xl font-bold tabular-nums leading-none">{dd}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          {titulo("2", "Elige tu horario")}
          <span className="text-xs font-semibold text-brand">{DIAS[diaSemana(fecha)]} {dia} {MESES[mes - 1]}</span>
        </div>
        {!admin && <p className="text-sm text-muted">Las horas llenas no se pueden elegir.</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        {!disp && !error && (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-[74px] animate-pulse rounded-2xl bg-surface-high" />)}
          </div>
        )}
        {disp?.cerrado && (
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">Ese día no hay atención. Elige otro día.</p>
        )}
        {disp && !disp.cerrado && !admin && disp.horas.every((h) => h.pasada) && (
          <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">Por hoy ya no quedan horarios. Elige otro día.</p>
        )}
        {disp && !disp.cerrado && (
          <div role="radiogroup" aria-label="Horarios" className="flex flex-col gap-2">
            {disp.horas.filter((h) => admin || !h.pasada).map((h) => {
              const propio = actual && actual.fecha === fecha && actual.hora === h.hora ? 1 : 0;
              const libres = h.cupo - h.ocupados + propio;
              const lleno = libres <= 0;
              const sel = value?.fecha === fecha && value.hora === h.hora;
              const deshabilitado = h.pasada || (lleno && !admin) || (propio === 1 && !admin);
              const sub = propio ? "Tu hora actual" : h.pasada ? "Ya pasó" : sel ? "Seleccionado" : parteDelDia(h.hora) + (h.cupo < CUPO_NORMAL && h.cupo > 0 ? ` · máx. ${h.cupo}` : "");
              const badge = h.pasada ? "" : lleno ? (admin ? "Lleno · sobrecupo" : "Lleno") : `${libres} ${libres === 1 ? "cupo" : "cupos"}`;
              const badgeCls = sel ? "bg-brand text-white" : lleno ? "bg-surface-high text-muted" : libres === 1 ? "bg-accent-soft text-accent" : "bg-brand-soft text-brand";
              return (
                <button
                  key={h.hora}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  disabled={deshabilitado}
                  onClick={() => onChange({ fecha, hora: h.hora })}
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl p-4 text-left transition-colors duration-[120ms] ${
                    sel ? "border-2 border-brand bg-brand-soft/50" : "border border-line bg-surface hover:bg-brand-soft/40"
                  } disabled:cursor-not-allowed disabled:bg-surface-low disabled:opacity-55`}
                >
                  <span className="flex items-center gap-4">
                    <Reloj marcado={sel} />
                    <span className="flex flex-col">
                      <span className="font-mono text-base font-medium tabular-nums">{rangoHora(h.hora)}</span>
                      <span className={`text-xs font-semibold ${sel ? "text-brand" : "text-muted"}`}>{sub}</span>
                    </span>
                  </span>
                  {badge && <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${badgeCls}`}>{badge}</span>}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Reloj({ marcado }: { marcado: boolean }) {
  return marcado ? (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" className="shrink-0 text-brand"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-brand"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
  );
}
