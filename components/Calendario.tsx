"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { DIAS_ADELANTE, DIAS_CERRADOS, diaSemana, fechaLarga, rangoHora, sumarDias } from "@/lib/config";
import { useHoy } from "@/lib/useHoy";
import type { Disponibilidad } from "@/lib/types";
import type { Slot } from "./SlotPicker";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const SEMANA = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"];

interface Props { value: Slot | null; onChange: (s: Slot | null) => void; tomados?: string[]; inicio?: string }
export default function Calendario(props: Props) {
  const hoy = useHoy();
  if (!hoy) return <div className="h-96 animate-pulse rounded-2xl bg-surface-high" />;
  return <Agenda hoy={hoy} {...props} />;
}

function Agenda({ hoy, value, onChange, tomados = [], inicio }: Props & { hoy: string }) {
  const limite = sumarDias(hoy, DIAS_ADELANTE - 1);
  const abierto = (f: string) => f >= hoy && f <= limite && !DIAS_CERRADOS.includes(diaSemana(f));
  const primero = useMemo(() => {
    for (let i = 0; i < DIAS_ADELANTE; i++) if (abierto(sumarDias(hoy, i))) return sumarDias(hoy, i);
    return hoy;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoy]);
  const [elegida, setFecha] = useState(value?.fecha ?? inicio ?? primero);
  let fecha = elegida;
  while (tomados.includes(fecha) || (fecha !== elegida && !abierto(fecha))) {
    fecha = sumarDias(fecha, 1);
    if (fecha > limite) { fecha = elegida; break; }
  }
  const [mesVisto, setMes] = useState<string | null>(null);
  const mes = mesVisto ?? fecha.slice(0, 7);
  const [res, setRes] = useState<{ fecha: string; d?: Disponibilidad; e?: string } | null>(null);
  const disp = res?.fecha === fecha ? res.d ?? null : null;
  const error = res?.fecha === fecha ? res.e ?? "" : "";

  useEffect(() => {
    let vivo = true;
    api<Disponibilidad>("/api/public", "availability", { fecha })
      .then((d) => vivo && setRes({ fecha, d }))
      .catch((e) => vivo && setRes({ fecha, e: e.message }));
    return () => { vivo = false; };
  }, [fecha]);

  const [y, m] = mes.split("-").map(Number);
  const dia1 = `${mes}-01`;
  const enMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const vacias = (diaSemana(dia1) + 6) % 7;
  const celdas: (string | null)[] = [...Array(vacias).fill(null), ...Array.from({ length: enMes }, (_, i) => sumarDias(dia1, i))];
  const mesAnt = sumarDias(dia1, -1).slice(0, 7);
  const mesSig = sumarDias(dia1, enMes).slice(0, 7);
  const puedeAnt = mesAnt >= hoy.slice(0, 7);
  const puedeSig = mesSig <= limite.slice(0, 7);

  const repetido = tomados.includes(fecha);
  const horas = disp && !disp.cerrado && !repetido ? disp.horas.filter((h) => !h.pasada) : [];

  return (
    <div className="grid gap-5 md:grid-cols-2 md:gap-0">
      <section aria-label="Elige el día" className="rounded-3xl bg-onyx p-4 text-white sm:p-6 md:rounded-none md:p-8">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{MESES[m - 1]} {y}</h2>
          <div className="flex gap-1">
            <button type="button" aria-label="Mes anterior" disabled={!puedeAnt} onClick={() => setMes(mesAnt)}
              className="grid h-11 w-11 place-items-center rounded-full text-xl text-gold hover:bg-white/10 disabled:opacity-25">‹</button>
            <button type="button" aria-label="Mes siguiente" disabled={!puedeSig} onClick={() => setMes(mesSig)}
              className="grid h-11 w-11 place-items-center rounded-full text-xl text-gold hover:bg-white/10 disabled:opacity-25">›</button>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {SEMANA.map((d) => <span key={d} className="py-1 text-xs font-semibold text-white/60">{d}</span>)}
          {celdas.map((f, i) => {
            if (!f) return <span key={`v${i}`} />;
            const tomado = tomados.includes(f);
            const ok = abierto(f) && !tomado;
            const sel = f === fecha && !tomado;
            return (
              <button key={f} type="button" disabled={!ok} aria-pressed={sel} aria-label={tomado ? `${fechaLarga(f)}, ya está en tu lista` : fechaLarga(f)}
                onClick={() => { setFecha(f); setMes(null); onChange(null); }}
                className={`mx-auto grid aspect-square w-full max-w-11 place-items-center rounded-full text-[15px] focus-visible:outline-2 focus-visible:outline-gold tabular-nums transition-colors duration-[120ms] ${
                  sel ? "bg-gold font-bold text-onyx" : tomado ? "border-2 border-gold font-bold text-gold" : ok ? "font-semibold hover:bg-white/10" : "text-white/30"
                } ${f === hoy && !sel ? "ring-1 ring-gold" : ""}`}>
                {Number(f.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-white/65">Atendemos de lunes a viernes, excepto feriados. Puedes reservar hasta {DIAS_ADELANTE} días adelante.</p>
      </section>

      <section aria-label="Elige la hora" className="md:p-8">
        <h2 className="font-display text-xl font-bold">Elige la hora</h2>
        <p className="mt-0.5 text-sm text-muted first-letter:uppercase">{fechaLarga(fecha)}</p>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        {!disp && !error && (
          <div className="mt-4 grid grid-cols-2 gap-2">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-surface-high" />)}</div>
        )}
        {disp?.cerrado && <p className="mt-3 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">Ese día no hay atención. Elige otro día.</p>}
        {repetido && <p className="mt-3 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">Ese día ya está en tu lista. Elige otro en el calendario.</p>}
        {disp && !disp.cerrado && !repetido && horas.length === 0 && (
          <p className="mt-3 rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent">Por hoy ya no quedan horarios. Elige otro día.</p>
        )}
        {horas.length > 0 && (
          <div role="radiogroup" aria-label="Horarios" className="mt-4 grid grid-cols-2 gap-2">
            {horas.map((h) => {
              const libres = h.cupo - h.ocupados;
              const lleno = libres <= 0;
              const sel = value?.fecha === fecha && value.hora === h.hora;
              return (
                <button key={h.hora} type="button" role="radio" aria-checked={sel} disabled={lleno}
                  onClick={() => onChange({ fecha, hora: h.hora })}
                  className={`flex min-h-16 flex-col justify-center rounded-xl border px-3.5 py-2 text-left transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${
                    sel ? "border-gold bg-gold text-onyx" : lleno ? "cursor-not-allowed border-transparent bg-surface-high/60 text-muted" : "border-line bg-surface hover:border-onyx"}`}>
                  <span className={`text-[15px] tabular-nums ${lleno ? "font-medium line-through" : "font-semibold"}`}>{rangoHora(h.hora)}</span>
                  <span className={`text-xs tabular-nums ${sel ? "font-semibold" : libres === 1 ? "font-semibold text-gold-deep" : "text-muted"}`}>
                    {lleno ? "Lleno" : sel ? "Tu hora" : `${libres} ${libres === 1 ? "cupo" : "cupos"}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
