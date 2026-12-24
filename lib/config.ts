export const NEGOCIO = "JR Estética";

export const TZ = "America/Guayaquil";
export const HORAS = [9, 10, 11, 12, 13, 14, 15, 16, 17];
export const CUPO_ESPECIAL: Record<number, number> = { 12: 2, 13: 2, 17: 2 };
export const CUPO_NORMAL = 3;
export const DIAS_CERRADOS = [0, 6];
export const HORARIO_SABADO: Record<number, number> = { 8: 3, 9: 3, 10: 3, 11: 3, 12: 2 };
export const esSabado = (f: string) => new Date(f + "T12:00:00Z").getUTCDay() === 6;
export const TODAS_HORAS = [...new Set([...Object.keys(HORARIO_SABADO).map(Number), ...HORAS])].sort((a, b) => a - b);
export const horasDelDia = (f: string) => (esSabado(f) ? Object.keys(HORARIO_SABADO).map(Number) : HORAS);
export const MAX_CITAS_RESERVA = 3;
export const DIAS_ADELANTE = 30;

export function cupo(h: number) {
  return CUPO_ESPECIAL[h] ?? CUPO_NORMAL;
}

export const horaTxt = (h: number) => `${String(h).padStart(2, "0")}:00`;
export function rangoHora(h: number) {
  return `${horaTxt(h)} – ${horaTxt(h + 1)}`;
}
export function parteDelDia(h: number) {
  if (h === 12 || h === 13) return "Mediodía";
  if (h === 17) return "Última hora";
  return h < 12 ? "Mañana" : "Tarde";
}

export function horasHasta(fecha: string, hora: number) {
  const t = hoyStr();
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date()).split(":").map(Number);
  const dias = (Date.parse(fecha) - Date.parse(t)) / 86400000;
  return dias * 24 + hora - (h + m / 60);
}

export function hoyStr() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function sumarDias(fecha: string, n: number) {
  const [y, m, d] = fecha.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

export function diaSemana(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function fechaLarga(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  const t = new Intl.DateTimeFormat("es-EC", {
    weekday: "long", day: "numeric", month: "long", timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export const PROCEDIMIENTOS: { nombre: string; sesiones: number; tipo: "drenaje" | "curacion"; garantia: boolean }[] = [
  { nombre: "Lipoescultura", sesiones: 10, tipo: "drenaje", garantia: true },
  { nombre: "Lipoabdominoplastia", sesiones: 10, tipo: "drenaje", garantia: true },
  { nombre: "Abdominoplastia", sesiones: 10, tipo: "drenaje", garantia: true },
  { nombre: "Lipo VASER", sesiones: 10, tipo: "drenaje", garantia: true },
  { nombre: "Lipoescultura + transferencia a glúteos", sesiones: 10, tipo: "drenaje", garantia: true },
  { nombre: "Papada", sesiones: 5, tipo: "drenaje", garantia: false },
  { nombre: "Rinoplastia", sesiones: 2, tipo: "curacion", garantia: false },
  { nombre: "Septoplastia", sesiones: 2, tipo: "curacion", garantia: false },
];
export const SESIONES_DOSSIER = 12;
export const DIAS_SEGUIDOS_HASTA = 6;
export const ESPACIO_MAX_DESPUES = 3;

export function sumarDiasHabiles(f: string, n: number) {
  let d = f;
  for (let i = 0; i < n; ) {
    d = sumarDias(d, 1);
    const dow = new Date(d + "T12:00:00Z").getUTCDay();
    if (!DIAS_CERRADOS.includes(dow)) i++;
  }
  return d;
}
