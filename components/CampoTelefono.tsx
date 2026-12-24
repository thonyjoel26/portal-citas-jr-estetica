"use client";
import { FRECUENTES, OTRO, PAISES, partes, unir } from "@/lib/telefono";

export default function CampoTelefono({ id, value, onChange, required }: { id: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const { pais, num } = partes(value);
  return (
    <div className="grid grid-cols-[6.75rem_minmax(0,1fr)] gap-2">
      <div className="relative">
        <span aria-hidden className="field pointer-events-none flex items-center justify-between gap-1 tabular-nums">
          {pais === OTRO ? "Otro" : `+${pais}`}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg>
        </span>
        <select aria-label="País del celular" value={pais} onChange={(e) => onChange(unir(e.target.value, pais === OTRO ? "" : num))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
          <optgroup label="Más usados">
            {FRECUENTES.map((n) => { const c = PAISES.find((x) => x[1] === n)![0]; return <option key={n} value={c}>{n} (+{c})</option>; })}
          </optgroup>
          <optgroup label="Todos los países">
            {PAISES.filter(([, n]) => !FRECUENTES.includes(n)).map(([c, n]) => <option key={n} value={c}>{n} (+{c})</option>)}
          </optgroup>
          <option value={OTRO}>Otra extensión</option>
        </select>
      </div>
      <input id={id} className="field tabular-nums" type="tel" inputMode="tel" autoComplete="tel" required={required}
        value={pais === OTRO ? `+${num}` : num} onChange={(e) => onChange(unir(pais, e.target.value))}
        placeholder={pais === "593" ? "09xxxxxxxx" : "Número sin la extensión"} />
    </div>
  );
}
