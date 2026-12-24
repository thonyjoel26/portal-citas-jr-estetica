"use client";
import { waLink } from "@/lib/client";
import { useConfig } from "@/lib/useConfig";

export function useWaCentro() {
  const c = useConfig();
  return (texto?: string) => (c ? waLink(c.whatsapp, texto ?? `Hola ${c.nombre_centro}, `) : "#");
}

export function CentroInfo({ compacto = false }: { compacto?: boolean }) {
  const c = useConfig();
  const wa = useWaCentro();
  if (!c) return <div className={`card ${compacto ? "h-[92px]" : "h-28"} animate-pulse bg-surface`} />;
  return (
    <div className={`card flex items-start gap-3 ${compacto ? "p-3" : "p-4"}`}>
      <span aria-hidden className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" /><circle cx="12" cy="10" r="2.5" /></svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{c.nombre_centro}</p>
        {c.direccion && <p className="text-sm text-muted">{c.direccion}</p>}
        {c.piso && <p className="text-sm font-medium text-brand">{c.piso}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {c.mapa && <a className="text-brand underline" href={c.mapa} target="_blank" rel="noreferrer">Ver en el mapa</a>}
          {c.whatsapp && <a className="text-brand underline" href={wa()} target="_blank" rel="noreferrer">Escríbenos por WhatsApp</a>}
        </div>
      </div>
    </div>
  );
}

export function Indicaciones({ resaltar = false }: { resaltar?: boolean }) {
  const c = useConfig();
  if (!c || c.indicaciones.length === 0) return null;
  return (
    <div className={`rounded-2xl p-4 ${resaltar ? "bg-accent-soft" : "bg-bg border border-line"}`}>
      <p className="text-sm font-semibold">{resaltar ? "Es tu primera sesión: antes de llegar" : "Antes de llegar"}</p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {c.indicaciones.map((t) => (
          <li key={t} className="flex gap-2"><span className="text-accent">•</span><span>{t}</span></li>
        ))}
      </ul>
    </div>
  );
}

export function MapaCentro() {
  const c = useConfig();
  if (!c?.direccion) return null;
  const q = encodeURIComponent(c.direccion.replace(/·/g, ","));
  return (
    <div className="card overflow-hidden">
      <iframe title={`Mapa: ${c.direccion}`} src={`https://maps.google.com/maps?q=${q}&z=16&output=embed`}
        className="block h-56 w-full border-0 lg:h-64" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="text-sm"><span className="font-semibold">{c.piso || c.nombre_centro}</span></p>
        {c.mapa && <a className="shrink-0 text-sm font-semibold text-gold-deep underline" href={c.mapa} target="_blank" rel="noreferrer">Cómo llegar</a>}
      </div>
    </div>
  );
}
