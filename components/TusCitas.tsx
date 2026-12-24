import { fechaLarga, rangoHora } from "@/lib/config";
import type { Slot } from "./SlotPicker";

export default function TusCitas({ citas, onQuitar }: { citas: Slot[]; onQuitar: (s: Slot) => void }) {
  return (
    <section aria-label="Días elegidos">
      <h2 className="text-sm font-semibold">{citas.length > 1 ? `Tus ${citas.length} citas` : "Tu cita"}</h2>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
        {citas.map((s) => (
          <li key={s.fecha} className="flex items-center justify-between gap-3 py-1 pl-4 pr-1.5">
            <span className="min-w-0 text-sm">
              <span className="font-semibold">{fechaLarga(s.fecha)}</span>{" "}
              <span className="whitespace-nowrap tabular-nums text-muted">{rangoHora(s.hora)}</span>
            </span>
            <button type="button" onClick={() => onQuitar(s)} aria-label={`Quitar ${fechaLarga(s.fecha)}`}
              className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-danger hover:bg-danger-soft/50">Quitar</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
