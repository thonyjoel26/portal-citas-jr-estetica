export async function api<T = unknown>(
  endpoint: "/api/public" | "/api/admin" | "/api/enfermeria",
  action: string,
  payload: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  const json = await res.json().catch(() => ({ error: "Sin conexión. Intenta de nuevo." }));
  if (!res.ok || json.error) throw new Error(json.error || "Algo salió mal");
  return json.data as T;
}

export function nombreBonito(n: string) {
  return String(n || "").toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}

export function telefonoWa(tel: string) {
  if (String(tel || "").startsWith("+")) return tel.replace(/\D/g, "").replace(/^54(?!9)(\d{10})$/, "549$1");
  let d = String(tel || "").replace(/\D/g, "");
  if (d.startsWith("593")) return d;
  if (d.length === 10 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 9) return "593" + d;
  return d;
}

export function waLink(tel: string, texto: string) {
  return `https://wa.me/${telefonoWa(tel)}?text=${encodeURIComponent(texto)}`;
}

export function cedulaValida(c: string) {
  const v = c.replace(/\s/g, "").toUpperCase();
  if (/^\d{10}$/.test(v)) {
    const prov = Number(v.slice(0, 2));
    if (prov < 1 || (prov > 24 && prov !== 30)) return false;
    let suma = 0;
    for (let i = 0; i < 9; i++) {
      let n = Number(v[i]) * (i % 2 === 0 ? 2 : 1);
      if (n > 9) n -= 9;
      suma += n;
    }
    return (10 - (suma % 10)) % 10 === Number(v[9]);
  }
  return /^[A-Z0-9]{6,15}$/.test(v) && /[A-Z]/.test(v);
}

export async function imagenABase64(file: File, max = 900): Promise<{ base64: string; mime: string }> {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/png");
  return { base64: dataUrl.split(",")[1], mime: "image/png" };
}
