"use client";
import { useState } from "react";
import Image from "next/image";
import { api } from "@/lib/client";
import { useConfig } from "@/lib/useConfig";

export default function Login({ endpoint = "/api/admin", titulo = "Panel privado" }: { endpoint?: "/api/admin" | "/api/enfermeria"; titulo?: string }) {
  const c = useConfig();
  const [pw, setPw] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  return (
    <main className="flex min-h-dvh items-start justify-center bg-onyx px-4 pt-20">
     <div className="w-full max-w-sm">
      <Image src="/marca/logo-jr.png" alt={c?.nombre_centro ?? "JR Estética"} width={96} height={111} priority className="mx-auto" />
      <p className="mt-6 text-center text-sm font-medium tracking-[0.2em] text-gold uppercase">{titulo}</p>
      <form
        className="card mt-6 space-y-4 p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setCargando(true);
          setError("");
          try {
            await api(endpoint, "login", { password: pw });
            location.reload();
          } catch (err) {
            setError((err as Error).message);
            setCargando(false);
          }
        }}
      >
        <div>
          <label className="label" htmlFor="pw">Contraseña</label>
          <input id="pw" type="password" className="field" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus required />
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn-primary w-full" disabled={cargando}>{cargando ? "Entrando…" : "Entrar"}</button>
      </form>
     </div>
    </main>
  );
}
