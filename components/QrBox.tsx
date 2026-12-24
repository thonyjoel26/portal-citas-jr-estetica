"use client";
import { useRef, useState } from "react";
import { fechaLarga, horasHasta, rangoHora } from "@/lib/config";
import { useConfig } from "@/lib/useConfig";
import { useWaCentro } from "./Centro";

async function imagenParaGuardar(img: HTMLImageElement, fecha: string, hora: number) {
  const lado = img.naturalWidth * Math.max(1, Math.ceil(600 / img.naturalWidth));
  const alto = Math.round(lado * (img.naturalHeight / img.naturalWidth));
  const lienzo = document.createElement("canvas");
  lienzo.width = lado;
  lienzo.height = alto + Math.round(lado * 0.2);
  const x = lienzo.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, lienzo.width, lienzo.height);
  x.imageSmoothingEnabled = false;
  x.drawImage(img, 0, 0, lado, alto);
  x.fillStyle = "#051515";
  x.textAlign = "center";
  x.font = `600 ${Math.round(lado * 0.055)}px sans-serif`;
  x.fillText(fechaLarga(fecha), lado / 2, alto + lado * 0.07, lado * 0.94);
  x.fillText(rangoHora(hora), lado / 2, alto + lado * 0.145, lado * 0.94);
  return new Promise<Blob>((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/png"));
}

export default function QrBox({ id, fecha, hora }: { id: string; fecha: string; hora: number }) {
  const img = useRef<HTMLImageElement>(null);
  const [fallo, setFallo] = useState(false);
  const [estado, setEstado] = useState<"cargando" | "ok" | "no">("cargando");
  const [intento, setIntento] = useState(0);
  const c = useConfig();
  const wa = useWaCentro();
  const urgente = horasHasta(fecha, hora) < 1;

  async function descargar() {
    if (!img.current) return;
    setFallo(false);
    try {
      const nombre = `QR-${fecha}-${String(hora).padStart(2, "0")}h.png`;
      const blob = await imagenParaGuardar(img.current, fecha, hora);
      const archivo = new File([blob], nombre, { type: "image/png" });
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      if (ios && navigator.canShare?.({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo] }); return; }
        catch (e) { if ((e as Error).name === "AbortError") return; }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch { setFallo(true); }
  }

  return (
    <div className="flex flex-col items-center rounded-xl bg-surface-low p-4 text-center">
      <p className="mb-3 text-sm font-semibold">QR del ascensor<span className="block text-balance font-normal text-muted">Solo sirve para el {fechaLarga(fecha).toLowerCase()}, <span className="whitespace-nowrap">{rangoHora(hora)}</span></span></p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        key={intento}
        ref={img}
        src={`/api/qr/${id}?v=${intento}`}
        alt="Código QR del ascensor"
        onLoad={() => setEstado("ok")}
        onError={() => setEstado("no")}
        className={`mx-auto w-56 max-w-full rounded-xl border border-line bg-white p-2 ${estado === "ok" ? "" : "hidden"}`}
      />
      {estado === "cargando" && <div className="mx-auto h-56 w-56 rounded-lg bg-white/70 animate-pulse" />}
      {estado === "no" && (
        <div className="text-sm">
          {urgente ? <p>{c?.mensaje_sin_qr ?? "Tu código del ascensor aún no está listo."}</p> : (
            <>
              <p className="font-semibold">Tu QR todavía no está listo</p>
              <p className="mt-1 text-balance">Revísalo aquí un día antes o una hora antes de tu cita. No hace falta que nos escribas.</p>
            </>
          )}
          <div className={`mt-3 grid gap-2 ${urgente ? "grid-cols-2" : ""}`}>
            <button type="button" onClick={() => { setEstado("cargando"); setIntento((n) => n + 1); }} className="btn-ghost text-sm">
              Volver a revisar
            </button>
            {urgente && <a className="btn-wa text-sm" href={wa("Hola, mi código QR del ascensor no aparece. ")} target="_blank" rel="noreferrer">WhatsApp</a>}
          </div>
        </div>
      )}
      {estado === "ok" && (
        <>
          <p className="mt-3 text-xs text-muted">Muéstralo en el lector del ascensor. Descárgalo o tómale captura, da igual.</p>
          <button type="button" onClick={descargar} className="btn-primary mt-3 w-56 max-w-full">
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
            Descargar QR
          </button>
          {fallo && <p role="alert" className="mt-2 text-xs text-danger">No se pudo descargar. Mantén presionada la imagen para guardarla.</p>}
        </>
      )}
    </div>
  );
}
