"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Slot } from "@/components/SlotPicker";
import Calendario from "@/components/Calendario";
import TusCitas from "@/components/TusCitas";
import EsperaAprobacion from "@/components/EsperaAprobacion";
import QrBox from "@/components/QrBox";
import { CentroInfo, Indicaciones } from "@/components/Centro";
import CampoTelefono from "@/components/CampoTelefono";
import { api, cedulaValida } from "@/lib/client";
import { PASAPORTE, pistaDocumento, revisarDocumento } from "@/lib/documento";
import { FRECUENTES, PAISES, telefonoValido } from "@/lib/telefono";
import { drenaje } from "@/lib/drenaje";
import { diaSemana, fechaLarga, rangoHora, MAX_CITAS_RESERVA, PROCEDIMIENTOS } from "@/lib/config";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaCorta = (f: string) => `${DIAS[diaSemana(f)]} ${Number(f.slice(8))} ${MESES[Number(f.slice(5, 7)) - 1]}`;

interface Confirmada { id: string; fecha: string; hora: number; nombre: string; trat_total: number | null; trat_numero: number | null; trat_orden: number | null; trat_previos: number | null; por_aprobar: boolean; por_comprar: boolean; compra_numero: number | null; compra_paquete: number | null }
type Respuesta = { citas: Confirmada[] } | { conflicto: Slot & { motivo: string } };
interface Paquete { total: number; usadas: number; agendadas: number; nuevo: number; libres: number; hechos: number }

function textoPaquete(p: Paquete, n: number) {
  const ini = p.hechos + 1;
  const dentro = p.nuevo > 0 ? Math.min(n, p.libres) : n;
  if (!dentro) return "";
  if (dentro > 1) return `Estas serían de la número ${ini} a la ${ini + dentro - 1}.`;
  return n > 1 ? `La primera sería la número ${ini}.` : `Esta sería la número ${ini}.`;
}
function avisoCompra(p: Paquete, n: number) {
  if (p.nuevo <= 0 || n <= p.libres) return "";
  const desde = p.hechos + p.libres + 1;
  return `${p.libres ? `Tu paquete de ${p.total} drenajes se completa con esta reserva.` : `Tu paquete de ${p.total} drenajes ya está completo.`} Desde el drenaje ${desde} tienes que comprar otro paquete. Puedes apartar la hora ahora, y la cita se confirma cuando el centro apruebe tu compra.`;
}

export default function Reservar() {
  const [slot, setSlot] = useState<Slot | null>(null);
  const [guardadas, setGuardadas] = useState<Slot[]>([]);
  const [inicio, setInicio] = useState<string>();
  const [paso, setPaso] = useState<1 | 2>(1);
  const [form, setForm] = useState({ nombre: "", cedula: "", telefono: "", cirugia: "" });
  const [primera, setPrimera] = useState(false);
  const [acepto, setAcepto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState<Confirmada[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [extranjera, setExtranjera] = useState(false);
  const [docPais, setDocPais] = useState("");
  const [docTipo, setDocTipo] = useState("nacional");
  const [docConfirmado, setDocConfirmado] = useState("");
  const docRev = revisarDocumento(form.cedula, docPais, docTipo, cedulaValida);
  const docOk = extranjera ? docRev.ok && (!docRev.dudoso || docConfirmado === form.cedula) : /^\d{10}$/.test(form.cedula.trim()) && cedulaValida(form.cedula);
  const telOk = telefonoValido(form.telefono);
  const [reconocido, setReconocido] = useState(false);
  const [paquete, setPaquete] = useState<Paquete | null>(null);

  useEffect(() => {
    if (!docOk || !telOk) return;
    let vivo = true;
    const t = setTimeout(() => {
      api<{ nombre: string; cirugia: string; paquete: Paquete | null } | null>("/api/public", "recordarme", { cedula: form.cedula, telefono: form.telefono })
        .then((r) => {
          if (!vivo) return;
          if (!r) { setPaquete(null); return; }
          setForm((f) => ({ ...f, nombre: f.nombre.trim() ? f.nombre : r.nombre, cirugia: f.cirugia.trim() ? f.cirugia : r.cirugia }));
          setReconocido(true);
          setPaquete(r.paquete);
        })
        .catch(() => {});
    }, 400);
    return () => { vivo = false; clearTimeout(t); };
  }, [form.cedula, form.telefono, docOk, telOk]);

  const pq = reconocido && docOk && telOk ? paquete : null;

  const citas = [...guardadas, ...(slot ? [slot] : [])].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const varias = citas.length > 1;

  function agregarOtro() {
    if (!slot) return;
    setGuardadas([...guardadas, slot]);
    setInicio(slot.fecha);
    setSlot(null);
    arriba();
  }
  function quitar(s: Slot) {
    setError("");
    if (slot?.fecha === s.fecha) setSlot(null);
    setGuardadas(guardadas.filter((x) => x.fecha !== s.fecha));
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const arriba = () => setTimeout(() => document.getElementById("reserva")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!citas.length) return setError("Elige un día y una hora.");
    if (paso === 1) { setPaso(2); arriba(); return; }
    if (form.nombre.trim().length < 3 || (!extranjera && form.nombre.trim().split(/\s+/).length < 2)) return setError("Escribe tu nombre y apellido.");
    if (!docOk) return setError(extranjera ? !docPais ? "Elige el país de tu documento."
      : docRev.dudoso ? "Confirma que tu documento es de otro país."
      : `Ese número no corresponde a ${docTipo === PASAPORTE ? "un pasaporte" : `un documento de ${docPais}`}. Debe ser: ${pistaDocumento(docPais, docTipo)}.${docTipo === PASAPORTE ? "" : " También puedes usar tu pasaporte."}` : "Revisa tu número de cédula. Si tu documento es de otro país, elige \"Pasaporte u otro\".");
    if (!telOk) return setError(form.telefono.startsWith("+") ? "Revisa tu número de celular." : "Revisa tu número de celular. Si es de otro país, elige primero la extensión.");
    if (!acepto) return setError("Para reservar debes aceptar el uso de tus datos.");
    setEnviando(true);
    try {
      const r = await api<Respuesta>("/api/public", "createVarias", {
        ...form, ...(extranjera ? { doc_pais: docPais, doc_tipo: docTipo } : {}), citas, notas: primera ? "Primera sesión" : "", acepto,
      });
      if ("conflicto" in r) {
        const c = r.conflicto;
        setError(varias ? `${fechaLarga(c.fecha)}, ${rangoHora(c.hora)}: ${c.motivo} Todavía no se reservó ninguna; las demás siguen en tu lista.` : c.motivo);
        setGuardadas(citas.filter((x) => x.fecha !== c.fecha));
        setSlot(null);
        setInicio(c.fecha);
        setPaso(1);
        setPickerKey((k) => k + 1);
        setTimeout(() => document.getElementById("aviso")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
        return;
      }
      setOk(r.citas);
      setAbierta(r.citas.find((c) => !c.por_aprobar)?.id ?? null);
      arriba();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (ok) {
    const pend = ok.filter((c) => c.por_aprobar);
    const espera = pend.length === ok.length;
    const compra = pend.find((c) => c.por_comprar);
    return (
      <div id="reserva" className="scroll-mt-32">
      <Pasos paso={3} />
      <div className="aparecer mx-auto mt-6 max-w-xl card p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-brand text-lg text-white">{espera ? "…" : "✓"}</span>
          <div>
            <p className="font-display text-xl font-bold">{espera ? "Reserva recibida" : ok.length > 1 ? pend.length ? `${ok.length - pend.length} de ${ok.length} citas confirmadas` : `¡${ok.length} citas confirmadas!` : "¡Cita confirmada!"}</p>
            <p className="text-muted text-sm">{ok[0].nombre}</p>
          </div>
        </div>
        {pend.length > 0 && <div className="mt-4"><EsperaAprobacion varias={pend.length > 1} compra={compra?.compra_numero ? { numero: compra.compra_numero, paquete: compra.compra_paquete } : null} /></div>}
        {!espera && ok.length > 1 && <p className="mt-4 text-sm text-muted">Cada cita tiene su propio QR. Siempre puedes verlos en Mi cita.</p>}
        {ok.map((c) => (
          <div key={c.id} className="mt-4">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-low px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{fechaLarga(c.fecha)}</p>
                <p className="font-mono tabular-nums text-muted">{rangoHora(c.hora)}</p>
                {drenaje(c) && <p className="mt-1 text-sm font-semibold text-gold-deep">{drenaje(c)}</p>}
                {c.por_aprobar && <p className="mt-1 text-sm text-muted">Espera aprobación</p>}
              </div>
              {!c.por_aprobar && ok.length > 1 && abierta !== c.id && (
                <button type="button" onClick={() => setAbierta(c.id)} className="min-h-11 shrink-0 text-sm font-semibold text-gold-deep underline underline-offset-4">Ver QR</button>
              )}
            </div>
            {!c.por_aprobar && abierta === c.id && <div className="mt-4"><QrBox id={c.id} fecha={c.fecha} hora={c.hora} /></div>}
          </div>
        ))}
        <div className="mt-4"><Indicaciones resaltar={primera} /></div>
        <div className="mt-4"><CentroInfo compacto /></div>
        <p className="mt-4 text-sm text-muted">
          Si necesitas cambiar la hora o cancelar, entra a <Link href="/mi-cita" className="text-brand underline">Mi cita</Link> con tu {extranjera ? "documento" : "cédula"} y los últimos 4 dígitos de tu celular.
        </p>
        <button className="btn-ghost mt-4 w-full" onClick={() => { setOk(null); setSlot(null); setGuardadas([]); setInicio(undefined); setPaso(1); setPrimera(false); setAcepto(false); setReconocido(false); setPaquete(null); setForm({ nombre: "", cedula: "", telefono: "", cirugia: "" }); }}>
          Hacer otra reserva
        </button>
      </div>
      </div>
    );
  }

  return (
    <form id="reserva" onSubmit={enviar} className="flex scroll-mt-32 flex-col gap-5">
      <Pasos paso={paso} />
      <div className="md:overflow-hidden md:rounded-3xl md:border md:border-line md:bg-surface">
      {paso === 1 && <Calendario key={pickerKey} value={slot} inicio={inicio} tomados={guardadas.map((x) => x.fecha)}
        onChange={(s) => { setSlot(s); setError(""); }} />}
      {paso === 1 && guardadas.length > 0 && (
        <div className="mt-5 md:mt-0 md:border-t md:border-line md:px-8 md:py-5"><TusCitas citas={citas} onQuitar={quitar} /></div>
      )}

      {paso === 2 && (
      <section className="aparecer mx-auto flex w-full max-w-xl flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:p-6 md:border-0 md:py-8">
        {varias && <TusCitas citas={citas} onQuitar={quitar} />}
        <h2 className="font-display text-xl font-bold">Tus datos</h2>
        <div>
          <div role="radiogroup" aria-label="Tipo de documento" className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-surface-low p-1">
            {([[false, "Cédula de Ecuador"], [true, "Pasaporte u otro"]] as const).map(([v, t]) => (
              <button key={t} type="button" role="radio" aria-checked={extranjera === v} onClick={() => setExtranjera(v)}
                className={`min-h-11 rounded-lg px-2 text-sm font-semibold transition-colors ${extranjera === v ? "bg-onyx text-white" : "text-muted hover:text-ink"}`}>{t}</button>
            ))}
          </div>
          {extranjera && (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div>
                <label className="label" htmlFor="docpais">País del documento</label>
                <select id="docpais" className="field" value={docPais} onChange={(e) => setDocPais(e.target.value)} required>
                  <option value="">Elige</option>
                  <optgroup label="Más usados">{FRECUENTES.filter((n) => n !== "Ecuador").map((n) => <option key={n}>{n}</option>)}</optgroup>
                  <optgroup label="Todos los países">{PAISES.filter(([, n]) => !FRECUENTES.includes(n) || n === "Ecuador").map(([, n]) => <option key={n}>{n}</option>)}</optgroup>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="doctipo">Tipo</label>
                <select id="doctipo" className="field" value={docTipo} onChange={(e) => setDocTipo(e.target.value)}>
                  <option value="nacional">Documento</option>
                  <option value={PASAPORTE}>Pasaporte</option>
                </select>
              </div>
            </div>
          )}
          <label className="label" htmlFor="cedula">{extranjera ? docTipo === PASAPORTE ? "Número de pasaporte" : "Número de documento" : "Cédula"}</label>
          <input id="cedula" key={extranjera ? "doc" : "ci"} className="field font-mono tabular-nums" inputMode={extranjera ? "text" : "numeric"} autoCapitalize="characters" autoComplete="off" value={form.cedula} onChange={set("cedula")} placeholder={extranjera ? "Letras y números, sin espacios" : "10 dígitos"} required />
          {extranjera && docPais && <p className="mt-1 text-xs text-muted">{docTipo === PASAPORTE ? "Pasaporte" : docPais}: {pistaDocumento(docPais, docTipo)}.</p>}
          {extranjera && docRev.dudoso && (
            <label role="status" className="mt-2 flex items-start gap-2.5 rounded-lg bg-accent-soft px-3 py-2.5 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={docConfirmado === form.cedula} onChange={(e) => setDocConfirmado(e.target.checked ? form.cedula : "")} />
              <span>Este número parece una cédula de Ecuador. Si lo es, elige &quot;Cédula de Ecuador&quot;. Si no, marca aquí: ya lo revisé y es de otro país.</span>
            </label>
          )}
        </div>
        <div>
          <label className="label" htmlFor="tel">Celular (WhatsApp)</label>
          <CampoTelefono id="tel" value={form.telefono} onChange={(telefono) => setForm({ ...form, telefono })} required />
          <p className="mt-1 text-xs text-muted">Para recordarte tu cita un día antes. Si es de otro país, elige su extensión.</p>
        </div>
        {reconocido && <p className="aparecer -mt-1 rounded-xl bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">✓ Te reconocimos: completamos tu nombre y cirugía. Puedes corregirlos si hace falta.</p>}
        <div>
          <label className="label" htmlFor="nombre">Nombre y apellido</label>
          <input id="nombre" className="field" autoComplete="name" value={form.nombre} onChange={set("nombre")} placeholder="Ej. María Fernanda López" required />
          <p className="mt-1 text-xs text-muted">Tal como aparece en tu documento</p>
        </div>
        <div>
          <label className="label" htmlFor="cirugia">Cirugía <span className="text-muted font-normal">(opcional)</span></label>
          <input id="cirugia" className="field" list="procedimientos" value={form.cirugia} onChange={set("cirugia")} placeholder="Ej. lipo, abdominoplastia" />
          <datalist id="procedimientos">{PROCEDIMIENTOS.map((x) => <option key={x.nombre} value={x.nombre} />)}</datalist>
        </div>
        {pq ? (
          <div className="aparecer rounded-xl border border-line bg-surface px-4 py-3">
            <p className="text-xs font-semibold text-muted">Tus drenajes</p>
            <p className="mt-0.5 text-sm">{pq.hechos > pq.usadas + pq.agendadas && pq.libres > 0 ? "En tu paquete actual llevas" : "Llevas"} <b>{pq.usadas}</b> de <b>{pq.total}</b>{pq.agendadas > 0 && <> y tienes <b>{pq.agendadas}</b> por venir</>}. {textoPaquete(pq, citas.length)}</p>
            {avisoCompra(pq, citas.length) && <p role="status" className="mt-2 rounded-lg bg-accent-soft px-3 py-2.5 text-sm">{avisoCompra(pq, citas.length)}</p>}
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-high"><div className="h-full rounded-full bg-gold" style={{ width: `${Math.min(100, (pq.usadas / pq.total) * 100)}%` }} /></div>
            <p className="mt-1.5 text-xs text-muted">Si no es correcto, avísanos y el centro lo corrige.</p>
          </div>
        ) : (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-xs text-muted">
            El conteo de tus drenajes lo lleva el centro. Lo verás aquí y en <b>Mi cita</b> desde tu primera sesión.
          </p>
        )}
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <input type="checkbox" className="h-5 w-5 accent-[var(--brand)]" checked={primera} onChange={(e) => setPrimera(e.target.checked)} />
          <span className="text-sm">Es mi <b>primera sesión</b> en el centro</span>
        </label>
        <p className="text-xs text-muted">Puedes reservar una cita por día, hasta {MAX_CITAS_RESERVA} días en una misma reserva.</p>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
          <span>Acepto que el centro use mis datos (nombre, documento, celular y cirugía) solo para gestionar mis citas, según la{" "}
            <Link href="/privacidad" target="_blank" className="text-brand underline">política de privacidad</Link>.</span>
        </label>
      </section>
      )}

      {error && <p id="aviso" role="alert" className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger md:mx-8 md:mt-0 md:mb-4">{error}</p>}

      <div className="sticky bottom-0 z-10 -mx-4 mt-5 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:static md:mx-0 md:mt-0 md:px-8 md:py-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-h-12 min-w-0 max-md:max-w-[calc(100%-176px)]">
            <p className="text-xs font-medium text-muted">{varias ? "Tus citas" : "Tu cita"}
              {paso === 2 && <button type="button" className="-my-2 ml-3 py-2 font-semibold text-gold-deep underline underline-offset-4" onClick={() => { setPaso(1); setError(""); }}>Cambiar</button>}
            </p>
            <p className="text-sm font-semibold leading-snug tabular-nums md:text-lg">{varias ? `${citas.length} días elegidos` : citas.length ? <>{fechaCorta(citas[0].fecha)}, <span className="whitespace-nowrap">{rangoHora(citas[0].hora)}</span></> : "Elige día y hora"}</p>
          </div>
          <div className="flex gap-2 max-md:order-first max-md:w-full">
            {paso === 2 && <button type="button" className="btn-ghost max-md:px-5" onClick={() => { setPaso(1); setError(""); }}>Atrás</button>}
            {paso === 1 && slot && citas.length < MAX_CITAS_RESERVA && (
              <button type="button" className="btn-ghost max-md:flex-1 max-md:px-2" onClick={agregarOtro}>Agregar otro día</button>
            )}
            <button className="btn-primary max-md:flex-1 md:px-8" disabled={enviando || !citas.length}>
              {paso === 1 ? "Continuar" : enviando ? "Confirmando…" : varias ? `Confirmar ${citas.length} citas` : "Confirmar cita"}
            </button>
          </div>
        </div>
      </div>
      </div>
    </form>
  );
}

const PASOS = ["Día y hora", "Tus datos", "Confirmación"];
function Pasos({ paso }: { paso: 1 | 2 | 3 }) {
  return (
    <ol className="grid grid-cols-3 gap-2 text-xs font-semibold sm:text-sm">
      {PASOS.map((p, i) => (
        <li key={p} aria-current={i + 1 === paso ? "step" : undefined}
          className={`border-t-[3px] pt-2 ${i + 1 === paso ? "border-gold text-ink" : i + 1 < paso ? "border-onyx text-ink" : "border-line text-muted"}`}>
          {i + 1}. {p}{i + 1 < paso && <span className="text-gold-deep"> ✓</span>}
        </li>
      ))}
    </ol>
  );
}
