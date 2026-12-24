"use client";
import Link from "next/link";
import Logo from "./Logo";
import { useConfig } from "@/lib/useConfig";

export default function Header({ actual }: { actual?: "reservar" | "mi-cita" }) {
  const c = useConfig();
  const tab = (href: string, txt: string, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={`grid min-h-11 place-items-center border-b-2 px-4 text-sm font-semibold transition-colors duration-[120ms] lg:min-h-[72px] lg:px-6 ${
        on ? "border-gold text-gold" : "border-transparent text-white/70 hover:text-white"}`}>
      {txt}
    </Link>
  );
  return (
    <header className="sticky top-0 z-20 bg-onyx text-white">
      <div className="mx-auto w-full max-w-md lg:flex lg:max-w-6xl lg:items-center lg:justify-between lg:gap-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-2 px-3 py-2.5 lg:px-0">
          <Logo size={44} />
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-bold leading-tight">{c?.nombre_centro ?? "JR Estética"}</span>
            <span className="block truncate text-xs font-medium text-white/70">{c?.piso || "Reserva de drenajes"}</span>
          </span>
        </Link>
        {actual && (
          <nav aria-label="Opciones de cita" className="grid grid-cols-2 border-t border-white/10 lg:flex lg:border-0">
            {tab("/", "Reservar cita", actual === "reservar")}
            {tab("/mi-cita", "Mi cita", actual === "mi-cita")}
          </nav>
        )}
      </div>
    </header>
  );
}
