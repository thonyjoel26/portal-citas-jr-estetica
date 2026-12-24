"use client";
import Link from "next/link";
import Logo from "./Logo";
import { useConfig } from "@/lib/useConfig";
import { useWaCentro } from "./Centro";

export function Portada({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div>
      <h1 className="text-balance font-display text-[28px] font-bold leading-[1.12] sm:text-4xl lg:text-[42px]">{titulo}</h1>
      <p className="mt-2 max-w-2xl text-pretty text-sm text-muted lg:text-base">{texto}</p>
    </div>
  );
}

const PASOS_RESERVA = [
  { t: "Elige día y hora", d: "Ves al momento los cupos libres de cada hora." },
  { t: "Recibe tu QR", d: "Al confirmar te damos el QR para subir en el ascensor." },
  { t: "Llega 10 minutos antes", d: "Te recordamos tu cita por WhatsApp un día antes." },
];
const PASOS_MICITA = [
  { t: "Escribe tu cédula o documento", d: "Y los últimos 4 dígitos del celular con que reservaste." },
  { t: "Mira tu QR", d: "Muéstralo en el ascensor el día de tu cita." },
  { t: "Cambia o cancela", d: "Desde aquí, sin llamar, mientras falte tiempo suficiente." },
];

export function ComoFunciona({ de = "reservar" }: { de?: "reservar" | "mi-cita" }) {
  const pasos = de === "reservar" ? PASOS_RESERVA : PASOS_MICITA;
  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-bold">Cómo funciona</h2>
      <ol className="mt-4 space-y-4">
        {pasos.map((p, i) => (
          <li key={p.t} className="flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-onyx text-sm font-bold text-gold">{i + 1}</span>
            <div>
              <p className="text-sm font-semibold">{p.t}</p>
              <p className="text-sm text-muted">{p.d}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Ventajas() {
  const c = useConfig();
  const items = [
    "Sin crear cuenta",
    `Cambia o cancela hasta ${c?.horas_min_cambio ?? 2} h antes`,
    "Recordatorio por WhatsApp",
    "Lunes a viernes",
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-4 md:flex md:flex-wrap md:justify-between">
      {items.map((t) => (
        <li key={t} className="flex items-start gap-2 text-[13px] font-medium md:text-sm">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--gold-deep)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0"><path d="M20 6 9 17l-5-5" /></svg>
          {t}
        </li>
      ))}
    </ul>
  );
}

export function Pie() {
  const c = useConfig();
  const wa = useWaCentro();
  return (
    <footer className="mt-auto bg-onyx text-white/70">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <p className="font-display text-base font-bold text-white">{c?.nombre_centro ?? "JR Estética"}</p>
            <p className="text-xs">Drenaje linfático postoperatorio</p>
          </div>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/" className="hover:text-gold">Reservar cita</Link>
          <Link href="/mi-cita" className="hover:text-gold">Mi cita</Link>
          {c?.whatsapp && <a href={wa()} target="_blank" rel="noreferrer" className="hover:text-gold">WhatsApp</a>}
          <Link href="/privacidad" className="hover:text-gold">Privacidad</Link>
        </nav>
      </div>
    </footer>
  );
}
