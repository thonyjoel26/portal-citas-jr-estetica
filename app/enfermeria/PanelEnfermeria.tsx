"use client";
import { drenaje as textoDrenaje } from "@/lib/drenaje";
import { useCallback, useEffect, useState } from "react";
import Logo from "@/components/Logo";
import { api, nombreBonito } from "@/lib/client";
import { HORAS, HORARIO_SABADO, esSabado, fechaLarga, hoyStr, cupo as cupoBase, sumarDias } from "@/lib/config";
import type { Disponibilidad } from "@/lib/types";
import { useConfig } from "@/lib/useConfig";
import { Garantia } from "../admin/Panel";

const E = "/api/enfermeria" as const;
type Estado = "confirmada" | "completada" | "no_asistio";
type CitaEnf = { id: string; hora: number; nombre: string; estado: Estado; fecha: string; trat_total: number | null; trat_numero: number | null; trat_orden: number | null; trat_previos: number | null };
type Tab = "agenda" | "garantia";

const horaAhora = () => Number(new Date().toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Guayaquil" }));
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
const drenaje = (c: CitaEnf) => textoDrenaje(c, true) || "Sin paquete";

export default function PanelEnfermeria() {
  const [tab, setTab] = useState<Tab>("agenda");
  const nombre = useConfig()?.nombre_centro ?? "JR Estética";
  const tabs: [Tab, string, string][] = [
    ["agenda", "Agenda", "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"],
    ["garantia", "Garantía", "M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3ZM9 12l2 2 4-4"],
  ];
  const salir = async () => { await api(E, "logout"); location.reload(); };
  const marca = (
    <div className="flex min-w-0 items-center gap-2">
      <Logo />
      <div className="min-w-0">
        <p className="truncate text-base font-semibold leading-tight">{nombre}</p>
        <p className="text-xs font-semibold text-muted lg:text-[#d4af37]">Enfermería</p>
      </div>
    </div>
  );

  return (
    <div className="inst lg:flex lg:min-h-dvh">
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-56 lg:shrink-0 lg:flex-col lg:justify-between lg:bg-onyx lg:p-4 lg:text-white">
        <div>
          <div className="mb-6 px-2">{marca}</div>
          <nav aria-label="Secciones" className="flex flex-col gap-1">
            {tabs.map(([k, t, d]) => (
              <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined}
                className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-[120ms] ${
                  tab === k ? "bg-white/10 font-semibold text-white shadow-[inset_3px_0_0_#d4af37]" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
                <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
                {t}
              </button>
            ))}
          </nav>
        </div>
        <button className="min-h-11 w-full rounded-lg border border-white/20 text-sm font-semibold text-white transition-colors hover:bg-white/10" onClick={salir}>Salir</button>
      </aside>

      <div className={`mx-auto w-full min-w-0 px-4 pb-28 lg:px-7 ${tab === "agenda" ? "max-w-6xl lg:pt-6" : "max-w-4xl"}`}>
        <header className="flex items-center justify-between gap-2 pt-5 pb-3 lg:hidden">
          {marca}
          <button className="text-sm font-semibold text-muted hover:text-ink" onClick={salir}>Salir</button>
        </header>
        <nav className="sticky top-0 z-10 -mx-4 flex gap-1.5 bg-bg/95 px-4 py-2 backdrop-blur lg:hidden">
          {tabs.map(([k, t]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex min-h-10 flex-1 items-center justify-center rounded-lg px-4 text-sm font-medium ${tab === k ? "bg-brand text-white" : "border border-line bg-surface text-ink"}`}>{t}</button>
          ))}
        </nav>
        <h1 className={tab === "agenda" ? "sr-only" : "mt-8 mb-4 hidden text-2xl font-semibold tracking-tight lg:block"}>{tabs.find((x) => x[0] === tab)?.[1]}</h1>
        <div className="mt-3 lg:mt-0">
          {tab === "agenda" ? <AgendaEnf /> : <Garantia soloLectura />}
        </div>
      </div>
    </div>
  );
}

function AgendaEnf() {
  const [fecha, setFechaRaw] = useState(hoyStr());
  const [citas, setCitas] = useState<CitaEnf[] | null>(null);
  const [error, setError] = useState("");
  const [disp, setDisp] = useState<Disponibilidad | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const setFecha = (f: string) => { setCitas(null); setFechaRaw(f); };

  const cargar = useCallback(() => {
    api<CitaEnf[]>(E, "enfAgenda", { fecha }).then((r) => { setCitas(r); setError(""); }).catch((e) => setError(e.message));
  }, [fecha]);
  useEffect(() => {
    let vivo = true;
    const traer = () => Promise.all([api<CitaEnf[]>(E, "enfAgenda", { fecha }), api<Disponibilidad>(E, "availability", { fecha })])
      .then(([r, d]) => { if (vivo) { setCitas(r); setDisp(d); setError(""); } }).catch((e) => vivo && setError(e.message));
    traer();
    const t = setInterval(traer, 30000);
    return () => { vivo = false; clearInterval(t); };
  }, [fecha]);

  const marcar = async (c: CitaEnf, estado: Estado) => {
    setOcupado(c.id);
    try { await api(E, "enfMarcar", { id: c.id, estado }); cargar(); }
    catch (e) { alert((e as Error).message); }
    finally { setOcupado(null); }
  };

  const horas = [...new Set([...(esSabado(fecha) ? Object.keys(HORARIO_SABADO).map(Number) : HORAS), ...(disp?.horas.map((x) => x.hora) ?? []), ...(citas?.map((c) => c.hora) ?? [])])].sort((a, b) => a - b);
  const hoy = fecha === hoyStr();
  const futura = fecha > hoyStr();
  const ahora = horaAhora();
  const de = (e: Estado) => citas?.filter((c) => c.estado === e) ?? [];
  const falta = (c: CitaEnf) => c.estado === "confirmada" && (fecha < hoyStr() || (hoy && c.hora < ahora));
  const deshacer = (c: CitaEnf) => (
    <button disabled={ocupado === c.id} onClick={() => marcar(c, "confirmada")} aria-label={`Deshacer: ${nombreBonito(c.nombre)}`}
      className="-my-2 shrink-0 py-2 text-xs text-muted underline underline-offset-4 hover:text-ink disabled:opacity-50">Deshacer</button>
  );
  const lista = (e: Estado, id: string, titulo: string, color: string, vacio: string) => (
    <section id={id} className="scroll-mt-16 overflow-hidden rounded-lg border border-line bg-surface">
      <h2 className={`flex justify-between px-3.5 py-2.5 text-sm font-semibold ${color}`}>{titulo}<span className="tabular-nums">{citas ? de(e).length : "–"}</span></h2>
      {citas && de(e).length === 0 && <p className="border-t border-line px-3.5 py-3 text-xs text-muted">{vacio}</p>}
      <ul>
        {de(e).map((c) => (
          <li key={c.id} className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 border-t border-line px-3.5 py-2.5 text-[13px]">
            <span className="font-semibold tabular-nums text-muted">{hh(c.hora)}</span>
            <span className="break-words font-semibold leading-snug">{nombreBonito(c.nombre)}</span>
            {deshacer(c)}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex gap-1.5">
          <button className={`min-h-10 rounded-lg border px-3.5 text-sm font-semibold ${hoy ? "border-onyx bg-onyx text-white" : "border-line bg-surface hover:bg-surface-high"}`} onClick={() => setFecha(hoyStr())}>Hoy</button>
          <button className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-lg hover:bg-surface-high" onClick={() => setFecha(sumarDias(fecha, -1))} aria-label="Día anterior">‹</button>
          <button className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-surface text-lg hover:bg-surface-high" onClick={() => setFecha(sumarDias(fecha, 1))} aria-label="Día siguiente">›</button>
        </div>
        <label className="relative flex min-w-0 cursor-pointer items-center gap-2 rounded-lg py-1 pr-2 hover:bg-surface-high">
          <span className="truncate text-lg font-semibold tracking-tight first-letter:uppercase sm:text-xl">{fechaLarga(fecha)}</span>
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-muted"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>
          <input type="date" aria-label="Elegir fecha" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0" onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()} />
        </label>
        <p className="flex w-full gap-5 text-[13px] text-muted xl:ml-auto xl:w-auto">
          <span><b className="mr-1 text-base tabular-nums text-ink">{citas ? de("confirmada").length : "–"}</b>por llegar</span>
          <a href="#asistieron"><b className="mr-1 text-base tabular-nums text-ink">{citas ? de("completada").length : "–"}</b>asistieron</a>
          <a href="#no-vinieron"><b className="mr-1 text-base tabular-nums text-ink">{citas ? de("no_asistio").length : "–"}</b>no vinieron</a>
        </p>
      </div>
      {futura && <p className="mt-3 text-xs text-muted">Este día aún no llega: la asistencia se marca el mismo día.</p>}
      {error && <p className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_290px]">
        <div className="card overflow-hidden">
          {horas.map((h) => {
            const delaHora = citas?.filter((c) => c.hora === h) ?? [];
            const esAhora = hoy && ahora === h;
            const cupo = disp?.horas.find((x) => x.hora === h)?.cupo ?? (esSabado(fecha) ? HORARIO_SABADO[h] ?? 0 : cupoBase(h));
            return (
              <section key={h} className={`grid grid-cols-[68px_minmax(0,1fr)] border-b border-line last:border-0 sm:grid-cols-[80px_minmax(0,1fr)] ${esAhora ? "bg-[#fbf7ea]" : ""}`}>
                <div className={`border-r border-line py-3 pl-3 pr-1 ${esAhora ? "shadow-[inset_4px_0_0_#d4af37]" : ""}`}>
                  <p className="text-[15px] font-semibold tabular-nums">{hh(h)}</p>
                  {esAhora && <p className="text-xs font-bold text-[#7a5d05]">Ahora</p>}
                  <p className="mt-0.5 text-xs font-medium tabular-nums text-muted">{cupo === 0 && !delaHora.length ? "Cerrado" : `${delaHora.length} de ${cupo}`}</p>
                </div>
                <div className="grid gap-2 p-2 sm:grid-cols-3 sm:p-2.5">
                  {delaHora.map((c) => (
                    <div key={c.id} className={`flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2.5 ${
                      c.estado === "completada" ? "border-ok-line bg-ok-soft" : c.estado === "no_asistio" ? "border-danger/20 bg-danger-soft" : falta(c) ? "border-[#ecd9a6] bg-[#fdf5e2]" : "border-line bg-surface"}`}>
                      <span className="break-words text-sm font-semibold leading-snug">{nombreBonito(c.nombre)}</span>
                      <span className="text-xs tabular-nums text-muted">{drenaje(c)}</span>
                      {falta(c) && <span className="text-xs font-semibold text-[#7a5d05]">Falta marcar</span>}
                      {c.estado !== "confirmada" ? (
                        <div className="mt-auto flex min-h-11 items-center justify-between gap-2 pt-1.5">
                          <span className={`text-[13px] font-semibold ${c.estado === "completada" ? "text-ok" : "text-danger"}`}>{c.estado === "completada" ? "✓ Asistió" : "✕ No vino"}</span>
                          {!futura && deshacer(c)}
                        </div>
                      ) : !futura && (
                        <div className="mt-auto grid grid-cols-2 gap-1.5 pt-2">
                          <button disabled={ocupado === c.id} onClick={() => marcar(c, "completada")}
                            className="min-h-11 rounded-lg bg-onyx text-[13px] font-semibold text-white hover:bg-brand-hover disabled:opacity-50 lg:min-h-9">Asistió</button>
                          <button disabled={ocupado === c.id} onClick={() => marcar(c, "no_asistio")}
                            className="min-h-11 rounded-lg border border-line bg-surface text-[13px] font-semibold hover:border-danger hover:text-danger disabled:opacity-50 lg:min-h-9">No vino</button>
                        </div>
                      )}
                    </div>
                  ))}
                  {Array.from({ length: Math.max(0, cupo - delaHora.length) }).map((_, i) => (
                    <div key={`l${i}`} className="grid min-h-11 place-items-center rounded-lg border border-dashed border-line text-xs text-muted sm:min-h-16">Libre</div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        <div className="grid gap-4 xl:sticky xl:top-6">
          {lista("completada", "asistieron", "Asistieron", "bg-ok-soft text-ok", "Aquí aparecen las pacientes que marques como Asistió.")}
          {lista("no_asistio", "no-vinieron", "No vinieron", "bg-danger-soft text-danger", "Nadie ha faltado este día.")}
        </div>
      </div>
    </div>
  );
}
