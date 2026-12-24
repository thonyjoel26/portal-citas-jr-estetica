"use client";
import { useEffect, useState } from "react";
import SlotPicker, { type Slot } from "@/components/SlotPicker";
import QrBox from "@/components/QrBox";
import EsperaAprobacion from "@/components/EsperaAprobacion";
import { api } from "@/lib/client";
import { fechaLarga, rangoHora, hoyStr, horasHasta } from "@/lib/config";
import { drenaje } from "@/lib/drenaje";
import { useConfig } from "@/lib/useConfig";
import { CentroInfo, Indicaciones, useWaCentro } from "@/components/Centro";

interface Cita { id: string; fecha: string; hora: number; nombre: string; trat_total: number | null; trat_usadas: number | null; trat_numero: number | null; trat_orden: number | null; trat_previos: number | null; por_aprobar: boolean; por_comprar: boolean; compra_numero: number | null; compra_paquete: number | null }

const termino = (c: Cita) => horasHasta(c.fecha, c.hora) <= -1;

export default function MiCita() {
  const [cedula, setCedula] = useState("");
  const [ultimos4, setUltimos4] = useState("");
  const [citas, setCitas] = useState<Cita[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setCitas((l) => (l?.some(termino) ? l.filter((c) => !termino(c)) : l)), 20000);
    return () => clearInterval(t);
  }, []);

  async function buscar(e?: React.FormEvent) {
    e?.preventDefault();
    setError("");
    setCargando(true);
    try {
      setCitas(await api<Cita[]>("/api/public", "find", { cedula, ultimos4 }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <form onSubmit={buscar} className="flex flex-col gap-4 rounded-2xl bg-surface-low p-4">
        <div>
          <label className="label" htmlFor="ced">Cédula, pasaporte o documento</label>
          <input id="ced" className="field font-mono tabular-nums" autoCapitalize="characters" autoComplete="off" value={cedula} onChange={(e) => setCedula(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="u4">Últimos 4 dígitos de tu celular</label>
          <input id="u4" className="field font-mono tracking-[0.3em] tabular-nums" inputMode="numeric" maxLength={4} value={ultimos4}
            onChange={(e) => setUltimos4(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" required />
          <p className="mt-1 text-xs text-muted">Así protegemos tu cita: nadie más puede verla ni cambiarla.</p>
        </div>
        <button className="btn-primary w-full" disabled={cargando}>{cargando ? "Buscando…" : "Buscar mi cita"}</button>
      </form>

      {error && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
      {aviso && <p className="aparecer rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand">{aviso}</p>}

      {citas && citas.length === 0 && (
        <p className="card p-4 text-sm text-muted">No encontramos citas próximas con esos datos. Revisa que el documento y el celular sean los mismos que usaste al reservar.</p>
      )}
      {citas && citas.length > 1 && (
        <p className="text-sm font-semibold">Tienes {citas.length} citas. Cada una tiene su propio QR.</p>
      )}
      {citas?.map((c, i) => i === 0 || abierta === c.id ? (
        <CitaCard key={c.id} cita={c} cedula={cedula} ultimos4={ultimos4} proxima={i === 0}
          onCambio={(msg) => { setAviso(msg); setAbierta(null); buscar(); }} />
      ) : (
        <button key={c.id} type="button" onClick={() => setAbierta(c.id)} aria-expanded={false}
          className="card flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:border-onyx">
          <span className="min-w-0">
            <span className="block font-semibold">{fechaLarga(c.fecha)}</span>
            <span className="block text-sm tabular-nums text-muted">{rangoHora(c.hora)}</span>
            {drenaje(c) && <span className="block text-sm text-muted">{drenaje(c)}</span>}
            {c.por_aprobar && <span className="block text-sm text-gold-deep">Espera aprobación</span>}
          </span>
          <span className="shrink-0 text-sm font-semibold text-gold-deep underline underline-offset-4">Ver cita</span>
        </button>
      ))}
    </div>
  );
}

function CitaCard({ cita, cedula, ultimos4, proxima, onCambio }: {
  cita: Cita; proxima: boolean; cedula: string; ultimos4: string; onCambio: (msg: string) => void;
}) {
  const config = useConfig();
  const waCentro = useWaCentro();
  const minCambio = config?.horas_min_cambio ?? 2;
  const [modo, setModo] = useState<"ver" | "cambiar" | "cancelar">("ver");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const esHoy = cita.fecha === hoyStr();
  const faltan = horasHasta(cita.fecha, cita.hora);
  const sinCambios = faltan < minCambio;
  const msgWa = `Hola, soy ${cita.nombre}. Tengo cita el ${fechaLarga(cita.fecha).toLowerCase()}, de ${rangoHora(cita.hora)}, y necesito `;

  async function hacer(action: "reschedule" | "cancel") {
    setError("");
    setOcupado(true);
    try {
      await api("/api/public", action, { id: cita.id, cedula, ultimos4, ...(slot ?? {}) });
      onCambio(action === "cancel" ? "Tu cita fue cancelada." : `Listo, tu cita ahora es el ${fechaLarga(slot!.fecha).toLowerCase()}, ${rangoHora(slot!.hora)}.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <article className="aparecer card p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-brand">{cita.por_aprobar ? "Espera aprobación" : esHoy ? "Tu cita es hoy" : proxima ? "Tu próxima cita" : "Otra de tus citas"}</span>
          <h2 className="font-display text-xl font-bold leading-[26px]">{fechaLarga(cita.fecha)}</h2>
          <p className="font-mono text-sm tabular-nums text-muted">{rangoHora(cita.hora)} · {cita.nombre}</p>
          {drenaje(cita) ? (
            <p className="text-sm font-semibold text-gold-deep">
              {drenaje(cita)}
              {!cita.por_comprar && (cita.trat_orden ?? 1) < 2 && <span className="font-normal text-muted"> · llevas {cita.trat_usadas ?? 0}</span>}
            </p>
          ) : null}
        </div>
        <svg aria-hidden width="30" height="30" viewBox="0 0 24 24" className="shrink-0 text-brand"><path fill="currentColor" d="m12 1.8 2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 22.2l-2.6-1.9-3.2.1-1-3-2.6-1.9 1-3-1-3 2.6-1.9 1-3 3.2.1Z" /><path d="m8 12.2 2.8 2.8L16 9.6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </header>

      {modo === "ver" && (
        <>
          <div className="mt-4">{cita.por_aprobar ? <EsperaAprobacion compra={cita.por_comprar && cita.compra_numero ? { numero: cita.compra_numero, paquete: cita.compra_paquete } : null} /> : <QrBox id={cita.id} fecha={cita.fecha} hora={cita.hora} />}</div>
          {sinCambios ? (
            <div className="mt-4 rounded-xl bg-accent-soft p-4">
              <p className="text-sm font-medium">
                {faltan > 0 ? `Faltan menos de ${minCambio} horas para tu cita.` : "Tu cita ya empezó."}
              </p>
              <p className="mt-1 text-sm">Ya no se puede cambiar ni cancelar desde la web. Si no puedes venir o vas a llegar tarde, avísanos por WhatsApp.</p>
              <a className="btn-wa mt-3 w-full" href={waCentro(msgWa)} target="_blank" rel="noreferrer">Escribir al centro por WhatsApp</a>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button className="btn-ghost" onClick={() => setModo("cambiar")}>Cambiar hora</button>
              <button className="btn-danger" onClick={() => setModo("cancelar")}>Cancelar cita</button>
            </div>
          )}
          <details className="mt-4 group">
            <summary className="cursor-pointer text-sm text-brand underline">Indicaciones y cómo llegar</summary>
            <div className="mt-3 space-y-3"><Indicaciones /><CentroInfo compacto /></div>
          </details>
        </>
      )}

      {modo === "cambiar" && (
        <div className="mt-4">
          <SlotPicker value={slot} onChange={setSlot} actual={{ fecha: cita.fecha, hora: cita.hora }} />
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => { setModo("ver"); setSlot(null); setError(""); }}>Volver</button>
            <button className="btn-primary" disabled={!slot || ocupado} onClick={() => hacer("reschedule")}>
              {ocupado ? "Guardando…" : "Confirmar cambio"}
            </button>
          </div>
        </div>
      )}

      {modo === "cancelar" && (
        <div className="mt-4 rounded-xl bg-danger-soft p-4">
          <p className="text-sm">¿Seguro que quieres cancelar esta cita? El cupo quedará libre para otra persona.</p>
          {error && <p className="mt-2 text-sm text-danger">{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn-ghost" onClick={() => { setModo("ver"); setError(""); }}>No, volver</button>
            <button className="btn bg-danger text-white" disabled={ocupado} onClick={() => hacer("cancel")}>
              {ocupado ? "Cancelando…" : "Sí, cancelar"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
