export interface NumDrenaje { trat_total: number | null; trat_numero: number | null; trat_orden?: number | null; trat_previos?: number | null; por_comprar?: boolean; compra_numero?: number | null }

const ORDEN = ["", "primero", "segundo", "tercero", "cuarto", "quinto", "sexto"];

export function drenaje(c: NumDrenaje, corto = false): string {
  if (c.por_comprar && c.compra_numero) return corto ? `Drenaje ${c.compra_numero}, falta comprar` : `Drenaje ${c.compra_numero}: falta comprar otro paquete`;
  if (!c.trat_total || !c.trat_numero) return "";
  const n = Math.min(c.trat_numero, c.trat_total);
  const orden = c.trat_orden ?? 1, previos = c.trat_previos ?? 0;
  if (orden < 2 || !previos) return `Drenaje ${n} de ${c.trat_total}`;
  if (corto) return `Drenaje ${previos + n} (${n} de ${c.trat_total} del ${orden}.º)`;
  const antes = orden === 2 ? "del primer paquete" : `de los ${orden - 1} paquetes anteriores`;
  return `Drenaje ${previos + n}: ${previos} ${antes} y ${n} de ${c.trat_total} del ${ORDEN[orden] ?? `${orden}.º`}`;
}
