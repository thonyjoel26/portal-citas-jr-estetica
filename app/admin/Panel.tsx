"use client";
import { useCallback, useEffect, useState, Fragment } from "react";
import SlotPicker, { type Slot } from "@/components/SlotPicker";
import Logo from "@/components/Logo";
import { PorAprobarCard, PorTerminarCard, type AvisosAdmin } from "./Avisos";
import { api, cedulaValida, imagenABase64, nombreBonito, waLink } from "@/lib/client";
import { horasDelDia, TODAS_HORAS, DIAS_CERRADOS, DIAS_SEGUIDOS_HASTA, HORARIO_SABADO, esSabado, ESPACIO_MAX_DESPUES, HORAS, PROCEDIMIENTOS, SESIONES_DOSSIER, sumarDiasHabiles, cupo as cupoBase, fechaLarga, hoyStr, rangoHora, sumarDias } from "@/lib/config";
import CampoTelefono from "@/components/CampoTelefono";
import { drenaje } from "@/lib/drenaje";
import { docTexto, documentoExtranjero, tieneDocumento } from "@/lib/documento";
import { telefonoValido } from "@/lib/telefono";
import { olvidarConfig } from "@/lib/useConfig";
import {
  ESTADO_TEXTO, ocupa,
  type Cita, type ClienteResumen, type ConfigAdmin, type Disponibilidad, type Excepcion, type Novedad, type Pago, type Tratamiento,
} from "@/lib/types";

const A = "/api/admin" as const;
let CENTRO = "JR Estética";
function fijarCentro(n: string) { CENTRO = n; }
function mensajeRecordatorio(r: Cita) {
  const primer = nombreBonito(r.nombre).split(" ")[0];
  return `Hola ${primer} 👋, te recordamos tu cita de drenaje en ${CENTRO} el ${fechaLarga(r.fecha).toLowerCase()}, de ${rangoHora(r.hora)}.\n\n` +
    `Tu código QR para el ascensor está en ${location.origin}/mi-cita (ingresa tu cédula o documento y los últimos 4 dígitos de tu celular). Ahí también puedes cambiar la hora si lo necesitas.\n\n¡Te esperamos!`;
}
type Tab = "agenda" | "clientes" | "garantia" | "recordatorios" | "novedades" | "horarios" | "ajustes";

const PAGO_TXT: Record<Pago, string> = { pendiente: "Pago pendiente", abono: "Abono", pagado: "Pagado" };
const PAGO_CLS: Record<Pago, string> = {
  pendiente: "border border-line bg-surface text-danger",
  abono: "border border-line bg-surface text-ink",
  pagado: "border border-line bg-surface text-muted",
};
const ESTADO_CLS: Record<string, string> = {
  confirmada: "bg-surface-high text-muted",
  completada: "bg-surface-high text-ink",
  no_asistio: "bg-surface-high text-danger",
  cancelada_cliente: "bg-surface-high text-muted",
  cancelada_admin: "bg-surface-high text-muted",
};

export default function Panel({ modoPrueba }: { modoPrueba: boolean }) {
  const [tab, setTab] = useState<Tab>("agenda");
  const [nuevas, setNuevas] = useState(0);
  const [porRecordar, setPorRecordar] = useState(0);
  const [recientes, setRecientes] = useState<Novedad[] | null>(null);
  const [avisos, setAvisos] = useState<AvisosAdmin>({ porAprobar: [], porTerminar: [] });
  const [ficha, setFicha] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");

  useEffect(() => {
    api<ConfigAdmin>(A, "getConfigAdmin").then((c) => { setNombre(c.nombre_centro); if (c.nombre_centro) CENTRO = c.nombre_centro; }).catch(() => {});
  }, [tab]);

  const cargarAvisos = useCallback(() => api<AvisosAdmin>(A, "adminAvisos").then(setAvisos).catch(() => {}), []);

  useEffect(() => {
    const revisar = () => {
      cargarAvisos();
      api<Cita[]>(A, "adminList", { fecha: sumarDias(hoyStr(), 1) })
        .then((r) => setPorRecordar(r.filter((x) => x.estado === "confirmada" && !x.por_aprobar && !x.recordatorio_enviado).length)).catch(() => {});
      api<Novedad[]>(A, "adminRecent", { limit: 50 }).then((r) => {
        setRecientes(r.filter((x) => x.actor !== "admin").slice(0, 4));
        const visto = Number(localStorage.getItem("novedades_visto_id") || 0);
        setNuevas(r.filter((x) => x.id > visto && x.actor === "cliente").length);
      }).catch((e) => { if (/sesión/.test(e.message)) location.reload(); });
    };
    revisar();
    const t = setInterval(revisar, 30000);
    return () => clearInterval(t);
  }, [tab, cargarAvisos]);

  const esperan = new Set(avisos.porAprobar.map((c) => c.cedula)).size;
  const tabs: [Tab, string, string][] = [
    ["agenda", "Agenda", "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"],
    ["clientes", "Clientes", "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8"],
    ["garantia", "Garantía", "M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3ZM9 12l2 2 4-4"],
    ["recordatorios", "Recordatorios", "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a2 2 0 0 0 3.4 0"],
    ["novedades", "Novedades", "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"],
    ["horarios", "Horarios", "M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 9h16M10 13l4 4M14 13l-4 4"],
    ["ajustes", "Ajustes", "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4"],
  ];
  const salir = async () => { await api(A, "logout"); location.reload(); };
  const icono = (d: string) => (
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
  );
  const insignia = (k: Tab) => {
    const n = k === "novedades" ? nuevas : k === "recordatorios" ? porRecordar : k === "agenda" ? esperan : 0;
    return n > 0 && <span className="ml-auto inline-grid h-5 min-w-5 place-items-center rounded-full bg-[#d4af37] px-1.5 text-[11px] font-bold tabular-nums text-onyx">{n}</span>;
  };
  const marca = (
    <div className="flex min-w-0 items-center gap-2">
      <Logo />
      <div className="min-w-0">
        <p className="truncate text-base font-semibold leading-tight">{nombre || " "}</p>
        <p className="text-xs font-semibold text-muted lg:text-[#d4af37]">Administración</p>
      </div>
    </div>
  );

  return (
    <div className="inst lg:flex lg:min-h-dvh">
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-56 lg:shrink-0 lg:flex-col lg:justify-between lg:overflow-y-auto lg:bg-onyx lg:p-4 lg:text-white">
        <div>
          <div className="mb-6 px-2">{marca}</div>
          <nav aria-label="Secciones" className="flex flex-col gap-1">
            {tabs.map(([k, t, d]) => (
              <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined}
                className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-[120ms] ${
                  tab === k ? "bg-white/10 font-semibold text-white shadow-[inset_3px_0_0_#d4af37]" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
                {icono(d)}{t}{insignia(k)}
              </button>
            ))}
          </nav>
        </div>
        <button className="mt-4 min-h-11 w-full shrink-0 rounded-lg border border-white/20 text-sm font-semibold text-white transition-colors hover:bg-white/10" onClick={salir}>Salir</button>
      </aside>

      <div className={`mx-auto w-full min-w-0 px-4 pb-28 lg:px-7 ${tab === "clientes" ? "max-w-7xl" : tab === "agenda" ? "max-w-6xl lg:pt-6" : "max-w-4xl"}`}>
        <header className="flex items-center justify-between gap-2 pt-5 pb-3 lg:hidden">
          {marca}
          <button className="text-sm font-semibold text-muted hover:text-ink" onClick={salir}>Salir</button>
        </header>
        {modoPrueba && (
          <p className={`mb-3 rounded-lg border border-line bg-surface px-4 py-2 text-xs text-muted ${tab === "agenda" ? "" : "lg:mt-6"}`}>
            Modo prueba: los datos se guardan solo en esta computadora. Conecta Supabase para usarlo de verdad (ver GUIA.md).
          </p>
        )}
        <nav className="scroll-x sticky top-0 z-10 -mx-4 flex gap-1.5 overflow-x-auto bg-bg/95 px-4 py-2 backdrop-blur lg:hidden">
          {tabs.map(([k, t]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-4 text-sm font-medium transition-colors duration-[120ms] ${tab === k ? "bg-brand text-white" : "border border-line bg-surface text-ink"}`}>
              {t}{insignia(k)}
            </button>
          ))}
        </nav>
        <h1 className={tab === "agenda" ? "sr-only" : "mt-8 mb-4 hidden text-2xl font-semibold tracking-tight lg:block"}>{tabs.find((x) => x[0] === tab)?.[1]}</h1>
        <div className="mt-3 lg:mt-0">
        {tab === "agenda" && <Agenda abrirFicha={setFicha} porRecordar={porRecordar} recientes={recientes} irA={setTab} avisos={avisos} onAvisos={cargarAvisos} />}
        {tab === "clientes" && <Clientes abrirFicha={setFicha} />}
        {tab === "garantia" && <Garantia abrirFicha={setFicha} />}
        {tab === "recordatorios" && <Recordatorios />}
        {tab === "novedades" && <Novedades onVisto={() => setNuevas(0)} abrirFicha={setFicha} />}
        {tab === "horarios" && <Horarios />}
        {tab === "ajustes" && <Ajustes />}
        </div>
      </div>
      {ficha && <Ficha cedula={ficha} onClose={() => setFicha(null)} />}
    </div>
  );
}

const horaAhora = () => Number(new Date().toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Guayaquil" }));
const horaDe = (iso: string) => new Intl.DateTimeFormat("es-EC", { timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const diaDe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Guayaquil" }).format(new Date(iso));
const HECHO: Record<string, string> = {
  creada: "reservó", por_aprobar: "pide una cita y espera tu aprobación", por_comprar: "completó su paquete y quiere reservar: confirma si compró otro", movida: "cambió su hora", cancelada: "canceló su cita", asistio: "asistió",
  no_asistio: "no vino", asistencia_borrada: "vuelve a estar por llegar",
};

function Agenda({ abrirFicha, porRecordar, recientes, irA, avisos, onAvisos }: {
  abrirFicha: (cedula: string) => void; porRecordar: number; recientes: Novedad[] | null; irA: (t: Tab) => void; avisos: AvisosAdmin; onAvisos: () => void;
}) {
  const [fecha, setFechaRaw] = useState(hoyStr());
  const [citas, setCitas] = useState<Cita[] | null>(null);
  const [disp, setDisp] = useState<Disponibilidad | null>(null);
  const [qrHoras, setQrHoras] = useState<number[]>([]);
  const [qrT, setQrT] = useState(0);
  const [subir, setSubir] = useState<number | null>(null);
  const [subirTodas, setSubirTodas] = useState(false);
  const [verQr, setVerQr] = useState<number | null>(null);
  const [mover, setMover] = useState<Cita | null>(null);
  const [nueva, setNueva] = useState<number | null>(null);
  const [horario, setHorario] = useState<number | null>(null);
  const [extra, setExtra] = useState(false);
  const [ver, setVer] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState<{ txt: string; deshacer?: () => void } | null>(null);
  const setFecha = (f: string) => { setCitas(null); setDisp(null); setHorario(null); setExtra(false); setFechaRaw(f); };
  useEffect(() => { if (!aviso) return; const t = setTimeout(() => setAviso(null), 6000); return () => clearTimeout(t); }, [aviso]);

  const cargar = useCallback(async () => {
    try {
      const [r, q, d] = await Promise.all([
        api<Cita[]>(A, "adminList", { fecha }),
        api<number[]>(A, "qrStatus", { fecha }),
        api<Disponibilidad>(A, "availability", { fecha }),
      ]);
      setCitas(r); setQrHoras(q); setDisp(d); setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [fecha]);
  useEffect(() => {
    let vivo = true;
    const traer = () => Promise.all([
      api<Cita[]>(A, "adminList", { fecha }), api<number[]>(A, "qrStatus", { fecha }), api<Disponibilidad>(A, "availability", { fecha }),
    ]).then(([r, q, d]) => { if (vivo) { setCitas(r); setQrHoras(q); setDisp(d); setError(""); } })
      .catch((e) => vivo && setError(e.message));
    traer();
    const t = setInterval(traer, 30000);
    return () => { vivo = false; clearInterval(t); };
  }, [fecha]);

  async function accion(action: string, payload: Record<string, unknown>, confirmar?: string) {
    if (confirmar && !confirm(confirmar)) return;
    try {
      await api(A, action, payload); cargar(); onAvisos();
      if (action === "marcarAsistencia" && payload.estado !== "confirmada") setVer(null);
      const c = citas?.find((x) => x.id === payload.id);
      const nom = c ? nombreBonito(c.nombre) : "La cita";
      if (action === "marcarAsistencia" && payload.estado !== "confirmada") {
        setAviso({ txt: `${nom} marcada como ${payload.estado === "completada" ? "Asistió" : "No asistió"}`,
          deshacer: async () => { await api(A, "marcarAsistencia", { id: payload.id, estado: "confirmada" }); cargar(); setAviso(null); } });
      } else if (action === "adminCancel") setAviso({ txt: `Cita de ${nom} cancelada` });
      else if (action === "setPagoCita") setAviso({ txt: `Pago actualizado: ${PAGO_TXT[payload.pago as Pago]}` });
    } catch (e) { alert((e as Error).message); }
  }

  const activas = citas?.filter((r) => ocupa(r.estado)) ?? [];
  async function cambiarCupo(h: number, n: number) {
    const ya = activas.filter((c) => c.hora === h).length;
    if (n === 0 && ya && !confirm(`A las ${hh(h)} ya hay ${plural(ya, "cita", "citas")}. No se cancelan: solo se cierra la hora para nuevas citas. ¿Cerrarla?`)) return;
    try {
      await api(A, "horaCupo", { fecha, hora: h, cupo: n });
      setHorario(null); setExtra(false); await cargar();
      setAviso({ txt: n === 0 ? `${hh(h)} cerrada` : `${hh(h)} abierta para ${plural(n, "persona", "personas")}` });
    } catch (e) { alert((e as Error).message); }
  }
  const horasAgenda = [...new Set([...horasDelDia(fecha), ...(disp?.horas.map((x) => x.hora) ?? []), ...(citas?.map((c) => c.hora) ?? [])])].sort((a, b) => a - b);
  const porAbrir = esSabado(fecha) && fecha >= hoyStr() ? TODAS_HORAS.filter((h) => !horasAgenda.includes(h)) : [];
  const hoy = fecha === hoyStr();
  const ahora = horaAhora();
  const cuenta = (e: string) => (citas ? activas.filter((c) => c.estado === e).length : "–");
  const falta = (c: Cita) => c.estado === "confirmada" && !c.por_aprobar && (fecha < hoyStr() || (hoy && c.hora < ahora));

  const sinMarcar = activas.filter(falta);
  const sinQr = fecha < hoyStr() ? [] : [...new Set(activas.map((c) => c.hora))].filter((h) => !qrHoras.includes(h) && (!hoy || h >= ahora)).sort((a, b) => a - b);
  const sinPaquete = activas.filter((c) => !c.trat_total && !c.por_comprar);
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;
  const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const pendientes: { t: string; d: string; b: string; f: () => void }[] = [];
  if (sinMarcar.length) pendientes.push({ t: `Falta marcar a ${plural(sinMarcar.length, "paciente", "pacientes")}`, d: `${nombreBonito(sinMarcar[0].nombre)}, ${hh(sinMarcar[0].hora)}`, b: "Marcar", f: () => setVer(sinMarcar[0].id) });
  if (sinQr.length) pendientes.push({ t: plural(sinQr.length, "hora sin QR", "horas sin QR"), d: sinQr.length > 4 ? `De ${hh(sinQr[0])} a ${hh(sinQr[sinQr.length - 1])}` : sinQr.map(hh).join(", "), b: "Subir QR", f: () => setSubirTodas(true) });
  if (hoy && porRecordar) pendientes.push({ t: `${plural(porRecordar, "recordatorio", "recordatorios")} para mañana`, d: "Se envían por WhatsApp", b: "Enviar", f: () => irA("recordatorios") });
  if (sinPaquete.length) pendientes.push({ t: `${plural(sinPaquete.length, "clienta", "clientas")} sin paquete`, d: nombreBonito(sinPaquete[0].nombre), b: "Revisar", f: () => abrirFicha(sinPaquete[0].cedula) });

  const verCita = ver ? citas?.find((c) => c.id === ver) ?? null : null;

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
        {esSabado(fecha) ? <span className="shrink-0 whitespace-nowrap rounded border border-line px-2 py-0.5 text-xs font-semibold text-ink">Sábado, solo admin</span>
          : disp?.cerrado && <span className="rounded bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">Día cerrado</span>}
        <div className="flex w-full flex-wrap items-center gap-x-5 gap-y-3 xl:ml-auto xl:w-auto">
          <p className="flex gap-4 text-[13px] text-muted">
            <span><b className="mr-1 text-base tabular-nums text-ink">{cuenta("confirmada")}</b>por llegar</span>
            <span><b className="mr-1 text-base tabular-nums text-ink">{cuenta("completada")}</b>asistieron</span>
            <span><b className="mr-1 text-base tabular-nums text-ink">{cuenta("no_asistio")}</b>no vinieron</span>
          </p>
          <button className="btn-primary shrink-0 px-4 py-2 text-sm max-sm:w-full" onClick={() => setSubirTodas(true)}>Subir QR del día</button>
        </div>
      </div>
      {error && <p className="mt-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="card overflow-hidden">
          {horasAgenda.map((h) => {
            const delaHora = citas?.filter((r) => r.hora === h) ?? [];
            const enHora = delaHora.filter((r) => ocupa(r.estado));
            const canceladas = delaHora.filter((r) => !ocupa(r.estado));
            const cupo = disp?.horas.find((x) => x.hora === h)?.cupo ?? (esSabado(fecha) ? HORARIO_SABADO[h] ?? 0 : cupoBase(h));
            const libres = citas ? Math.max(0, cupo - enHora.length) : 0;
            const tieneQr = qrHoras.includes(h);
            const esAhora = hoy && ahora === h;
            const paso = fecha < hoyStr() || (hoy && h < ahora);
            const editable = Boolean(disp) && !paso && new Date(fecha + "T12:00:00Z").getUTCDay() !== 0;
            return (
              <section key={h} className={`grid grid-cols-[88px_minmax(0,1fr)] border-b border-line last:border-0 sm:grid-cols-[96px_minmax(0,1fr)] ${esAhora ? "bg-[#fbf7ea]" : ""}`}>
                <div className={`border-r border-line py-2.5 pl-3 pr-1 ${esAhora ? "shadow-[inset_4px_0_0_#d4af37]" : ""}`}>
                  <p className="text-[15px] font-semibold tabular-nums">{hh(h)}</p>
                  {esAhora && <p className="text-xs font-bold text-[#7a5d05]">Ahora</p>}
                  <p className="text-xs font-medium tabular-nums text-muted">{cupo === 0 ? (enHora.length ? `${enHora.length}, cerrado` : "Cerrado") : `${citas ? enHora.length : "–"} de ${cupo}`}</p>
                  {(tieneQr || !paso) && (
                    <button onClick={() => (tieneQr ? (setQrT(Date.now()), setVerQr(h)) : setSubir(h))} aria-label={tieneQr ? `Ver QR de las ${hh(h)}` : `Subir QR de las ${hh(h)}`}
                      className={`-ml-1 rounded px-1 py-1 text-xs font-semibold hover:underline ${tieneQr ? "text-ok" : enHora.length ? "text-[#7a5d05]" : "text-muted"}`}>
                      {tieneQr ? "✓ QR" : "Sin QR"}
                    </button>
                  )}
                  {citas && libres === 0 && cupo > 0 && <button onClick={() => setNueva(h)} className="-ml-1 block rounded px-1 py-1 text-left text-[11px] font-medium text-muted hover:text-ink hover:underline">+ Sobrecupo</button>}
                  {editable && cupo > 0 && <button onClick={() => setHorario(horario === h ? null : h)} aria-expanded={horario === h} aria-label={`Cerrar o cambiar las ${hh(h)}`} className="-ml-1 block rounded px-1 py-1 text-left text-xs font-semibold text-muted underline underline-offset-2 hover:text-ink">Cerrar</button>}
                </div>
                <div className="grid content-start gap-2 p-2 sm:grid-cols-3">
                  {editable && (cupo === 0 || horario === h) && <ElegirCupo actual={cupo} hora={hh(h)} onElegir={(n) => cambiarCupo(h, n)} />}
                  {enHora.map((r) => <BloqueCita key={r.id} r={r} falta={falta(r)} onClick={() => setVer(r.id)} />)}
                  {Array.from({ length: libres }).map((_, i) => (
                    <button key={`l${i}`} onClick={() => setNueva(h)}
                      className="grid min-h-11 place-items-center rounded-lg border border-dashed border-line text-xs font-semibold text-muted transition-colors hover:border-ink hover:text-ink sm:min-h-16">
                      + Agendar
                    </button>
                  ))}
                  {!citas && <div className="min-h-16 animate-pulse rounded-lg bg-surface-high sm:col-span-3" />}
                  {canceladas.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 sm:col-span-3">
                      {canceladas.map((r) => (
                        <button key={r.id} onClick={() => setVer(r.id)} aria-label={`Cita cancelada de ${nombreBonito(r.nombre)}`} className="py-1 text-xs text-muted line-through hover:text-ink">{nombreBonito(r.nombre)}</button>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
          {citas && porAbrir.length > 0 && (
            <div className="border-t border-line p-3">
              {!extra ? <button onClick={() => setExtra(true)} className="min-h-11 w-full rounded-lg border border-dashed border-line text-sm font-semibold hover:border-ink">+ Abrir otra hora este sábado</button>
                : <div className="space-y-2">
                    <p className="text-sm font-semibold">¿Qué hora quieres abrir?</p>
                    {porAbrir.map((h) => (
                      <div key={h} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="w-12 text-[15px] font-semibold tabular-nums">{hh(h)}</span>
                        <ElegirCupo actual={0} hora={hh(h)} onElegir={(n) => cambiarCupo(h, n)} />
                      </div>
                    ))}
                  </div>}
            </div>
          )}
        </div>

        <div className="contents xl:sticky xl:top-6 xl:grid xl:gap-4">
          <div className="order-first empty:hidden xl:order-none">
            <PorAprobarCard lista={avisos.porAprobar} centro={CENTRO} abrirFicha={abrirFicha} onCambio={() => { cargar(); onAvisos(); }} />
          </div>
          <section className="order-first overflow-hidden rounded-[10px] border border-line bg-surface xl:order-none">
            <h2 className="flex justify-between bg-onyx px-4 py-2.5 text-sm font-semibold text-white">
              {hoy ? "Pendiente de hoy" : "Pendiente de este día"}<span className="tabular-nums text-[#d4af37]">{citas ? pendientes.length : "–"}</span>
            </h2>
            {citas && pendientes.length === 0 && <p className="px-4 py-3 text-[13px] text-muted">Todo al día, no falta nada.</p>}
            <ul className="divide-y divide-line">
              {citas && pendientes.map((p) => (
                <li key={p.b} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug">{p.t}</p>
                    <p className="truncate text-xs tabular-nums text-muted">{p.d}</p>
                  </div>
                  <button onClick={p.f} className="min-h-11 shrink-0 rounded-lg border border-line px-3 text-xs font-semibold hover:border-ink lg:min-h-9">{p.b}</button>
                </li>
              ))}
            </ul>
          </section>
          <PorTerminarCard lista={avisos.porTerminar} centro={CENTRO} abrirFicha={abrirFicha} onCambio={onAvisos} />
          <section className="overflow-hidden rounded-[10px] border border-line bg-surface">
            <h2 className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold">Últimas novedades
              <button onClick={() => irA("novedades")} className="-my-2 py-2 text-xs font-medium text-muted underline underline-offset-4 hover:text-ink">Ver todas</button>
            </h2>
            {recientes?.length === 0 && <p className="border-t border-line px-4 py-3 text-[13px] text-muted">Aquí verás lo que hagan las clientas y enfermería.</p>}
            <ul>
              {recientes?.map((n) => (
                <li key={n.id} className="grid grid-cols-[46px_minmax(0,1fr)] gap-2 border-t border-line px-4 py-2.5 text-[13px] leading-snug">
                  <span className="font-semibold tabular-nums text-muted">{diaDe(n.creado) === hoyStr() ? horaDe(n.creado) : fechaDM(diaDe(n.creado))}</span>
                  <span className="break-words"><b className="font-semibold">{nombreBonito(n.nombre ?? n.cedula ?? "")}</b> {HECHO[n.accion] ?? (ACCION_TXT[n.accion]?.t ?? n.accion).toLowerCase()}{n.actor === "enfermeria" ? ", marcado por enfermería" : ""}
                    {n.actor === "cliente" && n.detalle && <span className="block text-xs text-muted">{textoNovedad(n)}</span>}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {verCita && (
        <Modal titulo={`${nombreBonito(verCita.nombre)} · ${rangoHora(verCita.hora)}`} onClose={() => setVer(null)}>
          <ul className="-mx-4 -mt-2"><FilaCita r={verCita} abrirFicha={(c) => { setVer(null); abrirFicha(c); }} onMover={() => { setVer(null); setMover(verCita); }} accion={accion} /></ul>
        </Modal>
      )}

      {subir !== null && <SubirQr fecha={fecha} hora={subir} yaTienen={qrHoras} onClose={() => setSubir(null)} onDone={() => { setSubir(null); cargar(); }} />}
      {subirTodas && <SubirQr fecha={fecha} hora={horasDelDia(fecha)[0]} todas yaTienen={qrHoras} onClose={() => setSubirTodas(false)} onDone={() => { setSubirTodas(false); cargar(); }} />}
      {verQr !== null && (
        <Modal titulo={`QR · ${rangoHora(verQr)}`} onClose={() => setVerQr(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/admin/qr?fecha=${fecha}&hora=${verQr}&t=${qrT}`} alt="QR" className="mx-auto w-64 rounded-lg border border-line" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => { const h = verQr; setVerQr(null); setSubir(h); }}>Reemplazar</button>
            <button className="btn-danger" onClick={async () => {
              if (!confirm("¿Quitar este QR?")) return;
              await api(A, "deleteQr", { fecha, hora: verQr }); setVerQr(null); cargar();
            }}>Quitar</button>
          </div>
        </Modal>
      )}
      {aviso && (
        <div role="status" className="toast-in fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg bg-ink px-4 py-3 text-sm text-white shadow-lg">
          <span>{aviso.txt}</span>
          <span className="flex shrink-0 items-center gap-3">
            {aviso.deshacer && <button className="font-semibold underline underline-offset-4" onClick={aviso.deshacer}>Deshacer</button>}
            <button aria-label="Cerrar aviso" className="text-white/60 hover:text-white" onClick={() => setAviso(null)}>✕</button>
          </span>
        </div>
      )}
      {mover && <Mover reserva={mover} onClose={() => setMover(null)} onDone={() => { setMover(null); cargar(); }} />}
      {nueva !== null && <NuevaCita fecha={fecha} hora={nueva} disp={disp} onClose={() => setNueva(null)} onDone={() => { setNueva(null); cargar(); onAvisos(); }} />}
    </div>
  );
}

function FilaCita({ r, abrirFicha, onMover, accion }: {
  r: Cita; abrirFicha: (c: string) => void; onMover: () => void;
  accion: (a: string, p: Record<string, unknown>, confirmar?: string) => void;
}) {
  const cancelada = !ocupa(r.estado);
  return (
    <li className={`px-4 py-3 ${cancelada ? "opacity-45" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <button className={`text-left font-medium underline decoration-line underline-offset-4 hover:decoration-brand ${cancelada ? "line-through" : ""}`} onClick={() => abrirFicha(r.cedula)}>{nombreBonito(r.nombre)}</button>
          <p className="text-xs text-muted">
            {tieneDocumento(r.cedula) ? docTexto(r.cedula) : <span className="font-semibold text-danger">Falta cédula</span>}
            {r.telefono ? ` · ${r.telefono}` : ""}{r.cirugia ? ` · ${r.cirugia}` : ""}
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {r.estado !== "confirmada" && <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${ESTADO_CLS[r.estado]}`}>{ESTADO_TEXTO[r.estado]}</span>}
            {r.por_aprobar && !cancelada && <span className="rounded-full bg-[#fdf5e2] px-2 py-0.5 text-[11px] font-semibold text-[#7a5d05]">{r.por_comprar ? "Debe comprar otro paquete" : "Espera aprobación por faltas"}</span>}
            {r.notas && <span className="rounded border border-line px-2 py-0.5 text-[11px] font-medium text-muted">{r.notas}</span>}
            {drenaje(r) && <span className="rounded border border-line px-2 py-0.5 text-[11px] font-semibold text-ink">{drenaje(r)}</span>}
            {r.sobrecupo && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-medium text-white">Sobrecupo</span>}
            {r.creada_por === "admin" && <span className="rounded border border-line px-2 py-0.5 text-[11px] text-muted">Agendada por admin</span>}
            {!cancelada && (
              <select value={r.pago} onChange={(e) => accion("setPagoCita", { id: r.id, pago: e.target.value })}
                className={`rounded px-1.5 py-0.5 text-[11px] font-medium outline-none ${PAGO_CLS[r.pago]}`} aria-label="Estado de pago">
                {(Object.keys(PAGO_TXT) as Pago[]).map((p) => <option key={p} value={p}>{PAGO_TXT[p]}</option>)}
              </select>
            )}
          </div>
        </div>
        {r.estado === "confirmada" && r.por_aprobar && (
          <div className="flex flex-wrap gap-1.5">
            <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => accion("aprobarCitas", { id: r.id, ids: [r.id] })}>{r.por_comprar ? "Sí compró, aprobar" : "Aprobar"}</button>
            <button className="btn-danger px-3 py-1.5 text-sm" onClick={() => accion("rechazarCitas", { id: r.id, ids: [r.id] }, `¿Rechazar la reserva de ${nombreBonito(r.nombre)}? La hora queda libre para otra persona.`)}>Rechazar</button>
          </div>
        )}
        {r.estado === "confirmada" && !r.por_aprobar && (
          <div className="flex flex-wrap gap-1.5">
            <button className="btn-primary px-3 py-1.5 text-sm" onClick={() => accion("marcarAsistencia", { id: r.id, estado: "completada" })}>Asistió</button>
            <button className="btn-ghost px-3 py-1.5 text-sm" onClick={() => accion("marcarAsistencia", { id: r.id, estado: "no_asistio" }, `¿Marcar que ${r.nombre} no asistió?`)}>No asistió</button>
          </div>
        )}
        {(r.estado === "completada" || r.estado === "no_asistio") && (
          <button className="text-xs text-muted underline" onClick={() => accion("marcarAsistencia", { id: r.id, estado: "confirmada" })}>Deshacer</button>
        )}
      </div>
      {r.estado === "confirmada" && !r.por_aprobar && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <a className="btn-wa px-3 py-1.5 text-xs" target="_blank" rel="noreferrer" href={waLink(r.telefono, mensajeRecordatorio(r))}>WhatsApp · recordar</a>
          <button className="btn-ghost px-3 py-1.5 text-xs" onClick={onMover}>Mover</button>
          <button className="btn-danger px-3 py-1.5 text-xs" onClick={() => accion("adminCancel", { id: r.id }, `¿Cancelar la cita de ${r.nombre} (${rangoHora(r.hora)})? Queda guardada como cancelada.`)}>Cancelar</button>
        </div>
      )}
    </li>
  );
}

function NuevaCita({ fecha, hora, disp, onClose, onDone }: {
  fecha: string; hora: number; disp: Disponibilidad | null; onClose: () => void; onDone: () => void;
}) {
  const [f, setF] = useState({ fecha, hora, cedula: "", nombre: "", telefono: "", cirugia: "", notas: "", tratamiento_id: "" });
  const [tratamientos, setTratamientos] = useState<Tratamiento[]>([]);
  const [existe, setExiste] = useState(false);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [espera, setEspera] = useState<Cita | null>(null);
  const h = disp?.fecha === f.fecha ? disp.horas.find((x) => x.hora === f.hora) : undefined;
  const lleno = h ? h.ocupados >= h.cupo : false;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function buscar() {
    if (f.cedula.trim().length < 5) return;
    const c = await api<{ nombre: string; telefono: string; tratamientos: Tratamiento[] } | null>(A, "buscarCliente", { cedula: f.cedula });
    setExiste(Boolean(c));
    if (c) {
      setF((x) => ({ ...x, nombre: c.nombre, telefono: c.telefono, cirugia: c.tratamientos[0]?.tipo_cirugia ?? x.cirugia, tratamiento_id: c.tratamientos[0]?.id ?? "" }));
      setTratamientos(c.tratamientos);
    } else setTratamientos([]);
  }

  if (espera) return (
    <Modal titulo="¿Compró otro paquete?" onClose={onDone}>
      <p className="text-sm"><b>{nombreBonito(espera.nombre)}</b> ya completó su paquete{espera.compra_paquete ? ` de ${espera.compra_paquete} drenajes` : ""}. Esta cita sería el drenaje {espera.compra_numero}.</p>
      <p className="mt-2 text-sm text-muted">La hora quedó apartada. Si compró, se crea su paquete nuevo con pago pendiente y la cita queda aprobada.</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button className="btn-ghost" onClick={onDone}>Decidir después</button>
        <button className="btn-primary" disabled={ocupado} onClick={async () => {
          setOcupado(true); setError("");
          try { await api(A, "aprobarCitas", { ids: [espera.id] }); onDone(); }
          catch (e) { setError((e as Error).message); setOcupado(false); }
        }}>Sí compró</button>
      </div>
    </Modal>
  );

  return (
    <Modal titulo="Agendar cita (admin)" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Para clientes que llaman o escriben. Puedes agendar aunque la hora esté llena.</p>
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="nf">Fecha</label><input id="nf" type="date" className="field" value={f.fecha} onChange={set("fecha")} /></div>
          <div><label className="label" htmlFor="nh">Hora</label>
            <select id="nh" className="field" value={f.hora} onChange={(e) => setF({ ...f, hora: Number(e.target.value) })}>
              {(esSabado(f.fecha) ? TODAS_HORAS : HORAS).map((x) => <option key={x} value={x}>{rangoHora(x)}</option>)}
            </select>
          </div>
        </div>
        <div><label className="label" htmlFor="nc">Cédula, pasaporte o documento</label><input id="nc" className="field" autoCapitalize="characters" value={f.cedula} onChange={set("cedula")} onBlur={buscar} /></div>
        {existe && <p className="-mt-1 text-xs text-brand">✓ Cliente encontrado, datos completados</p>}
        <div><label className="label" htmlFor="nn">Nombre y apellido</label><input id="nn" className="field" value={f.nombre} onChange={set("nombre")} /></div>
        <div className="grid gap-3">
          <div><label className="label" htmlFor="nt">Celular</label><CampoTelefono id="nt" value={f.telefono} onChange={(telefono) => setF({ ...f, telefono })} /></div>
          <div><label className="label" htmlFor="nci">Cirugía</label><input id="nci" className="field" value={f.cirugia} onChange={set("cirugia")} /></div>
        </div>
        {tratamientos.length > 0 && (
          <div><label className="label" htmlFor="ntr">Tratamiento</label>
            <select id="ntr" className="field" value={f.tratamiento_id} onChange={set("tratamiento_id")}>
              {tratamientos.map((t) => <option key={t.id} value={t.id}>{t.tipo_cirugia || "Paquete"} · {t.usadas}/{t.sesiones_contratadas}</option>)}
              <option value="">Sin tratamiento</option>
            </select>
          </div>
        )}
        <div><label className="label" htmlFor="nno">Nota</label><input id="nno" className="field" value={f.notas} onChange={set("notas")} placeholder="Ej. Primera sesión, llamó por teléfono" /></div>
      </div>
      {f.fecha === fecha && lleno && <p className="mt-3 rounded-lg border border-line bg-surface-low px-3 py-2 text-sm">Esta hora está llena: se agendará como <b>sobrecupo</b>.</p>}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button className="btn-primary mt-4 w-full" disabled={ocupado} onClick={async () => {
        if (!tieneDocumento(f.cedula.toUpperCase()) && !existe) return setError("Escribe la cédula o el documento");
        if (!existe && !cedulaValida(f.cedula) && !(documentoExtranjero(f.cedula) && confirm(`"${f.cedula}" no es una cédula de Ecuador válida. ¿Es un documento de otro país?`))) return setError("Revisa la cédula o el documento.");
        setOcupado(true); setError("");
        try {
          const r = await api<Cita>(A, "adminCreate", { ...f, forzar: true });
          if (r.por_comprar) { setEspera(r); setOcupado(false); } else onDone();
        }
        catch (e) { setError((e as Error).message); setOcupado(false); }
      }}>{ocupado ? "Guardando…" : "Agendar"}</button>
    </Modal>
  );
}

function SubirQr({ fecha, hora, todas = false, yaTienen, onClose, onDone }: {
  fecha: string; hora: number; todas?: boolean; yaTienen: number[]; onClose: () => void; onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [horas, setHoras] = useState<number[]>(todas ? horasDelDia(fecha).filter((h) => !yaTienen.includes(h)) : [hora]);
  const H = [...new Set([...horasDelDia(fecha), hora])].sort((a, b) => a - b);
  const [repetir, setRepetir] = useState(0);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const toggle = (h: number) => setHoras((hs) => (hs.includes(h) ? hs.filter((x) => x !== h) : [...hs, h]));

  async function guardar() {
    if (!file) return setError("Elige la imagen del QR");
    if (!horas.length) return setError("Marca al menos una hora");
    setSubiendo(true); setError("");
    try {
      const img = await imagenABase64(file);
      const fechas = Array.from({ length: repetir + 1 }, (_, i) => sumarDias(fecha, i));
      await api(A, "setQr", { ...img, fechas, horas });
      onDone();
    } catch (e) {
      setError((e as Error).message); setSubiendo(false);
    }
  }

  return (
    <Modal titulo="Subir QR del ascensor" onClose={onClose}>
      <SelectorImagen preview={preview} onFile={(f) => { setFile(f); setPreview(f ? URL.createObjectURL(f) : ""); }} />
      <p className="label mt-4">¿Para qué horas es este QR? <span className="font-normal text-muted">({fechaLarga(fecha)})</span></p>
      <ChipsHoras horas={horas} toggle={toggle} marcadas={yaTienen} marcaTxt="ya tiene" lista={H} />
      <button type="button" className="mt-2 text-xs text-brand underline" onClick={() => setHoras(horas.length === H.length ? [hora] : [...H])}>
        {horas.length === H.length ? "Solo esta hora" : "Marcar todas"}
      </button>
      <div className="mt-4">
        <label className="label" htmlFor="rep">Usar el mismo QR también los días siguientes</label>
        <select id="rep" className="field" value={repetir} onChange={(e) => setRepetir(Number(e.target.value))}>
          <option value={0}>No, solo este día</option>
          {[1, 2, 3, 4, 5, 6, 13, 29].map((n) => <option key={n} value={n}>Sí, {n} {n === 1 ? "día" : "días"} más</option>)}
        </select>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button className="btn-primary mt-4 w-full" disabled={subiendo} onClick={guardar}>{subiendo ? "Subiendo…" : "Guardar QR"}</button>
    </Modal>
  );
}

function Mover({ reserva, onClose, onDone }: { reserva: Cita; onClose: () => void; onDone: () => void }) {
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  return (
    <Modal titulo={`Mover cita de ${reserva.nombre}`} onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Ahora: {fechaLarga(reserva.fecha)}, {rangoHora(reserva.hora)}</p>
      <SlotPicker endpoint={A} admin value={slot} onChange={setSlot} actual={{ fecha: reserva.fecha, hora: reserva.hora }} />
      <p className="mt-2 text-xs text-muted">Como admin puedes ponerla en una hora llena (queda como sobrecupo).</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <button className="btn-primary mt-4 w-full" disabled={!slot || ocupado} onClick={async () => {
        setOcupado(true);
        try { await api(A, "adminMove", { id: reserva.id, ...slot, forzar: true }); onDone(); }
        catch (e) { setError((e as Error).message); setOcupado(false); }
      }}>{ocupado ? "Guardando…" : "Mover cita"}</button>
    </Modal>
  );
}

function Clientes({ abrirFicha }: { abrirFicha: (cedula: string) => void }) {
  const hoy = hoyStr();
  const [desde, setDesde] = useState(hoy.slice(0, 8) + "01");
  const [hasta, setHasta] = useState(hoy);
  const [q, setQ] = useState("");
  const [lista, setLista] = useState<ClienteResumen[] | null>(null);

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(() => {
      api<ClienteResumen[]>(A, "adminClientes", { q }).then((r) => vivo && setLista(r)).catch(() => vivo && setLista([]));
    }, 250);
    return () => { vivo = false; clearTimeout(t); };
  }, [q]);

  const [filtro, setFiltro] = useState<"todas" | "proceso" | "primero" | "segundo" | "sincedula" | "repetidas" | "terminadas">("todas");
  const repetidas = new Set(posiblesRepetidas(lista ?? []).flat().map((c) => c.cedula));
  const sinCedula = (c: ClienteResumen) => !tieneDocumento(c.cedula);
  const incompleta = (c: ClienteResumen) => sinCedula(c) || !c.telefono?.replace(/\D/g, "");
  const cuenta = {
    todas: lista?.length ?? 0,
    proceso: lista?.filter((c) => c.trat_estado === "activo").length ?? 0,
    primero: lista?.filter((c) => c.paquetes === 1).length ?? 0,
    segundo: lista?.filter((c) => (c.paquetes ?? 0) >= 2).length ?? 0,
    sincedula: lista?.filter(incompleta).length ?? 0,
    repetidas: repetidas.size,
    terminadas: lista?.filter((c) => c.trat_estado === "terminado").length ?? 0,
  };
  const visibles = lista?.filter((c) =>
    filtro === "todas" || (filtro === "proceso" && c.trat_estado === "activo") || (filtro === "primero" && c.paquetes === 1) || (filtro === "segundo" && (c.paquetes ?? 0) >= 2) || (filtro === "sincedula" && incompleta(c)) || (filtro === "repetidas" && repetidas.has(c.cedula)) || (filtro === "terminadas" && c.trat_estado === "terminado"));
  const FILTROS: [typeof filtro, string][] = [["todas", "Todas"], ["proceso", "En proceso"], ["primero", "1.er paquete"], ["segundo", "2.º paquete o más"], ["sincedula", "Datos incompletos"], ["repetidas", "Posibles repetidas"], ["terminadas", "Terminadas"]];

  return (
    <div className="space-y-3">
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input className="field pl-9" placeholder="Buscar por nombre, cédula, teléfono o código PCT" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <details className="group relative">
          <summary className="btn-ghost cursor-pointer list-none px-3 py-2 text-sm">⬇ Exportar a Excel</summary>
          <div className="mt-2 rounded-lg border border-line bg-surface p-3 sm:absolute sm:right-0 sm:z-20 sm:w-80 sm:shadow-lg">
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="ed">Desde</label><input id="ed" type="date" className="field" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
              <div><label className="label" htmlFor="eh">Hasta</label><input id="eh" type="date" className="field" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
            </div>
            <a className="btn-primary mt-3 w-full" href={`/api/admin/exportar?desde=${desde}&hasta=${hasta}`}>Descargar Excel</a>
            <p className="mt-2 text-xs text-muted">Incluye todas las citas del rango (con asistencia y pago) y un resumen de sesiones por cliente.</p>
          </div>
        </details>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTROS.map(([k, t]) => (
          <button key={k} onClick={() => setFiltro(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filtro === k ? "bg-ink text-white" : "border border-line bg-surface text-muted hover:text-ink"}`}>
            {t} <span className="tabular-nums opacity-70">{cuenta[k]}</span>
          </button>
        ))}
      </div>

      {!lista && <p className="text-sm text-muted">Cargando…</p>}
      {visibles?.length === 0 && <p className="card p-4 text-sm text-muted">{q ? "No hay clientes con esa búsqueda." : "No hay clientes en este filtro."}</p>}
      {visibles && visibles.length > 0 && <TablaClientes filas={visibles} abrirFicha={abrirFicha} />}
    </div>
  );
}

function selloCliente(c: ClienteResumen): [string, boolean] {
  if (!c.trat_total) return ["Sin paquete", true];
  if (c.trat_estado === "terminado") return ["Terminado", false];
  if (c.trat_estado === "cancelado") return ["Cancelado", false];
  if (c.faltas > 0) return [`${c.faltas} ${c.faltas === 1 ? "falta" : "faltas"}`, true];
  return ["En proceso", false];
}
const Sello = ({ c }: { c: ClienteResumen }) => {
  const [t, alerta] = selloCliente(c);
  return <span className={`inline-block whitespace-nowrap border border-current px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.06em] ${alerta ? "text-danger" : "text-muted"}`}>{t}</span>;
};
const fechaDM = (f?: string | null) => (f ? f.slice(8, 10) + "/" + f.slice(5, 7) : "—");

type ColCliente = "nombre" | "cedula" | "telefono" | "cirugia" | "estetica" | "avance" | "faltas" | "proxima" | "estado";
function TablaClientes({ filas, abrirFicha }: { filas: ClienteResumen[]; abrirFicha: (c: string) => void }) {
  const [orden, setOrden] = useState<{ col: ColCliente; asc: boolean } | null>(null);
  const valor = (c: ClienteResumen, col: ColCliente): string | number => {
    switch (col) {
      case "nombre": return nombreBonito(c.nombre).toLowerCase();
      case "cedula": return tieneDocumento(c.cedula) ? c.cedula : "~";
      case "telefono": return c.telefono || "~";
      case "cirugia": return (c.trat_cirugia || c.cirugia || "~").toLowerCase();
      case "estetica": return (c.trat_estetica || "~").toLowerCase();
      case "avance": return c.trat_total ? (c.trat_usadas ?? 0) / c.trat_total : -1;
      case "faltas": return c.faltas;
      case "proxima": return c.proxima_fecha || "9999";
      case "estado": return selloCliente(c)[0];
    }
  };
  const lista = orden ? [...filas].sort((x, y) => {
    const a = valor(x, orden.col), b = valor(y, orden.col);
    return (a < b ? -1 : a > b ? 1 : 0) * (orden.asc ? 1 : -1);
  }) : filas;
  const COLS: [ColCliente, string, string][] = [
    ["nombre", "Paciente", ""], ["cedula", "Cédula", ""], ["telefono", "Teléfono", ""], ["cirugia", "Procedimiento", ""],
    ["estetica", "Estética", ""], ["avance", "Avance", ""], ["faltas", "Faltas", "text-right"], ["proxima", "Próxima", ""], ["estado", "Estado", ""],
  ];
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full min-w-[820px] border-collapse text-[13px] tabular-nums">
        <thead>
          <tr className="bg-surface-high text-left">
            {COLS.map(([k, t, cls]) => (
              <th key={k} className={`border-b border-line px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.07em] text-muted ${cls}`}>
                <button className="inline-flex items-center gap-1 uppercase hover:text-ink" onClick={() => setOrden(orden?.col === k ? { col: k, asc: !orden.asc } : { col: k, asc: true })}>
                  {t}<span aria-hidden className="text-[9px]">{orden?.col === k ? (orden.asc ? "▲" : "▼") : ""}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lista.map((c, i) => {
            const tieneCi = tieneDocumento(c.cedula);
            return (
              <tr key={c.cedula} onClick={() => abrirFicha(c.cedula)}
                className={`cursor-pointer border-b border-line/70 last:border-0 hover:bg-surface-high ${i % 2 ? "bg-surface-low/60" : ""}`}>
                <td className="max-w-[200px] truncate px-2 py-1.5 font-medium" title={c.codigo ? `${nombreBonito(c.nombre)} · ${c.codigo}` : undefined}>{nombreBonito(c.nombre)}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{tieneCi ? c.cedula : <span className="font-semibold text-danger">Falta</span>}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{c.telefono || <span className="font-semibold text-danger">Falta</span>}</td>
                <td className="max-w-[150px] truncate px-2 py-1.5" title={c.trat_cirugia || c.cirugia || ""}>{nombreBonito(c.trat_cirugia || c.cirugia || "") || <span className="text-muted">—</span>}</td>
                <td className="max-w-[100px] truncate px-2 py-1.5">{c.trat_estetica ? nombreBonito(c.trat_estetica) : <span className="text-muted">—</span>}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {c.trat_total ? <><span className="mr-2 inline-block h-1 w-12 bg-line align-middle"><i className="block h-full bg-ink" style={{ width: `${Math.min(100, ((c.trat_usadas ?? 0) / c.trat_total) * 100)}%` }} /></span>{c.trat_usadas}/{c.trat_total}{c.trat_orden && (c.paquetes ?? 0) > 1 ? <span className="ml-1.5 text-[11px] font-semibold">· {c.trat_orden}.º paquete</span> : null}</> : <span className="text-muted">—</span>}
                </td>
                <td className={`px-2 py-1.5 text-right ${c.faltas ? "font-semibold text-danger" : ""}`}>{c.faltas}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{fechaDM(c.proxima_fecha)}</td>
                <td className="px-2 py-1.5"><Sello c={c} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type DatosFicha = { cliente: ClienteResumen; citas: Cita[]; tratamientos: Tratamiento[] };

function Ficha({ cedula, onClose }: { cedula: string; onClose: () => void }) {
  const [datos, setDatos] = useState<DatosFicha | null>(null);
  const [form, setForm] = useState({ nombre: "", telefono: "", notas: "", nueva_cedula: "" });
  const [guardado, setGuardado] = useState("");
  const [error, setError] = useState("");
  const [nuevoT, setNuevoT] = useState(false);

  const aplicar = (d: DatosFicha) => { setDatos(d); setForm({ nombre: d.cliente.nombre, telefono: d.cliente.telefono, notas: d.cliente.notas, nueva_cedula: tieneDocumento(d.cliente.cedula) ? d.cliente.cedula : "" }); };
  const cargar = useCallback(() => {
    api<DatosFicha>(A, "adminCliente", { cedula }).then(aplicar).catch((e) => setError(e.message));
  }, [cedula]);
  useEffect(() => {
    let vivo = true;
    api<DatosFicha>(A, "adminCliente", { cedula }).then((d) => vivo && aplicar(d)).catch((e) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [cedula]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  const [pest, setPest] = useState<"resumen" | "paquetes" | "historial" | "pagos">("resumen");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  const c = datos?.cliente;
  const tieneCedula = c ? tieneDocumento(c.cedula) : true;
  const nom = c ? nombreBonito(c.nombre) : "";
  const hoy = hoyStr();
  const proxima = datos?.citas.filter((r) => r.estado === "confirmada" && r.fecha >= hoy).sort((x, y) => (x.fecha + x.hora).localeCompare(y.fecha + y.hora))[0];
  const activo = datos?.tratamientos.find((t) => t.estado === "activo");
  const refT = activo ?? datos?.tratamientos[0];
  const guardar = async () => {
    const nueva = form.nueva_cedula.trim();
    if (nueva && nueva !== cedula && !cedulaValida(nueva) && !confirm(`"${nueva}" no es una cédula de Ecuador válida. ¿Es un documento de otro país?`)) return;
    if (form.telefono && form.telefono !== c?.telefono && !telefonoValido(form.telefono)) return setError("Revisa el celular. Si es de otro país, elige primero la extensión.");
    try {
      const r = await api<{ cedula: string }>(A, "updateCliente", { cedula, ...form });
      if (r.cedula !== cedula) return onClose();
      setError(""); setGuardado("Ficha guardada"); setTimeout(() => setGuardado(""), 2000); cargar();
    } catch (e) { setError((e as Error).message); }
  };
  const PEST: [typeof pest, string, number | null][] = [
    ["resumen", "Resumen", null],
    ["paquetes", "Paquetes", datos?.tratamientos.length ?? null],
    ["historial", "Historial", datos?.citas.length ?? null],
    ["pagos", "Pagos", null],
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label="Ficha de la clienta" onClick={(e) => e.stopPropagation()}
        className="cajon flex h-dvh w-full max-w-xl flex-col border-l border-line bg-surface shadow-2xl">
        <div className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold leading-tight">{nom || "Cargando…"}</p>
            {c && (
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted">
                <span>{tieneCedula ? docTexto(c.cedula) : <b className="text-danger">Sin cédula</b>}</span>
                <span>·</span><span>{c.telefono || <b className="text-danger">Sin teléfono</b>}</span>
                {c.codigo && <><span>·</span><span>{c.codigo}</span></>}
              </p>
            )}
          </div>
          {c && datos && <Sello c={{ ...c, trat_total: refT?.sesiones_contratadas ?? null, trat_estado: refT?.estado ?? null, faltas: refT && refT.estado === "activo" ? (refT.faltas_injustificadas ?? refT.faltas) : c.faltas }} />}
          <button onClick={onClose} className="-mr-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-high hover:text-ink" aria-label="Cerrar">✕</button>
        </div>
        {c && (
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-b border-line px-5 py-2.5 text-[13px]">
            <button className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => { setPest("resumen"); setTimeout(() => document.getElementById("fn")?.focus(), 50); }}>Editar datos</button>
            <a className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink" target="_blank" rel="noreferrer" href={waLink(form.telefono, proxima ? mensajeRecordatorio(proxima) : `Hola ${nombreBonito(form.nombre).split(" ")[0]}, `)}>{proxima ? "WhatsApp · recordar cita" : "WhatsApp"}</a>
            <button className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => { setPest("paquetes"); setNuevoT(true); }}>Nuevo paquete</button>
            <button className="font-medium underline decoration-line underline-offset-4 hover:decoration-ink" onClick={() => { setPest("resumen"); setTimeout(() => document.getElementById("unir")?.scrollIntoView({ behavior: "smooth" }), 50); }}>Unir repetida</button>
          </div>
        )}
        <div role="tablist" className="scroll-x flex gap-5 overflow-x-auto border-b border-line px-5">
          {PEST.map(([k, t, n]) => (
            <button key={k} role="tab" aria-selected={pest === k} onClick={() => setPest(k)}
              className={`-mb-px shrink-0 border-b-2 py-3 text-sm ${pest === k ? "border-ink font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}>
              {t}{n ? <span className="ml-1 tabular-nums text-muted">{n}</span> : null}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-5 pt-4 pb-28">
          {error && <p className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
          {!datos && !error && <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-high" />)}</div>}

          {datos && c && pest === "resumen" && (
            <div className="space-y-5">
              {(!refT || !tieneCedula || !c.telefono) && (
                <div className="space-y-2">
                  {!refT && (
                    <div className="flex items-center justify-between gap-3 border border-dashed border-danger/50 px-3 py-2.5 text-sm">
                      <span>No tiene paquete asignado. Sus citas no cuentan drenajes.</span>
                      <button className="shrink-0 font-semibold underline underline-offset-4" onClick={() => { setPest("paquetes"); setNuevoT(true); }}>Asignar paquete</button>
                    </div>
                  )}
                  {(!tieneCedula || !c.telefono) && (
                    <div className="flex items-center justify-between gap-3 border border-dashed border-line px-3 py-2.5 text-sm">
                      <span>Faltan datos: {[!tieneCedula && "cédula", !c.telefono && "teléfono"].filter(Boolean).join(" y ")}.</span>
                      <button className="shrink-0 font-semibold underline underline-offset-4" onClick={() => document.getElementById(!tieneCedula ? "fce" : "ft")?.focus()}>Completar</button>
                    </div>
                  )}
                </div>
              )}
              <div className="grid overflow-hidden rounded-lg border border-line sm:grid-cols-2">
                {[
                  ["Tratamiento", [
                    ["Procedimiento", nombreBonito(refT?.tipo_cirugia || c.cirugia || "") || null],
                    ["Estética", refT?.estetica ? nombreBonito(refT.estetica) : null],
                    ["Drenajes", refT ? `${refT.usadas} de ${refT.sesiones_contratadas}` : null],
                    ["Pago", refT ? PAGO_TXT[refT.pago] : null],
                  ]],
                  ["Citas", [
                    ["Próxima", proxima ? `${fechaDM(proxima.fecha)} · ${String(proxima.hora).padStart(2, "0")}:00` : null],
                    ["Agendadas", String(c.proximas || 0)],
                    ["Asistió", String(c.sesiones)],
                    ["Faltas", String(c.faltas || 0)],
                  ]],
                  ["Paciente", [
                    ["Cédula o documento", tieneCedula ? c.cedula : null],
                    ["Teléfono", c.telefono || null],
                    ["Código", c.codigo],
                    ["Política de datos", c.acepto_datos && c.acepto_fecha ? `Aceptada ${fechaCorta(c.acepto_fecha.slice(0, 10))}` : "No (agendó la admin)"],
                  ]],
                ].map(([titulo, filas], i) => (
                  <section key={titulo as string} className={`border-line p-3.5 ${i < 2 ? "border-b" : ""} ${i === 0 ? "sm:border-r" : ""} ${i === 2 ? "sm:col-span-2" : ""}`}>
                    <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">{titulo as string}</h3>
                    <dl className={`grid gap-y-1.5 text-[13px] ${i === 2 ? "grid-cols-[110px_1fr] sm:grid-cols-[110px_1fr_110px_1fr]" : "grid-cols-[110px_1fr]"}`}>
                      {(filas as [string, string | null][]).map(([k, v]) => (
                        <Fragment key={k}><dt className="text-muted">{k}</dt><dd className={`min-w-0 truncate tabular-nums ${k === "Faltas" && v !== "0" ? "font-semibold text-danger" : ""}`}>{v ?? <span className="text-muted">No registrado</span>}</dd></Fragment>
                      ))}
                    </dl>
                    {titulo === "Tratamiento" && refT && (
                      <span className="mt-2 flex gap-px" aria-hidden>
                        {Array.from({ length: refT.sesiones_contratadas }, (_, j) => <i key={j} className={`h-1.5 flex-1 ${j < refT.usadas ? "bg-ink" : "bg-line"}`} />)}
                      </span>
                    )}
                  </section>
                ))}
              </div>

              <div className="space-y-3 border-t border-line pt-4">
                <p className="text-sm font-semibold">Datos de la clienta</p>
                <div>
                  <label className="label" htmlFor="fce">Cédula, pasaporte o documento</label>
                  <input id="fce" maxLength={30} autoCapitalize="characters" className={`field ${!tieneCedula ? "border-danger/50" : ""}`} value={form.nueva_cedula} onChange={set("nueva_cedula")} placeholder="Número del documento" />
                  {!tieneCedula && <p className="mt-1 text-xs text-muted">Viene del Excel sin cédula. Ponla aquí, o se une sola cuando reserve en la web con este celular.</p>}
                </div>
                <div className="grid gap-3">
                  <div><label className="label" htmlFor="fn">Nombre</label><input id="fn" className="field" value={form.nombre} onChange={set("nombre")} /></div>
                  <div><label className="label" htmlFor="ft">Teléfono</label><CampoTelefono id="ft" value={form.telefono} onChange={(telefono) => setForm({ ...form, telefono })} /></div>
                </div>
                <div><label className="label" htmlFor="fno">Notas internas</label><textarea id="fno" rows={3} className="field" value={form.notas} onChange={set("notas")} placeholder="Ej. médico, indicaciones, alergias…" /></div>
                <div className="flex items-center gap-3">
                  <button className="btn-primary px-6" onClick={guardar}>Guardar ficha</button>
                  {guardado && <p className="text-sm text-muted">✓ {guardado}</p>}
                </div>
              </div>
              <div id="unir" /><UnirRepetida cliente={c} onUnida={(nueva) => (nueva === cedula ? cargar() : onClose())} />
            </div>
          )}

          {datos && pest === "paquetes" && (
            <div>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Tratamientos / paquetes</p>
                <button className="btn-ghost min-h-0 px-3 py-1.5 text-sm" onClick={() => setNuevoT((v) => !v)}>{nuevoT ? "Cerrar" : "+ Nuevo"}</button>
              </div>
              {nuevoT && <NuevoTratamiento cedula={cedula} onDone={() => { setNuevoT(false); cargar(); }} />}
              <div className="mt-3 space-y-2">
                {datos.tratamientos.length === 0 && !nuevoT && (
                  <p className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">Sin paquete. Crea uno para llevar la cuenta de sesiones (ej. lipo, 10 sesiones).</p>
                )}
                {datos.tratamientos.map((t) => <TarjetaTratamiento key={t.id} t={t} otros={datos.tratamientos.filter((x) => x.id !== t.id)} onCambio={cargar} />)}
              </div>
            </div>
          )}

          {datos && pest === "historial" && (
            <div className="space-y-2">
              {datos.citas.length === 0 && <p className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">Todavía no tiene citas.</p>}
              {datos.citas.map((r) => <Sesion key={r.id} r={r} tratamientos={datos.tratamientos} onCambio={cargar} />)}
            </div>
          )}

          {datos && pest === "pagos" && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-sm font-semibold">Pago de paquetes</p>
                {datos.tratamientos.length === 0 && <p className="text-sm text-muted">Sin paquetes.</p>}
                <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                  {datos.tratamientos.map((t) => (
                    <div key={t.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <span className="min-w-0 truncate">{t.tipo_cirugia || "Paquete"} <span className="text-muted">· {t.sesiones_contratadas} {t.tipo === "curacion" ? "curaciones" : "drenajes"}</span></span>
                      <select value={t.pago} aria-label="Pago del paquete" className={`rounded px-2 py-1 text-xs font-medium outline-none ${PAGO_CLS[t.pago]}`}
                        onChange={async (e) => { await api(A, "updateTratamiento", { id: t.id, pago: e.target.value }); cargar(); }}>
                        {(Object.keys(PAGO_TXT) as Pago[]).map((x) => <option key={x} value={x}>{PAGO_TXT[x]}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Pago por cita</p>
                <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                  {datos.citas.filter((r) => ocupa(r.estado)).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <span className="tabular-nums first-letter:uppercase">{fechaLarga(r.fecha)} <span className="text-muted">· {String(r.hora).padStart(2, "0")}:00</span></span>
                      <select value={r.pago} aria-label="Pago de la cita" className={`rounded px-2 py-1 text-xs font-medium outline-none ${PAGO_CLS[r.pago]}`}
                        onChange={async (e) => { await api(A, "setPagoCita", { id: r.id, pago: e.target.value }); cargar(); }}>
                        {(Object.keys(PAGO_TXT) as Pago[]).map((x) => <option key={x} value={x}>{PAGO_TXT[x]}</option>)}
                      </select>
                    </div>
                  ))}
                  {datos.citas.filter((r) => ocupa(r.estado)).length === 0 && <p className="px-3 py-2.5 text-sm text-muted">Sin citas.</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

const claveNombre = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).filter((x) => x.length > 2).sort();
function mismaPersona(a: ClienteResumen, b: ClienteResumen) {
  const ta = a.telefono?.replace(/\D/g, "").slice(-9), tb = b.telefono?.replace(/\D/g, "").slice(-9);
  if (ta && tb && ta.length === 9 && ta === tb) return true;
  const ka = claveNombre(a.nombre), kb = claveNombre(b.nombre);
  const comunes = ka.filter((x) => kb.includes(x)).length;
  return comunes >= 2 && comunes >= Math.min(ka.length, kb.length);
}
function posiblesRepetidas(lista: ClienteResumen[]) {
  const pares: [ClienteResumen, ClienteResumen][] = [];
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) if (mismaPersona(lista[i], lista[j])) pares.push([lista[i], lista[j]]);
  return pares;
}

function UnirRepetida({ cliente, onUnida }: { cliente: ClienteResumen; onUnida: (cedula: string) => void }) {
  const [todas, setTodas] = useState<ClienteResumen[] | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api<ClienteResumen[]>(A, "adminClientes", { q: "" }).then(setTodas).catch(() => setTodas([])); }, []);
  const otras = (todas ?? []).filter((x) => x.cedula !== cliente.cedula);
  const sugeridas = otras.filter((x) => mismaPersona(cliente, x));
  const buscadas = q.trim().length >= 3 ? otras.filter((x) => `${x.nombre} ${x.cedula} ${x.telefono} ${x.codigo ?? ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const lista = [...sugeridas, ...buscadas.filter((x) => !sugeridas.includes(x))];
  const unir = async (o: ClienteResumen) => {
    const real = tieneDocumento;
    const queda = real(cliente.cedula) || !real(o.cedula) ? cliente : o;
    const sale = queda === cliente ? o : cliente;
    if (real(cliente.cedula) && real(o.cedula) && !confirm(`Las dos tienen documento distinto (${cliente.cedula} y ${o.cedula}). ¿Seguro que son la misma persona?`)) return;
    if (!confirm(`Se unirán en la ficha de ${nombreBonito(queda.nombre)} (${queda.cedula}).\n\nLas citas y paquetes de ${nombreBonito(sale.nombre)} pasan a esa ficha y la repetida se borra. No se pierde ninguna cita.`)) return;
    try { const r = await api<{ cedula: string }>(A, "unirClientes", { cedula: cliente.cedula, otra: o.cedula }); onUnida(r.cedula); }
    catch (e) { setError((e as Error).message); }
  };
  return (
    <div className="space-y-2 border-t border-line pt-4">
      <p className="text-sm font-semibold">¿Está registrada dos veces?</p>
      {sugeridas.length > 0 && <p className="text-xs text-danger">Hay {sugeridas.length === 1 ? "una ficha" : `${sugeridas.length} fichas`} con el mismo nombre o teléfono.</p>}
      <input className="field" placeholder="Buscar la otra ficha por nombre, cédula o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <p className="text-sm text-danger">{error}</p>}
      {lista.length > 0 && (
        <div className="divide-y divide-line overflow-hidden rounded-lg border border-line">
          {lista.map((o) => (
            <div key={o.cedula} className="flex items-center gap-3 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{nombreBonito(o.nombre)}</p>
                <p className="truncate text-xs text-muted">{docTexto(o.cedula)}{o.telefono ? ` · ${o.telefono}` : ""}{o.codigo ? ` · ${o.codigo}` : ""} · {o.sesiones} sesiones</p>
              </div>
              <button className="btn-ghost min-h-0 shrink-0 px-3 py-1.5 text-xs" onClick={() => unir(o)}>Unir</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NuevoTratamiento({ cedula, onDone }: { cedula: string; onDone: () => void }) {
  const [f, setF] = useState({ tipo_cirugia: "", sesiones_contratadas: "10", sesiones_previas: "0", pago: "pendiente" as Pago, tipo: "drenaje", estetica: "" });
  const [error, setError] = useState("");
  return (
    <div className="mt-2 space-y-2 rounded-lg border border-line p-3">
      <select aria-label="Procedimiento" className="field" value={PROCEDIMIENTOS.some((x) => x.nombre === f.tipo_cirugia) ? f.tipo_cirugia : ""}
        onChange={(e) => {
          const pr = PROCEDIMIENTOS.find((x) => x.nombre === e.target.value);
          if (!pr) return setF({ ...f, tipo_cirugia: "" });
          const dossier = /dossier/i.test(f.estetica) && pr.garantia;
          setF({ ...f, tipo_cirugia: pr.nombre, tipo: pr.tipo, sesiones_contratadas: String(dossier ? SESIONES_DOSSIER : pr.sesiones) });
        }}>
        <option value="">Elegir procedimiento…</option>
        {PROCEDIMIENTOS.map((x) => <option key={x.nombre} value={x.nombre}>{x.nombre} · {x.sesiones} {x.tipo === "curacion" ? "curaciones" : "drenajes"}{x.garantia ? " · garantía" : ""}</option>)}
      </select>
      <input className="field" placeholder="O escribe la cirugía (ej. lipo + abdominoplastia)" value={f.tipo_cirugia} onChange={(e) => setF({ ...f, tipo_cirugia: e.target.value })} />
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Tipo de atención" className="field" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
          <option value="drenaje">Drenajes</option><option value="curacion">Curaciones</option>
        </select>
        <input className="field" placeholder="Estética (ej. EDEN)" value={f.estetica} onChange={(e) => {
          const estetica = e.target.value;
          const pr = PROCEDIMIENTOS.find((x) => x.nombre === f.tipo_cirugia);
          setF({ ...f, estetica, ...(pr?.garantia ? { sesiones_contratadas: String(/dossier/i.test(estetica) ? SESIONES_DOSSIER : pr.sesiones) } : {}) });
        }} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label" htmlFor="ts">{f.tipo === "curacion" ? "Curaciones" : "Drenajes"}</label><input id="ts" type="number" min={1} className="field" value={f.sesiones_contratadas} onChange={(e) => setF({ ...f, sesiones_contratadas: e.target.value })} /></div>
        <div><label className="label" htmlFor="tpv">Ya llevaba</label><input id="tpv" type="number" min={0} className="field" value={f.sesiones_previas} onChange={(e) => setF({ ...f, sesiones_previas: e.target.value })} /></div>
        <div><label className="label" htmlFor="tp">Pago</label>
          <select id="tp" className="field" value={f.pago} onChange={(e) => setF({ ...f, pago: e.target.value as Pago })}>
            {(Object.keys(PAGO_TXT) as Pago[]).map((p) => <option key={p} value={p}>{PAGO_TXT[p]}</option>)}
          </select>
        </div>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <button className="btn-primary w-full" onClick={async () => {
        try { await api(A, "crearTratamiento", { cedula, ...f }); onDone(); } catch (e) { setError((e as Error).message); }
      }}>Crear paquete</button>
      <p className="text-xs text-muted">Las citas de hoy en adelante sin paquete se vinculan a este.</p>
    </div>
  );
}

function TarjetaTratamiento({ t, otros, onCambio }: { t: Tratamiento; otros: Tratamiento[]; onCambio: () => void }) {
  const [editando, setEditando] = useState(false);
  const pct = Math.min(100, Math.round((t.usadas / t.sesiones_contratadas) * 100));
  const upd = async (cambios: Record<string, unknown>) => { await api(A, "updateTratamiento", { id: t.id, ...cambios }); onCambio(); };
  return (
    <div className={`rounded-lg border p-3 ${t.estado === "activo" ? "border-line" : "border-line opacity-70"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{t.tipo_cirugia || "Paquete"}</p>
          {(t.estetica || t.tipo === "curacion") && <p className="text-xs font-semibold text-muted">{[t.tipo === "curacion" ? "Curaciones" : "", t.estetica].filter(Boolean).join(" · ")}</p>}
          {t.automatico && <span className="mt-0.5 inline-block rounded border border-line px-2 py-0.5 text-[11px] font-medium text-muted">Creado solo al reservar · revisa estética y pago</span>}
          {t.origen === "cliente" && <span className="mt-0.5 inline-block rounded border border-line px-2 py-0.5 text-[11px] font-medium text-muted">Lo indicó la clienta · revisa</span>}
          <p className="text-xs text-muted">
            Lleva {t.usadas} de {t.sesiones_contratadas} {t.tipo === "curacion" ? "curaciones" : "drenajes"} · quedan {Math.max(0, t.sesiones_contratadas - t.usadas)}
            {t.sesiones_previas ? ` · ${t.sesiones_previas} antes de agendar aquí` : ""}
            {t.agendadas ? ` · ${t.agendadas} agendadas` : ""}{t.faltas ? ` · ${t.faltas} faltas` : ""}
          </p>
        </div>
        <select value={t.estado} onChange={(e) => upd({ estado: e.target.value })} className="rounded-lg border border-line bg-surface px-2 py-1 text-xs">
          <option value="activo">Activo</option><option value="terminado">Terminado</option><option value="cancelado">Cancelado</option>
        </select>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-high"><div className="h-full rounded-full bg-ink transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <select value={t.pago} onChange={(e) => upd({ pago: e.target.value })} className={`rounded px-2 py-1 font-medium outline-none ${PAGO_CLS[t.pago]}`}>
          {(Object.keys(PAGO_TXT) as Pago[]).map((p) => <option key={p} value={p}>{PAGO_TXT[p]}</option>)}
        </select>
        <button className="btn-ghost ml-auto min-h-0 px-3 py-1.5 text-xs" onClick={() => setEditando((v) => !v)}>{editando ? "Cerrar" : "Editar paquete"}</button>
      </div>
      {editando && <CorregirDrenajes t={t} otros={otros} onGuardar={async (c) => { await upd(c); setEditando(false); }}
        onBorrar={async (mover_a) => { await api(A, "eliminarTratamiento", { id: t.id, mover_a }); setEditando(false); onCambio(); }} />}
    </div>
  );
}

function CorregirDrenajes({ t, otros, onGuardar, onBorrar }: {
  t: Tratamiento; otros: Tratamiento[];
  onGuardar: (c: { sesiones_contratadas: number; sesiones_previas: number; tipo_cirugia: string; estetica: string }) => Promise<void>;
  onBorrar: (moverA: string | null) => Promise<void>;
}) {
  const [total, setTotal] = useState(String(t.sesiones_contratadas));
  const [cirugia, setCirugia] = useState(t.tipo_cirugia || "");
  const [estetica, setEstetica] = useState(t.estetica || "");
  const [moverA, setMoverA] = useState(otros.find((o) => o.estado === "activo")?.id ?? otros[0]?.id ?? "");
  const [previas, setPrevias] = useState(String(t.sesiones_previas));
  const [error, setError] = useState("");
  const aqui = t.usadas - t.sesiones_previas;
  return (
    <div className="aparecer mt-3 space-y-2 rounded-lg bg-surface-low p-3">
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor={`tc-${t.id}`}>Procedimiento</label>
          <input id={`tc-${t.id}`} list="procs-admin" className="field" value={cirugia} onChange={(e) => {
            setCirugia(e.target.value);
            const pr = PROCEDIMIENTOS.find((x) => x.nombre === e.target.value);
            if (pr) setTotal(String(/dossier/i.test(estetica) && pr.garantia ? SESIONES_DOSSIER : pr.sesiones));
          }} />
          <datalist id="procs-admin">{PROCEDIMIENTOS.map((x) => <option key={x.nombre} value={x.nombre} />)}</datalist></div>
        <div><label className="label" htmlFor={`te-${t.id}`}>Estética</label>
          <input id={`te-${t.id}`} className="field" value={estetica} onChange={(e) => setEstetica(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor={`tt-${t.id}`}>Total de drenajes</label>
          <input id={`tt-${t.id}`} type="number" min={1} max={60} className="field" value={total} onChange={(e) => setTotal(e.target.value)} /></div>
        <div><label className="label" htmlFor={`tp-${t.id}`}>Ya llevaba antes</label>
          <input id={`tp-${t.id}`} type="number" min={0} max={60} className="field" value={previas} onChange={(e) => setPrevias(e.target.value)} /></div>
      </div>
      <p className="text-xs text-muted">
        Hechos aquí: {aqui} (salen de marcar asistencia). Quedaría en {Number(previas || 0) + aqui} de {total || "?"}.
      </p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <button className="btn-primary w-full" onClick={async () => {
        const n = Number(total), pv = Number(previas || 0);
        if (!Number.isInteger(n) || n < 1 || n > 60) return setError("El total debe ser entre 1 y 60");
        if (!Number.isInteger(pv) || pv < 0 || pv > 60) return setError("Revisa cuántos llevaba antes");
        setError("");
        await onGuardar({ sesiones_contratadas: n, sesiones_previas: pv, tipo_cirugia: cirugia.trim(), estetica: estetica.trim() });
      }}>Guardar cambios</button>
      <details className="border-t border-line pt-2 text-sm">
        <summary className="cursor-pointer text-xs text-danger">Borrar este paquete (repetido o mal creado)</summary>
        <div className="mt-2 space-y-2">
          {otros.length > 0 ? (
            <div><label className="label" htmlFor={`tm-${t.id}`}>Sus citas pasan a</label>
              <select id={`tm-${t.id}`} className="field" value={moverA} onChange={(e) => setMoverA(e.target.value)}>
                {otros.map((o) => <option key={o.id} value={o.id}>{o.tipo_cirugia || "Paquete"} · {o.usadas}/{o.sesiones_contratadas}{o.estetica ? ` · ${o.estetica}` : ""}</option>)}
                <option value="">Ningún paquete</option>
              </select></div>
          ) : <p className="text-xs text-muted">Sus citas quedan sin paquete (no se borran).</p>}
          <button className="btn-ghost w-full border-danger/40 text-danger" onClick={async () => {
            if (!confirm("¿Borrar este paquete? Las citas no se borran.")) return;
            await onBorrar(moverA || null);
          }}>Borrar paquete</button>
        </div>
      </details>
    </div>
  );
}

function Sesion({ r, tratamientos, onCambio }: { r: Cita; tratamientos: Tratamiento[]; onCambio: () => void }) {
  const [nota, setNota] = useState(r.notas_admin || "");
  const [guardada, setGuardada] = useState(r.notas_admin || "");
  const [estado, setEstado] = useState<"" | "guardando" | "ok">("");
  const cancelada = !ocupa(r.estado);
  return (
    <div className={`rounded-lg border border-line p-3 ${cancelada ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{fechaLarga(r.fecha)}</p>
          <p className="text-xs text-muted">{rangoHora(r.hora)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${ESTADO_CLS[r.estado]}`}>{r.por_aprobar && r.estado === "confirmada" ? "Espera aprobación" : ESTADO_TEXTO[r.estado]}</span>
      </div>
      {r.notas && <p className="mt-1 text-xs text-muted">Nota: {r.notas}</p>}
      {r.estado === "no_asistio" && (
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs">
          <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={Boolean(r.falta_justificada)}
            onChange={async (e) => { await api(A, "justificarFalta", { id: r.id, justificada: e.target.checked }); onCambio(); }} />
          Falta justificada <span className="text-muted">(no cuenta para la garantía ni para pedir aprobación)</span>
        </label>
      )}
      {!cancelada && (
        <>
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {tratamientos.length > 0 && (
              <select value={r.tratamiento_id ?? ""} className="rounded-lg border border-line bg-surface px-2 py-1"
                onChange={async (e) => { await api(A, "setTratamientoCita", { id: r.id, tratamiento_id: e.target.value }); onCambio(); }}>
                <option value="">Sin paquete</option>
                {tratamientos.map((t) => <option key={t.id} value={t.id}>{t.tipo_cirugia || "Paquete"}</option>)}
              </select>
            )}
            <select value={r.pago} className={`rounded px-2 py-1 font-medium outline-none ${PAGO_CLS[r.pago]}`}
              onChange={async (e) => { await api(A, "setPagoCita", { id: r.id, pago: e.target.value }); onCambio(); }}>
              {(Object.keys(PAGO_TXT) as Pago[]).map((p) => <option key={p} value={p}>{PAGO_TXT[p]}</option>)}
            </select>
          </div>
          <textarea rows={2} className="field mt-2 py-2 text-sm" placeholder="Notas de esta sesión"
            value={nota} onChange={(e) => { setNota(e.target.value); setEstado(""); }}
            onBlur={async () => {
              if (nota === guardada) return;
              setEstado("guardando");
              await api(A, "updateNotaSesion", { id: r.id, notas_admin: nota });
              setGuardada(nota);
              setEstado("ok");
            }} />
          {estado && <p className="mt-1 text-[11px] text-muted">{estado === "guardando" ? "Guardando…" : "✓ Nota guardada"}</p>}
        </>
      )}
    </div>
  );
}

type TratGarantia = Tratamiento & {
  nombre: string; telefono: string; codigo: string | null; desde: string;
  citas: { id: string; fecha: string; hora: number; estado: string; falta_justificada: boolean }[];
};
function estadoGarantia(t: TratGarantia, perdonadas: number) {
  const hoy = hoyStr();
  const perdida = !t.garantia_restaurada && (t.faltas_injustificadas ?? 0) > perdonadas;
  const terminado = t.usadas >= t.sesiones_contratadas;
  const limite = t.ultima_asistida ? sumarDiasHabiles(t.ultima_asistida, t.usadas < DIAS_SEGUIDOS_HASTA ? 1 : ESPACIO_MAX_DESPUES) : null;
  const atrasada = !terminado && !t.proxima && limite !== null && hoy > limite;
  const riesgo = !perdida && (t.faltas_injustificadas ?? 0) === perdonadas && perdonadas > 0;
  return { perdida, terminado, limite, atrasada, riesgo };
}

export function Garantia({ abrirFicha, soloLectura = false }: { abrirFicha?: (c: string) => void; soloLectura?: boolean }) {
  const [datos, setDatos] = useState<{ faltas_perdonadas: number; tratamientos: TratGarantia[] } | null>(null);
  const [filtro, setFiltro] = useState<"todas" | "atrasadas" | "riesgo" | "perdidas">("todas");
  const [q, setQ] = useState("");
  const [abierto, setAbierto] = useState<string | null>(null);
  const cargar = useCallback(() => { api<{ faltas_perdonadas: number; tratamientos: TratGarantia[] }>(soloLectura ? "/api/enfermeria" : A, soloLectura ? "enfGarantia" : "adminGarantia").then(setDatos).catch(() => setDatos({ faltas_perdonadas: 1, tratamientos: [] })); }, [soloLectura]);
  useEffect(() => { cargar(); }, [cargar]);
  if (!datos) return <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-surface-high" />)}</div>;

  const per = datos.faltas_perdonadas;
  const filas = datos.tratamientos.map((t) => ({ t, e: estadoGarantia(t, per) }));
  const cuenta = {
    todas: filas.length,
    atrasadas: filas.filter((x) => x.e.atrasada).length,
    riesgo: filas.filter((x) => x.e.riesgo).length,
    perdidas: filas.filter((x) => x.e.perdida).length,
  };
  const visibles = filas.filter(({ t, e }) =>
    (filtro === "todas" || (filtro === "atrasadas" && e.atrasada) || (filtro === "riesgo" && e.riesgo) || (filtro === "perdidas" && e.perdida)) &&
    (!q || `${t.nombre} ${t.cedula} ${t.codigo ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const FILTROS: [typeof filtro, string][] = [["todas", "En proceso"], ["atrasadas", "Atrasadas"], ["riesgo", "En riesgo"], ["perdidas", "Garantía perdida"]];

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <span aria-hidden className="mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border border-muted/50 text-[10px] font-bold">i</span>
        <span>Drenajes gratis con garantía: deben venir días seguidos (de lunes a viernes) hasta el drenaje {DIAS_SEGUIDOS_HASTA}; después pueden espaciarse hasta {ESPACIO_MAX_DESPUES} días hábiles.
          Se {per === 1 ? "perdona 1 falta" : `perdonan ${per} faltas`}; a la {per + 1}.ª pierde la garantía. Las faltas justificadas no cuentan.{soloLectura ? "" : " Esto se cambia en Ajustes."}</span>
      </p>
      <div className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
        <input className="field flex-1" placeholder={soloLectura ? "Buscar por nombre o código PCT" : "Buscar por nombre, cédula o código PCT"} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTROS.map(([k, t]) => (
          <button key={k} onClick={() => setFiltro(k)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filtro === k ? "bg-ink text-white" : "border border-line bg-surface text-muted hover:text-ink"}`}>
            {t} <span className="tabular-nums opacity-70">{cuenta[k]}</span>
          </button>
        ))}
      </div>
      {visibles.length === 0 && <p className="card p-4 text-sm text-muted">No hay paquetes en este filtro.</p>}
      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-2">
        {visibles.map(({ t, e }) => {
          const nom = nombreBonito(t.nombre);
          const hechas = t.sesiones_previas + t.citas.filter((c) => c.estado === "completada").length;
          const gastadasFalta = Math.max(0, t.usadas - hechas);
          const futuras = t.citas.filter((c) => c.estado === "confirmada" && c.fecha >= hoyStr()).length;
          const segs = Array.from({ length: t.sesiones_contratadas }, (_, i) =>
            i < hechas ? "f" : i < hechas + gastadasFalta ? "x" : i < t.usadas + futuras ? "a" : "");
          const faltas = t.citas.filter((c) => c.estado === "no_asistio");
          const injust = t.faltas_injustificadas ?? 0;
          const sello = e.perdida ? ["Garantía perdida", "text-danger"] : e.atrasada ? ["Atrasada", "text-danger"] : e.riesgo ? ["En riesgo", "text-danger"] : e.terminado ? ["Completo", "text-muted"] : ["Vigente", "text-muted"];
          return (
            <article key={t.id} className="flex flex-col bg-surface p-4">
              <header className="flex items-start gap-3">
                <button className="min-w-0 flex-1 text-left" disabled={!abrirFicha} onClick={() => abrirFicha?.(t.cedula)}>
                  <p className="truncate font-semibold hover:underline">{nom}</p>
                  <p className="truncate text-[11px] tabular-nums text-muted">{t.codigo || "Sin código"}{tieneDocumento(t.cedula) ? ` · ${docTexto(t.cedula)}` : ""}</p>
                </button>
                <span className={`shrink-0 border border-current px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${sello[1]}`}>{sello[0]}</span>
              </header>
              <dl className="mt-3 grid grid-cols-[7.5rem_1fr] gap-y-1.5 text-[13px]">
                <dt className="text-muted">Procedimiento</dt><dd className="truncate">{t.tipo_cirugia || "—"}</dd>
                <dt className="text-muted">Estética</dt><dd className="truncate">{t.estetica || "—"}</dd>
                <dt className="text-muted">Sesiones</dt>
                <dd>
                  <span className="tabular-nums">{t.usadas} de {t.sesiones_contratadas}</span>
                  <span className="mt-1 flex gap-px" aria-hidden>
                    {segs.map((k, i) => <i key={i} className={`h-1.5 flex-1 ${k === "f" ? "bg-ink" : k === "x" ? "bg-danger" : k === "a" ? "border border-ink" : "bg-line"}`} />)}
                  </span>
                </dd>
                <dt className="text-muted">Faltas</dt>
                <dd className={injust > 0 ? "text-danger" : ""}>
                  <span className="tabular-nums">{injust}</span>
                  {faltas.length > 0 && <span className="text-muted"> ({faltas.map((f) => fechaCorta(f.fecha) + (f.falta_justificada ? " just." : "")).join(", ")})</span>}
                </dd>
                {e.terminado ? <><dt className="text-muted">Estado</dt><dd>Paquete completo</dd></>
                  : t.proxima ? <><dt className="text-muted">Próxima cita</dt><dd className="tabular-nums">{fechaCorta(t.proxima)}</dd></>
                  : e.limite ? <><dt className="text-muted">Fecha límite</dt><dd className={`tabular-nums ${e.atrasada ? "font-semibold text-danger" : ""}`}>{fechaCorta(e.limite)}</dd></>
                  : <><dt className="text-muted">Estado</dt><dd>Aún no empieza</dd></>}
                {t.garantia_restaurada && <><dt className="text-muted">Nota</dt><dd>Garantía devuelta a mano</dd></>}
              </dl>
              {!soloLectura && <footer className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-2.5 text-xs" style={{ marginTop: "0.75rem" }}>
                <button className="font-medium underline underline-offset-4" onClick={() => setAbierto(abierto === t.id ? null : t.id)}>{abierto === t.id ? "Cerrar" : "Faltas y garantía"}</button>
                <button className="text-muted underline underline-offset-4" onClick={() => abrirFicha?.(t.cedula)}>Ver ficha</button>
                {t.telefono && <a className="ml-auto text-muted underline underline-offset-4" target="_blank" rel="noreferrer"
                  href={waLink(t.telefono, `Hola ${nom.split(" ")[0]}, te escribimos de ${CENTRO} para recordarte tu próximo drenaje. Puedes reservar en ${location.origin}`)}>WhatsApp</a>}
              </footer>}
              {!soloLectura && abierto === t.id && (
                <div className="aparecer mt-3 space-y-2 border border-line bg-surface-low p-3 text-sm">
                  {faltas.length === 0 && <p className="text-muted">Sin faltas.</p>}
                  {faltas.map((f) => (
                    <label key={f.id} className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" className="h-4 w-4 accent-[var(--brand)]" checked={f.falta_justificada}
                        onChange={async (ev) => { await api(A, "justificarFalta", { id: f.id, justificada: ev.target.checked }); cargar(); }} />
                      <span className="tabular-nums">{fechaCorta(f.fecha)} · {rangoHora(f.hora)}</span>
                      <span className="text-muted">— justificada</span>
                    </label>
                  ))}
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2">
                    {t.garantia_restaurada
                      ? <button className="btn-ghost min-h-0 px-3 py-1.5 text-xs" onClick={async () => { await api(A, "restaurarGarantia", { id: t.id, restaurada: false }); cargar(); }}>Quitar garantía devuelta</button>
                      : injust > per && <button className="btn-ghost min-h-0 px-3 py-1.5 text-xs" onClick={async () => { if (!confirm(`¿Devolver la garantía a ${nom}?`)) return; await api(A, "restaurarGarantia", { id: t.id, restaurada: true }); cargar(); }}>Devolver garantía</button>}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

const fechaCorta = (f: string) => f.split("-").reverse().join("/");

function Recordatorios() {
  const [fecha, setFechaRaw] = useState(sumarDias(hoyStr(), 1));
  const [lista, setLista] = useState<Cita[] | null>(null);
  const setFecha = (f: string) => { setLista(null); setFechaRaw(f); };

  useEffect(() => {
    api<Cita[]>(A, "adminList", { fecha }).then((r) => setLista(r.filter((x) => x.estado === "confirmada" && !x.por_aprobar)));
    api<ConfigAdmin>(A, "getConfigAdmin").then((c) => { if (c.nombre_centro) fijarCentro(c.nombre_centro); }).catch(() => {});
  }, [fecha]);

  const marcar = async (r: Cita, enviado: boolean) => {
    const n = await api<Cita>(A, "marcarRecordatorio", { id: r.id, enviado });
    setLista((l) => l?.map((x) => (x.id === r.id ? n : x)) ?? null);
  };
  const mensaje = (r: Cita) => mensajeRecordatorio(r);
  const pendientes = lista?.filter((r) => !r.recordatorio_enviado).length ?? 0;
  const total = lista?.length ?? 0;

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <div className="flex">
          <button className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-surface-high" onClick={() => setFecha(sumarDias(fecha, -1))} aria-label="Día anterior">‹</button>
          <button className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-surface-high" onClick={() => setFecha(sumarDias(fecha, 1))} aria-label="Día siguiente">›</button>
        </div>
        <label className="relative flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-surface-high">
          <span className="text-xs font-semibold text-muted">Citas del</span>
          <span className="text-lg font-semibold first-letter:uppercase">{fechaLarga(fecha)}</span>
          <input id="fr" type="date" aria-label="Citas del día" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0" onClick={(e) => (e.currentTarget as HTMLInputElement).showPicker?.()} />
        </label>
        {total > 0 && (
          <div className="ml-auto w-full sm:w-48">
            <div className="flex justify-between text-xs"><span className="text-muted">{pendientes === 0 ? "✓ Todos enviados" : `${pendientes} por enviar`}</span><b className="tabular-nums">{total - pendientes}/{total}</b></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-high"><div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${((total - pendientes) / total) * 100}%` }} /></div>
          </div>
        )}
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <span aria-hidden className="mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border border-muted/50 text-[10px] font-bold">i</span>
        Cada botón abre WhatsApp con el mensaje ya escrito y queda marcado como enviado.
      </p>
      {!lista && <p className="text-sm text-muted">Cargando…</p>}
      {lista?.length === 0 && <p className="card p-4 text-sm text-muted">No hay citas ese día.</p>}
      {lista && lista.length > 0 && (
        <div className="card divide-y divide-line overflow-hidden">
          {lista.map((r) => {
            const nom = nombreBonito(r.nombre);
            return (
              <div key={r.id} className={`flex items-center gap-3 px-3 py-3 sm:px-4 ${r.recordatorio_enviado ? "bg-surface-low" : ""}`}>
                <span className="w-12 shrink-0 font-mono text-sm font-semibold tabular-nums">{String(r.hora).padStart(2, "0")}:00</span>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-surface-low text-xs font-bold text-muted">{nom.split(" ").slice(0, 2).map((x) => x[0]).join("")}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{nom}</p>
                  <p className="truncate text-xs text-muted">{rangoHora(r.hora)} · {r.telefono || "sin teléfono"}</p>
                </div>
                {r.recordatorio_enviado ? (
                  <div className="flex shrink-0 flex-col items-end">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink"><i className="h-1.5 w-1.5 rounded-full bg-ink" />Enviado</span>
                    <button className="mt-0.5 text-[11px] text-muted underline" onClick={() => marcar(r, false)}>desmarcar</button>
                  </div>
                ) : (
                  <a href={waLink(r.telefono, mensaje(r))} target="_blank" rel="noreferrer" onClick={() => marcar(r, true)}
                    className="btn-wa shrink-0 px-3 py-2 text-sm">Recordar</a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const ACCION_TXT: Record<string, { t: string; c: string }> = {
  creada: { t: "Nueva cita", c: "text-ink bg-surface-high" },
  por_comprar: { t: "Debe comprar otro paquete", c: "text-[#7a5d05] bg-[#fdf5e2]" },
  por_aprobar: { t: "Espera aprobación", c: "text-[#7a5d05] bg-[#fdf5e2]" },
  aprobada: { t: "Cita aprobada", c: "text-ink bg-surface-high" },
  movida: { t: "Cambió de hora", c: "text-ink bg-surface-high" },
  cancelada: { t: "Canceló", c: "text-danger bg-surface-high" },
  asistio: { t: "Asistió", c: "text-ink bg-surface-high" },
  no_asistio: { t: "No asistió", c: "text-danger bg-surface-high" },
  asistencia_borrada: { t: "Asistencia corregida", c: "text-muted bg-surface-high" },
  pago: { t: "Pago", c: "text-muted bg-surface-high" },
  tratamiento: { t: "Nuevo paquete", c: "text-muted bg-surface-high" },
  importacion: { t: "Importación", c: "text-muted bg-surface-high" },
  garantia: { t: "Garantía", c: "text-ink bg-surface-high" },
};
function agrupar(lista: Novedad[]) {
  const grupos: Novedad[][] = [];
  for (const n of lista) {
    const g = grupos[grupos.length - 1];
    const ult = g?.[g.length - 1];
    if (g && ult && n.cedula && ult.cedula === n.cedula && ult.actor === n.actor &&
        Math.abs(new Date(ult.creado).getTime() - new Date(n.creado).getTime()) < 15 * 60 * 1000) g.push(n);
    else grupos.push([n]);
  }
  return grupos;
}
function textoNovedad(n: Novedad) {
  const m = n.detalle.match(/^(\d{4}-\d{2}-\d{2}) (\d{1,2}):00$/);
  return m ? `${fechaLarga(m[1]).toLowerCase()} · ${rangoHora(Number(m[2]))}` : n.detalle;
}
function Novedades({ onVisto, abrirFicha }: { onVisto: () => void; abrirFicha: (c: string) => void }) {
  const [lista, setLista] = useState<Novedad[] | null>(null);
  const [visto, setVisto] = useState(() => Number(localStorage.getItem("novedades_visto_id") || 0));
  const [soloClientes, setSoloClientes] = useState(true);

  useEffect(() => { api<Novedad[]>(A, "adminRecent", { limit: 80 }).then(setLista); }, []);
  const cuando = (iso: string) =>
    new Intl.DateTimeFormat("es-EC", { timeZone: "America/Guayaquil", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  const filtrada = lista?.filter((n) => !soloClientes || n.actor === "cliente");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={soloClientes} onChange={(e) => setSoloClientes(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
          Solo lo que hicieron los clientes
        </label>
        <button className="text-sm text-brand underline" onClick={() => {
          const max = Math.max(0, ...(lista?.map((n) => n.id) ?? []));
          localStorage.setItem("novedades_visto_id", String(max));
          setVisto(max);
          onVisto();
        }}>Marcar todo como visto</button>
      </div>
      {!lista && <p className="mt-3 text-sm text-muted">Cargando…</p>}
      {filtrada?.length === 0 && <p className="card mt-3 p-4 text-sm text-muted">Todavía no hay novedades.</p>}
      {filtrada && filtrada.length > 0 && (
        <ol className="card relative mt-3 p-4 sm:p-5">
          <span aria-hidden className="absolute bottom-6 left-[29px] top-6 w-px bg-line sm:left-[33px]" />
          {agrupar(filtrada).map((g) => {
            const n = g[0];
            const k = ACCION_TXT[n.accion] ?? { t: n.accion, c: "text-muted bg-surface-high" };
            const nueva = g.some((x) => x.id > visto && x.actor === "cliente");
            return (
              <li key={n.id} className="relative flex gap-3 pb-4 last:pb-0">
                <span className={`relative z-10 mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ring-4 ring-surface ${g.length > 1 ? "bg-surface-high text-ink" : k.c}`}>
                  {n.actor === "cliente" ? "C" : n.actor === "enfermeria" ? "E" : "A"}
                </span>
                <div className={`min-w-0 flex-1 rounded-lg px-3 py-2 ${nueva ? "bg-surface-low ring-1 ring-line" : ""}`}>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {g.length === 1 && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${k.c}`}>{k.t}</span>}
                    {n.cedula ? (
                      <button className="text-left text-sm font-semibold underline decoration-line underline-offset-4" onClick={() => abrirFicha(n.cedula!)}>{nombreBonito(n.nombre ?? n.cedula)}</button>
                    ) : g.length > 1 && <span className="text-sm font-semibold">{nombreBonito(n.nombre ?? "")}</span>}
                    {nueva && <span className="rounded bg-ink px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white">Nuevo</span>}
                    <span className="ml-auto text-xs text-muted">{cuando(n.creado)} · {n.actor}</span>
                  </div>
                  {g.length === 1 ? (
                    n.detalle && <p className="mt-0.5 text-sm text-muted">{textoNovedad(n)}</p>
                  ) : (
                    <ul className="mt-1.5 space-y-1 border-l-2 border-line pl-3">
                      {[...g].reverse().map((x) => (
                        <li key={x.id} className="text-sm text-muted">
                          <span className="font-semibold text-ink">{(ACCION_TXT[x.accion]?.t ?? x.accion)}</span>{x.detalle ? `: ${textoNovedad(x)}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function Horarios() {
  const hoy = hoyStr();
  const [lista, setLista] = useState<Excepcion[] | null>(null);
  const [fecha, setFecha] = useState("");
  const [todoDia, setTodoDia] = useState(true);
  const [horas, setHoras] = useState<number[]>([]);
  const [cupo, setCupo] = useState(0);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api<Excepcion[]>(A, "listExcepciones").then(setLista); }, []);
  const toggle = (h: number) => setHoras((hs) => (hs.includes(h) ? hs.filter((x) => x !== h) : [...hs, h]));

  const porFecha = new Map<string, Excepcion[]>();
  lista?.forEach((e) => porFecha.set(e.fecha, [...(porFecha.get(e.fecha) ?? []), e]));

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <MesHorarios porFecha={porFecha} elegida={fecha} onElegir={setFecha} />
      <div>
      <form className="card space-y-3 p-4" onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        try {
          setLista(await api<Excepcion[]>(A, "crearExcepcion", { fecha, todoDia, horas, cupo, motivo }));
          setFecha(""); setMotivo(""); setHoras([]); setCupo(0); setTodoDia(true);
        } catch (err) { setError((err as Error).message); }
      }}>
        <p className="text-lg font-semibold">Cambiar horario de un día</p>
        <p className="text-sm text-muted">Cierra un día completo, solo unas horas, o cambia el cupo (ej. de 3 a 1 si falta una terapeuta). Las horas de los sábados se abren y cierran más fácil en la Agenda. Si eliges “Todo el día”, solo baja el cupo: las 12:00, 13:00 y 17:00 nunca pasan de 2. También puedes tocar un día en el calendario.</p>
        <input type="date" className="field" min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setTodoDia(true)} className={`rounded-lg border py-2.5 text-sm ${todoDia ? "border-brand bg-brand text-white" : "border-line"}`}>Todo el día</button>
          <button type="button" onClick={() => setTodoDia(false)} className={`rounded-lg border py-2.5 text-sm ${!todoDia ? "border-brand bg-brand text-white" : "border-line"}`}>Solo algunas horas</button>
        </div>
        {!todoDia && <ChipsHoras horas={horas} toggle={toggle} />}
        <div>
          <label className="label" htmlFor="cu">Personas permitidas</label>
          <select id="cu" className="field" value={cupo} onChange={(e) => setCupo(Number(e.target.value))}>
            <option value={0}>0 — Cerrado</option>
            <option value={1}>1 persona</option>
            <option value={2}>2 personas</option>
            <option value={3}>3 personas</option>
            <option value={4}>4 personas</option>
          </select>
        </div>
        <input className="field" placeholder="Motivo (opcional), ej. Feriado, falta una terapeuta" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full">Guardar cambio de horario</button>
        <p className="text-xs text-muted">Las citas que ya existen no se cancelan solas: revisa la Agenda de ese día y muévelas si hace falta.</p>
      </form>
      <div className="mt-3 space-y-2">
        {[...porFecha.entries()].map(([f, exs]) => (
          <div key={f} className="card p-3">
            <p className="font-medium">{fechaLarga(f)}</p>
            <ul className="mt-1 space-y-1">
              {exs.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {e.hora === null ? "Todo el día" : rangoHora(e.hora)}: <b>{e.cupo === 0 ? "cerrado" : `${e.cupo} ${e.cupo === 1 ? "persona" : "personas"}`}</b>
                    {e.motivo && <span className="text-muted"> · {e.motivo}</span>}
                  </span>
                  <button className="text-xs text-danger underline" onClick={async () => setLista(await api<Excepcion[]>(A, "borrarExcepcion", { id: e.id }))}>Quitar</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}

function MesHorarios({ porFecha, elegida, onElegir }: { porFecha: Map<string, Excepcion[]>; elegida: string; onElegir: (f: string) => void }) {
  const hoy = hoyStr();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [y, m] = mes.split("-").map(Number);
  const dia1 = `${mes}-01`;
  const enMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const vacias = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const celdas: (string | null)[] = [...Array(vacias).fill(null), ...Array.from({ length: enMes }, (_, i) => sumarDias(dia1, i))];
  const nombreMes = new Intl.DateTimeFormat("es-EC", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
  const delMes = [...porFecha.entries()].filter(([f]) => f.startsWith(mes));
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-lg font-semibold first-letter:uppercase">{nombreMes}</p>
        <div className="flex">
          <button className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-surface-high" onClick={() => setMes(sumarDias(dia1, -1).slice(0, 7))} aria-label="Mes anterior">‹</button>
          <button className="grid h-9 w-9 place-items-center rounded-full text-lg hover:bg-surface-high" onClick={() => setMes(sumarDias(dia1, enMes).slice(0, 7))} aria-label="Mes siguiente">›</button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center">
        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d) => <span key={d} className="py-1 text-xs font-semibold text-muted">{d}</span>)}
        {celdas.map((f, i) => {
          if (!f) return <span key={`v${i}`} />;
          const exs = porFecha.get(f) ?? [];
          const cerrado = exs.some((e) => e.hora === null && e.cupo === 0);
          const parcial = !cerrado && exs.length > 0;
          const finde = DIAS_CERRADOS.includes(new Date(Date.UTC(y, m - 1, Number(f.slice(8)))).getUTCDay());
          const pasado = f < hoy;
          return (
            <button key={f} type="button" disabled={pasado} title={exs.map((e) => e.motivo).filter(Boolean).join(" · ") || undefined}
              onClick={() => onElegir(f)}
              className={`relative mx-auto grid aspect-square w-full max-w-11 place-items-center rounded-lg text-sm tabular-nums ${
                f === elegida ? "ring-2 ring-onyx" : ""} ${
                cerrado ? "bg-danger-soft font-semibold text-danger" : parcial ? "bg-ink/10 font-semibold text-ink" : finde ? "text-muted/50" : "hover:bg-surface-high"
              } ${pasado ? "opacity-35" : ""} ${f === hoy ? "font-bold underline" : ""}`}>
              {Number(f.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-danger-soft ring-1 ring-danger/40" />Cerrado / feriado</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-ink/15" />Horas o cupo cambiados</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm border border-line" />Fin de semana</span>
      </div>
      {delMes.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
          {delMes.map(([f, exs]) => (
            <li key={f} className="flex gap-2"><b className="w-8 shrink-0 tabular-nums">{Number(f.slice(8))}</b><span className="text-muted">{exs.map((e) => e.motivo || (e.cupo === 0 ? "Cerrado" : `${e.cupo} personas`)).join(" · ")}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Ajustes() {
  const [c, setC] = useState<ConfigAdmin | null>(null);
  const [ind, setInd] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  const [qrT, setQrT] = useState(0);

  useEffect(() => {
    api<ConfigAdmin>(A, "getConfigAdmin").then((r) => { setC(r); setInd(r.indicaciones.join("\n")); });
  }, []);
  if (!c) return <p className="text-sm text-muted">Cargando…</p>;
  const set = (k: keyof ConfigAdmin) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setC({ ...c, [k]: e.target.value });
  const listo = (t: string) => { setMsg(t); olvidarConfig(); setTimeout(() => setMsg(""), 2500); };

  return (
    <div className="space-y-3">
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        setError("");
        try {
          const r = await api<ConfigAdmin>(A, "updateConfig", { ...c, indicaciones: ind.split("\n") });
          setC(r); listo("Ajustes guardados");
        } catch (err) { setError((err as Error).message); }
      }}>
        <section className="card space-y-3 p-4">
        <Bloque icono="centro" titulo="Datos del centro" texto="Los ve la clienta al reservar y en Mi cita." />
        <div><label className="label" htmlFor="a1">Nombre del centro</label><input id="a1" className="field" value={c.nombre_centro} onChange={set("nombre_centro")} /></div>
        <div><label className="label" htmlFor="a2">Dirección</label><input id="a2" className="field" value={c.direccion} onChange={set("direccion")} /></div>
        <div><label className="label" htmlFor="a3">Piso / consultorio</label><input id="a3" className="field" value={c.piso} onChange={set("piso")} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label" htmlFor="a4">WhatsApp del centro</label><input id="a4" className="field" value={c.whatsapp} onChange={set("whatsapp")} /></div>
          <div><label className="label" htmlFor="a5">Link de Google Maps</label><input id="a5" className="field" value={c.mapa} onChange={set("mapa")} placeholder="Opcional" /></div>
        </div>
        </section>
        <section className="card space-y-3 p-4">
        <Bloque icono="mensajes" titulo="Indicaciones y mensajes" texto="Lo que se muestra al confirmar la cita." />
        <div><label className="label" htmlFor="a6">Indicaciones antes de llegar <span className="font-normal text-muted">(una por línea)</span></label>
          <textarea id="a6" rows={5} className="field" value={ind} onChange={(e) => setInd(e.target.value)} /></div>
        <div><label className="label" htmlFor="a7">Mensaje si falta menos de 1 hora y no hay QR</label>
          <textarea id="a7" rows={2} className="field" value={c.mensaje_sin_qr} onChange={set("mensaje_sin_qr")} />
          <p className="mt-1 text-xs text-muted">Antes de eso se le pide que revise su QR un día o una hora antes, sin botón de WhatsApp.</p></div>

        </section>
        <section className="card space-y-3 p-4">
        <Bloque icono="reglas" titulo="Reglas de reserva" texto="Cómo pueden reservar, cambiar y cancelar las clientas." />
        <div>
          <label className="label" htmlFor="a8">El cliente puede cambiar o cancelar hasta</label>
          <select id="a8" className="field" value={c.horas_min_cambio} onChange={(e) => setC({ ...c, horas_min_cambio: Number(e.target.value) })}>
            {[1, 2, 3, 4, 6, 12, 24].map((n) => <option key={n} value={n}>{n} {n === 1 ? "hora" : "horas"} antes</option>)}
          </select>
        </div>
        <Interruptor on={c.permitir_mismo_dia} onChange={(v) => setC({ ...c, permitir_mismo_dia: v })}
          titulo="Permitir 2 citas el mismo día" texto="Si está apagado, cada cédula puede tener solo 1 cita por día." />
        <Interruptor on={c.no_asistio_descuenta} onChange={(v) => setC({ ...c, no_asistio_descuenta: v })}
          titulo="Si no asiste, se descuenta la sesión" texto="Si está apagado, un “No asistió” no se resta del paquete." />
        <div>
          <label className="label" htmlFor="a9">Garantía de drenajes: faltas que se perdonan</label>
          <select id="a9" className="field" value={c.faltas_perdonadas} onChange={(e) => setC({ ...c, faltas_perdonadas: Number(e.target.value) })}>
            {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n === 0 ? "Ninguna: a la primera falta pierde la garantía" : `${n} ${n === 1 ? "falta" : "faltas"}: a la ${n + 1}.ª pierde la garantía`}</option>)}
          </select>
          <p className="mt-1 text-xs text-muted">Las faltas marcadas como justificadas no cuentan.</p>
        </div>
        <div>
          <label className="label" htmlFor="a11">Al completar el paquete</label>
          <select id="a11" className="field" value={c.paquete_auto} onChange={(e) => setC({ ...c, paquete_auto: Number(e.target.value) })}>
            {[...new Set([0, 5, 10, 12, 15, 20, c.paquete_auto])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n === 0 ? "Sin control: puede seguir reservando" : `Debe comprar otro de ${n} drenajes`}</option>)}
          </select>
          <p className="mt-1 text-xs text-muted">Si una clienta completó su paquete y reserva otra vez, la hora queda apartada y te avisa. Al aprobar la compra, su paquete nuevo se crea solo, con pago pendiente.</p>
        </div>
        <div>
          <label className="label" htmlFor="a10">Control de faltas: pedir tu aprobación para reservar</label>
          <select id="a10" className="field" value={c.faltas_para_aprobar} onChange={(e) => setC({ ...c, faltas_para_aprobar: Number(e.target.value) })}>
            {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? "Nunca: todas reservan directo" : `Desde ${n} ${n === 1 ? "falta" : "faltas"} en los últimos 3 meses`}</option>)}
          </select>
          <p className="mt-1 text-xs text-muted">La hora queda apartada hasta que apruebes o rechaces. No cuentan las faltas justificadas.</p>
        </div>
        </section>
        <div className="sticky bottom-3 z-10 rounded-xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur">
          {error && <p className="mb-2 text-sm text-danger">{error}</p>}
          <button className="btn-primary w-full">Guardar ajustes</button>
          {msg && <p className="mt-2 text-sm text-brand">✓ {msg}</p>}
        </div>
      </form>

      <div className="card space-y-3 p-4">
        <Bloque icono="qr" titulo="QR de respaldo" texto={c.tiene_qr_respaldo ? "Cargado" : "Falta subir"} alerta={!c.tiene_qr_respaldo} />
        <p className="text-sm text-muted">Si olvidas subir el QR de una hora, el cliente verá este. Si tampoco hay respaldo, se le pide que lo revise un día o una hora antes; el botón de WhatsApp solo sale en la última hora.</p>
        {c.tiene_qr_respaldo && !preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/admin/qr?respaldo=1&t=${qrT}`} alt="QR de respaldo" className="mx-auto w-40 rounded-lg border border-line" />
        )}
        <SelectorImagen preview={preview} onFile={async (f) => {
          if (!f) return;
          setPreview(URL.createObjectURL(f));
          const img = await imagenABase64(f);
          const r = await api<ConfigAdmin>(A, "setQrRespaldo", img);
          setC({ ...c, tiene_qr_respaldo: r.tiene_qr_respaldo }); setQrT(Date.now()); listo("QR de respaldo guardado");
        }} texto={c.tiene_qr_respaldo ? "Toca para reemplazar el QR de respaldo" : "Toca para subir un QR de respaldo"} />
        {c.tiene_qr_respaldo && (
          <button className="btn-danger w-full" onClick={async () => {
            if (!confirm("¿Quitar el QR de respaldo?")) return;
            await api(A, "setQrRespaldo", {}); setPreview(""); setC({ ...c, tiene_qr_respaldo: false }); listo("QR de respaldo quitado");
          }}>Quitar QR de respaldo</button>
        )}
      </div>
      <ClaveEnfermeria activa={Boolean(c.enfermeria_activa)} onCambio={(v) => { setC({ ...c, enfermeria_activa: v }); listo(v ? "Clave de enfermería guardada" : "Panel de enfermería apagado"); }} />
    </div>
  );
}

function ClaveEnfermeria({ activa, onCambio }: { activa: boolean; onCambio: (v: boolean) => void }) {
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const enlace = typeof location !== "undefined" ? `${location.origin}/enfermeria` : "/enfermeria";
  return (
    <div className="card space-y-3 p-4">
      <Bloque icono="enfermeria" titulo="Panel de enfermería" texto={activa ? "Activo" : "Apagado (sin clave)"} alerta={!activa} />
      <p className="text-sm text-muted">Las enfermeras entran en <a className="font-medium text-ink underline" href="/enfermeria" target="_blank">{enlace}</a> con su propia clave. Solo ven los nombres de cada hora, marcan si vino o no vino y ven la garantía. No pueden editar nada más.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input type="text" autoComplete="off" className="field flex-1" placeholder={activa ? "Nueva clave (para cambiarla)" : "Clave para las enfermeras (mín. 6)"} value={clave} onChange={(e) => setClave(e.target.value)} />
        <button className="btn-primary px-5" onClick={async () => {
          try { await api(A, "setClaveEnfermeria", { clave }); setClave(""); setError(""); onCambio(true); } catch (e) { setError((e as Error).message); }
        }} disabled={clave.length < 6}>{activa ? "Cambiar clave" : "Activar"}</button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {activa && <button className="text-xs text-danger underline" onClick={async () => {
        if (!confirm("¿Apagar el panel de enfermería? Nadie podrá entrar hasta que pongas una clave nueva.")) return;
        await api(A, "setClaveEnfermeria", { clave: "" }); onCambio(false);
      }}>Apagar panel de enfermería</button>}
    </div>
  );
}

function Interruptor({ on, onChange, titulo, texto }: { on: boolean; onChange: (v: boolean) => void; titulo: string; texto: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 rounded-lg border border-line p-3 text-left">
      <span><span className="block text-sm font-medium">{titulo}</span><span className="block text-xs text-muted">{texto}</span></span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-brand" : "bg-line"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${on ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

function ElegirCupo({ actual, hora, onElegir }: { actual: number; hora: string; onElegir: (n: number) => void }) {
  return (
    <div role="group" aria-label={`Horario de las ${hora}`} className="flex flex-wrap items-center gap-1.5 sm:col-span-3">
      {actual > 0 && <button onClick={() => onElegir(0)} className="min-h-11 rounded-lg bg-onyx px-3 text-xs font-semibold text-white">Cerrar esta hora</button>}
      <span className="text-xs text-muted max-sm:w-full">{actual > 0 ? "o dejar para cuántas personas" : "Abrir para cuántas personas"}</span>
      {[1, 2, 3, 4].map((n) => (
        <button key={n} onClick={() => onElegir(n)} disabled={n === actual} aria-label={`${n} ${n === 1 ? "persona" : "personas"}`}
          className={`min-h-11 min-w-11 rounded-lg border text-sm font-semibold tabular-nums ${n === actual ? "border-ink bg-surface-high" : "border-line bg-surface hover:border-ink"}`}>{n}</button>
      ))}
    </div>
  );
}

function ChipsHoras({ horas, toggle, marcadas = [], marcaTxt = "", lista = HORAS }: { horas: number[]; toggle: (h: number) => void; marcadas?: number[]; marcaTxt?: string; lista?: number[] }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {lista.map((h) => (
        <button key={h} type="button" onClick={() => toggle(h)}
          className={`rounded-lg border px-2 py-2 text-xs ${horas.includes(h) ? "border-brand bg-brand text-white" : "border-line bg-surface"}`}>
          {rangoHora(h)}
          {marcadas.includes(h) && !horas.includes(h) && <span className="block text-[10px] text-brand">{marcaTxt}</span>}
        </button>
      ))}
    </div>
  );
}

function SelectorImagen({ preview, onFile, texto = "Toca para elegir la foto o captura del QR" }: { preview: string; onFile: (f: File | null) => void; texto?: string }) {
  return (
    <label className="block cursor-pointer rounded-lg border-2 border-dashed border-line p-4 text-center hover:border-brand/40">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="mx-auto max-h-48 rounded" />
      ) : (
        <span className="text-sm text-muted">{texto}</span>
      )}
      <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function Modal({ titulo, children, onClose }: { titulo: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" onClick={onClose}>
      <div className="aparecer max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-surface p-5 max-sm:pb-28 sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-lg font-semibold">{titulo}</p>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-surface-high text-muted" aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const BLOQUE_TXT: Record<string, string> = { confirmada: "Por llegar", completada: "✓ Asistió", no_asistio: "✕ No vino" };

function BloqueCita({ r, falta, onClick }: { r: Cita; falta: boolean; onClick: () => void }) {
  const [caja, txt] = r.estado === "completada" ? ["border-ok-line bg-ok-soft", "font-semibold text-ok"]
    : r.estado === "no_asistio" ? ["border-danger/20 bg-danger-soft", "font-semibold text-danger"]
    : falta || (r.por_aprobar && r.estado === "confirmada") ? ["border-[#ecd9a6] bg-[#fdf5e2]", "font-semibold text-[#7a5d05]"] : ["border-line bg-surface", "text-muted"];
  return (
    <button onClick={onClick} className={`flex min-h-16 min-w-0 flex-col rounded-lg border px-3 py-2 text-left transition-colors hover:border-ink/40 ${caja}`}>
      <span className="w-full break-words text-[13px] font-semibold leading-snug">{nombreBonito(r.nombre)}</span>
      <span className="w-full break-words text-xs tabular-nums text-muted">
        {drenaje(r, true) || r.cirugia || "Sin paquete"}
      </span>
      <span className={`text-xs ${txt}`}>
        {falta ? "Falta marcar" : r.por_aprobar && r.estado === "confirmada" ? "Espera aprobación" : BLOQUE_TXT[r.estado]}{r.sobrecupo ? ", sobrecupo" : ""}{r.notas === "Primera sesión" ? ", primera vez" : ""}
      </span>
    </button>
  );
}

function Bloque({ icono, titulo, texto, alerta = false }: { icono: string; titulo: string; texto: string; alerta?: boolean }) {
  const d: Record<string, string> = {
    centro: "M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    mensajes: "M4 5h16v11H8l-4 4V5ZM8 9h8M8 12h5",
    reglas: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
    qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2",
    enfermeria: "M12 21a8 8 0 0 0 8-8V6l-8-3-8 3v7a8 8 0 0 0 8 8ZM12 8v6M9 11h6",
  };
  return (
    <div className="flex items-center gap-3 border-b border-line pb-3">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-muted">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d[icono]} /></svg>
      </span>
      <div className="min-w-0">
        <p className="text-base font-semibold leading-tight">{titulo}</p>
        <p className={`text-xs ${alerta ? "font-semibold text-danger" : "text-muted"}`}>{texto}</p>
      </div>
    </div>
  );
}
