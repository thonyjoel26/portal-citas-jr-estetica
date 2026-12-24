const limpio = (d: string) => String(d || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
export const tieneDocumento = (d: string) => Boolean(d) && !/^PCT\d/.test(d);
export const esCedulaEc = (d: string) => /^\d{10}$/.test(d);
export const documentoExtranjero = (d: string) => /^[0-9A-Z]{5,20}$/.test(limpio(d)) && tieneDocumento(limpio(d));
export const docTexto = (d: string) => (!tieneDocumento(d) ? "Sin cédula" : esCedulaEc(d) ? `CI ${d}` : `Doc. ${d}`);

const suma = (n: string, pesos: number[]) => pesos.reduce((s, p, i) => s + p * Number(n[i]), 0);
const rut = (d: string) => /^\d{7,8}[\dK]$/.test(d) && "0123456789K"[[...d.slice(0, -1)].reverse().reduce((s, x, i) => s + Number(x) * (4 + ((((5 - i) % 6) + 6) % 6)), 0) % 11] === d.slice(-1);
const cpf = (d: string) => {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const dig = (n: number) => { const r = suma(d, Array.from({ length: n }, (_, i) => n + 1 - i)) % 11; return r < 2 ? 0 : 11 - r; };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
};
const dniEs = (d: string) => {
  const n = d.replace(/^[XYZ]/, (l) => String("XYZ".indexOf(l)));
  return /^(\d{8}|[XYZ]\d{7})[A-Z]$/.test(d) && "TRWAGMYFPDXBNJZSQVHLCKE"[Number(n.slice(0, -1)) % 23] === d.slice(-1);
};
const curp = (d: string) => {
  if (!/^[A-Z]{4}\d{6}[HMX][A-Z]{5}[0-9A-Z]\d$/.test(d)) return false;
  const abc = "0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ";
  return (10 - ([...d.slice(0, 17)].reduce((s, x, i) => s + (18 - i) * abc.indexOf(x), 0) % 10)) % 10 === Number(d[17]);
};
const fechaAMD = (d: string) => { const m = Number(d.slice(2, 4)), x = Number(d.slice(4, 6)); return m >= 1 && m <= 12 && x >= 1 && x <= 31; };

const FORMATOS: Record<string, { ok: (d: string) => boolean; pista: string }> = {
  Colombia: { ok: (d) => /^(\d{6,8}|1\d{9})$/.test(d), pista: "cédula de 6 a 8 números, o de 10 que empieza con 1" },
  Venezuela: { ok: (d) => /^[VE]?\d{6,9}$/.test(d), pista: "V o E y de 6 a 9 números" },
  Perú: { ok: (d) => /^\d{8,9}$/.test(d), pista: "DNI de 8 números, o carné de 9" },
  Chile: { ok: rut, pista: "RUT completo, con el dígito final" },
  Argentina: { ok: (d) => /^\d{7,8}$/.test(d), pista: "DNI de 7 u 8 números" },
  México: { ok: curp, pista: "CURP de 18 letras y números" },
  Brasil: { ok: cpf, pista: "CPF de 11 números" },
  España: { ok: dniEs, pista: "DNI o NIE de 9, con su letra final" },
  Bolivia: { ok: (d) => /^\d{5,8}[0-9A-Z]{0,4}$/.test(d), pista: "cédula de 5 a 8 números, con o sin extensión" },
  Cuba: { ok: (d) => /^\d{11}$/.test(d) && fechaAMD(d), pista: "carné de 11 números" },
  "República Dominicana": { ok: (d) => /^\d{11}$/.test(d), pista: "cédula de 11 números" },
  "Costa Rica": { ok: (d) => /^(\d{9}|0\d{9}|\d{11,12})$/.test(d), pista: "cédula de 9 números, o DIMEX de 11 o 12" },
};

export const PASAPORTE = "pasaporte";
export const pistaDocumento = (pais: string, tipo: string) =>
  tipo === PASAPORTE ? "de 6 a 12 letras y números, como sale en el pasaporte" : FORMATOS[pais]?.pista ?? "de 5 a 20 letras y números";

export function revisarDocumento(doc: string, pais: string, tipo: string, cedulaEc: (d: string) => boolean): { ok: boolean; dudoso: boolean } {
  const d = limpio(doc);
  if (!pais || !tieneDocumento(d) || !/\d/.test(d)) return { ok: false, dudoso: false };
  const f = tipo === PASAPORTE ? null : FORMATOS[pais];
  if (tipo !== PASAPORTE && pais === "Ecuador") return { ok: esCedulaEc(d) && cedulaEc(d), dudoso: false };
  const ok = f ? f.ok(d) : tipo === PASAPORTE ? /^[0-9A-Z]{6,12}$/.test(d) : documentoExtranjero(d);
  return { ok, dudoso: ok && esCedulaEc(d) && (!f || cedulaEc(d)) };
}
