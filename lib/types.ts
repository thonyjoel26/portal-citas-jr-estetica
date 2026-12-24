export type EstadoCita = "confirmada" | "completada" | "no_asistio" | "cancelada_cliente" | "cancelada_admin";
export type Pago = "pendiente" | "abono" | "pagado";

export interface Cita {
  id: string;
  cedula: string;
  tratamiento_id: string | null;
  fecha: string;
  hora: number;
  nombre: string;
  telefono: string;
  cirugia: string;
  notas: string;
  notas_admin: string;
  estado: EstadoCita;
  pago: Pago;
  recordatorio_enviado: boolean;
  recordatorio_fecha: string | null;
  sobrecupo: boolean;
  por_aprobar: boolean;
  por_comprar: boolean;
  compra_numero: number | null;
  compra_paquete: number | null;
  falta_justificada?: boolean;
  creada_por: "cliente" | "admin";
  creada: string;
  actualizada: string;
  trat_total: number | null;
  trat_usadas: number | null;
  trat_numero: number | null;
  trat_orden: number | null;
  trat_previos: number | null;
}
export type Reserva = Cita;

export interface Tratamiento {
  id: string;
  cedula: string;
  tipo_cirugia: string;
  sesiones_contratadas: number;
  sesiones_previas: number;
  origen: "cliente" | "admin";
  automatico?: boolean;
  estetica: string;
  tipo: "drenaje" | "curacion";
  estado: "activo" | "terminado" | "cancelado";
  pago: Pago;
  notas: string;
  creado: string;
  usadas: number;
  agendadas: number;
  faltas: number;
  faltas_injustificadas?: number;
  garantia_restaurada?: boolean;
  ultima_asistida?: string | null;
  proxima?: string | null;
}

export interface ClienteResumen {
  cedula: string;
  nombre: string;
  telefono: string;
  notas: string;
  acepto_datos: boolean;
  acepto_fecha: string | null;
  codigo: string | null;
  creado: string;
  actualizado: string;
  sesiones: number;
  faltas: number;
  proximas: number;
  ultima_fecha: string | null;
  cirugia: string | null;
  trat_total?: number | null;
  trat_usadas?: number | null;
  trat_estetica?: string | null;
  trat_estado?: "activo" | "terminado" | "cancelado" | null;
  trat_tipo?: "drenaje" | "curacion" | null;
  trat_cirugia?: string | null;
  trat_orden?: number | null;
  paquetes?: number;
  proxima_fecha?: string | null;
}

export interface Novedad {
  id: number;
  cita_id: string | null;
  cedula: string | null;
  nombre: string | null;
  accion: string;
  actor: "cliente" | "admin" | "enfermeria";
  detalle: string;
  creado: string;
}

export interface Excepcion { id: string; fecha: string; hora: number | null; cupo: number; motivo: string }

export interface ConfigPublica {
  nombre_centro: string;
  direccion: string;
  piso: string;
  mapa: string;
  whatsapp: string;
  indicaciones: string[];
  mensaje_sin_qr: string;
  horas_min_cambio: number;
}
export interface ConfigAdmin extends ConfigPublica {
  permitir_mismo_dia: boolean;
  no_asistio_descuenta: boolean;
  faltas_perdonadas: number;
  faltas_para_aprobar: number;
  paquete_auto: number;
  tiene_qr_respaldo: boolean;
  enfermeria_activa?: boolean;
}

export interface HoraDisp { hora: number; cupo: number; ocupados: number; pasada: boolean }
export interface Disponibilidad { fecha: string; cerrado: boolean; horas: HoraDisp[] }

export const ESTADO_TEXTO: Record<EstadoCita, string> = {
  confirmada: "Confirmada",
  completada: "Asistió",
  no_asistio: "No asistió",
  cancelada_cliente: "Canceló el cliente",
  cancelada_admin: "Cancelada por admin",
};
export const ocupa = (e: EstadoCita) => e === "confirmada" || e === "completada" || e === "no_asistio";
